import * as THREE from 'three';
import { loadOc2Glb25Asset, type LoadedOc2Glb25Asset } from './Oc2Glb25AssetLoader';
import {
  STORY42_COUNTER_BELTS_DEV,
  STORY42_GRID_STEP_DEV,
  STORY42_MOVEMENT_BOUNDS_DEV,
  STORY42_RAFT_IDS,
  STORY42_RAFT_INITIAL_OFFSETS_DEV,
  STORY42_RAFT_LOCAL_FLOOR_RECTS_DEV,
  STORY42_VIEW_BOUNDS_DEV,
  type Story42CounterBeltTileDev,
  type Story42RaftFloorRectDev,
  type Story42RaftId,
  type Story42RaftOffset
} from './Story42KitchenLayout';

const RAFT_ORDER: readonly Story42RaftId[] = [
  STORY42_RAFT_IDS.northRaft,
  STORY42_RAFT_IDS.southRaft
];

const WATER_SURFACE_Y = -0.44;
const WATER_STREAK_COUNT = 30;
const BELT_CHEVRON_CYCLE_SPEED = 0.7;
const BELT_CHEVRON_TRAVEL_SPAN = STORY42_GRID_STEP_DEV * 0.44;

interface WaterStreakEntry {
  readonly mesh: THREE.Mesh;
  readonly baseX: number;
  readonly phase: number;
  readonly speed: number;
}

interface FoamPulseEntry {
  readonly mesh: THREE.Mesh;
  readonly phase: number;
  readonly scaleX: number;
  readonly scaleY: number;
  readonly scaleZ: number;
}

interface BeltChevronMarker {
  readonly group: THREE.Group;
  readonly tile: Story42CounterBeltTileDev;
  readonly phaseIndex: number;
  readonly baseY: number;
}

interface LanternGlowEntry {
  readonly material: THREE.MeshStandardMaterial;
  readonly phase: number;
}

function isFiniteOffset(pose: Story42RaftOffset): boolean {
  return (
    Boolean(pose) &&
    Number.isFinite(pose.x) &&
    Number.isFinite(pose.y) &&
    Number.isFinite(pose.z)
  );
}

/**
 * Story 4-2 bamboo rafts, murky swamp water/banks, per-raft lanterns, and counter-belt surfaces.
 * Uses raft-local coordinate roots so externally supplied per-frame raft poses move decks,
 * lanterns, belt surfaces, and host-mounted station models together.
 */
export class Story42SwampRaftVisual {
  public readonly root: THREE.Group;
  public readonly raftRoots: Readonly<Record<Story42RaftId, THREE.Group>>;

  private readonly raftsContainer: THREE.Group;
  private readonly deckGroups: Record<Story42RaftId, THREE.Group>;
  private readonly foamGroups: Record<Story42RaftId, THREE.Group>;
  private readonly lanternGroups: Record<Story42RaftId, THREE.Group>;
  private readonly beltGroups: Record<Story42RaftId, THREE.Group>;
  private readonly waterGroup: THREE.Group;
  private readonly swampBankGroup: THREE.Group;
  private readonly proceduralBankMounds: THREE.Mesh[] = [];
  private swampBankAsset: LoadedOc2Glb25Asset | null = null;
  private swampBankGlbGroup: THREE.Group | null = null;

  private readonly streakMaterial: THREE.MeshStandardMaterial;
  private readonly foamMaterial: THREE.MeshStandardMaterial;
  private readonly waterStreaks: WaterStreakEntry[] = [];
  private readonly foamPulses: FoamPulseEntry[] = [];
  private readonly beltChevrons: BeltChevronMarker[] = [];
  private readonly lanternGlows: LanternGlowEntry[] = [];

  private readonly ownedGeometries = new Set<THREE.BufferGeometry>();
  private readonly ownedMaterials = new Set<THREE.Material>();
  private readonly ownedInstancedMeshes = new Set<THREE.InstancedMesh>();
  private readonly scratchDummy = new THREE.Object3D();

  private disposed = false;

  constructor() {
    this.root = new THREE.Group();
    this.root.name = 'story42_swamp_raft_visual_root';

    this.raftsContainer = new THREE.Group();
    this.raftsContainer.name = 'story42_raft_roots';
    this.root.add(this.raftsContainer);

    this.streakMaterial = this.trackMaterial(
      new THREE.MeshStandardMaterial({
        color: 0x6e9c42,
        roughness: 0.38,
        transparent: true,
        opacity: 0.32,
        depthWrite: false
      })
    );
    this.foamMaterial = this.trackMaterial(
      new THREE.MeshStandardMaterial({
        color: 0xa8cca0,
        roughness: 0.78,
        transparent: true,
        opacity: 0.42,
        depthWrite: false
      })
    );

    const northParts = this.createRaftRoot(STORY42_RAFT_IDS.northRaft);
    const southParts = this.createRaftRoot(STORY42_RAFT_IDS.southRaft);

    this.raftRoots = {
      northRaft: northParts.raftRoot,
      southRaft: southParts.raftRoot
    };
    this.deckGroups = {
      northRaft: northParts.deckGroup,
      southRaft: southParts.deckGroup
    };
    this.foamGroups = {
      northRaft: northParts.foamGroup,
      southRaft: southParts.foamGroup
    };
    this.lanternGroups = {
      northRaft: northParts.lanternGroup,
      southRaft: southParts.lanternGroup
    };
    this.beltGroups = {
      northRaft: northParts.beltGroup,
      southRaft: southParts.beltGroup
    };

    this.waterGroup = this.buildSwampWaterGroup();
    this.root.add(this.waterGroup);
    this.swampBankGroup = this.buildSwampBanksAndTrees();
    this.root.add(this.swampBankGroup);

    void this.loadSwampBankGlb();
    this.setSimulationTime(0);
  }

  public setRaftPose(raftId: Story42RaftId, pose: Story42RaftOffset): void {
    if (this.disposed || !Object.prototype.hasOwnProperty.call(this.raftRoots, raftId)) return;
    if (!isFiniteOffset(pose)) return;
    this.raftRoots[raftId].position.set(pose.x, pose.y, pose.z);
  }

  public setRaftPoses(poses: Readonly<Record<Story42RaftId, Story42RaftOffset>>): void {
    if (this.disposed || !poses) return;
    for (const raftId of RAFT_ORDER) {
      this.setRaftPose(raftId, poses[raftId]);
    }
  }

  private sceneFogApplied = false;

  public setSimulationTime(seconds: number): void {
    if (this.disposed || !Number.isFinite(seconds)) return;

    if (!this.sceneFogApplied) {
      let curr: THREE.Object3D | null = this.root;
      while (curr) {
        if (curr.type === 'Scene') {
          const scene = curr as THREE.Scene;
          // 습지 안개 밀도 설정: 카메라 거리가 8~14m 내외이므로 밀도를 0.032로 제한.
          // 0.032 (FogExp2) 기준 14m 거리에서 시정 80% 이상을 유지해 스테이션/식재료의 채도/명도가 묻히지 않음.
          scene.fog = new THREE.FogExp2(0x283818, 0.032);
          this.sceneFogApplied = true;
          break;
        }
        curr = curr.parent;
      }
    }

    this.updateWaterAndFoam(seconds);
    this.updateBeltChevrons(seconds);
    this.updateLanternGlow(seconds);
  }

  public dispose(): void {
    if (this.disposed) return;
    this.disposed = true;

    // Clear scene fog if we applied it
    if (this.sceneFogApplied) {
      let curr: THREE.Object3D | null = this.root;
      while (curr) {
        if (curr.type === 'Scene') {
          (curr as THREE.Scene).fog = null;
          break;
        }
        curr = curr.parent;
      }
    }

    this.root.removeFromParent();
    this.waterGroup.removeFromParent();
    this.waterGroup.clear();
    this.swampBankGroup.removeFromParent();
    this.swampBankGroup.clear();
    this.swampBankGlbGroup?.removeFromParent();
    this.swampBankGlbGroup?.clear();
    this.swampBankGlbGroup = null;
    this.swampBankAsset?.dispose();
    this.swampBankAsset = null;
    this.proceduralBankMounds.length = 0;

    for (const raftId of RAFT_ORDER) {
      this.deckGroups[raftId].removeFromParent();
      this.deckGroups[raftId].clear();
      this.foamGroups[raftId].removeFromParent();
      this.foamGroups[raftId].clear();
      this.lanternGroups[raftId].removeFromParent();
      this.lanternGroups[raftId].clear();
      this.beltGroups[raftId].removeFromParent();
      this.beltGroups[raftId].clear();
    }

    this.waterStreaks.length = 0;
    this.foamPulses.length = 0;
    this.beltChevrons.length = 0;
    this.lanternGlows.length = 0;

    for (const material of this.ownedMaterials) material.dispose();
    for (const geometry of this.ownedGeometries) geometry.dispose();
    for (const instancedMesh of this.ownedInstancedMeshes) instancedMesh.dispose();
    this.ownedMaterials.clear();
    this.ownedGeometries.clear();
    this.ownedInstancedMeshes.clear();
  }

  private trackGeometry<T extends THREE.BufferGeometry>(geometry: T): T {
    this.ownedGeometries.add(geometry);
    return geometry;
  }

  private trackMaterial<T extends THREE.Material>(material: T): T {
    this.ownedMaterials.add(material);
    return material;
  }

  private trackInstancedMesh(mesh: THREE.InstancedMesh): THREE.InstancedMesh {
    this.ownedInstancedMeshes.add(mesh);
    return mesh;
  }

  private createRaftRoot(raftId: Story42RaftId): {
    raftRoot: THREE.Group;
    deckGroup: THREE.Group;
    foamGroup: THREE.Group;
    lanternGroup: THREE.Group;
    beltGroup: THREE.Group;
  } {
    const initialOffset = STORY42_RAFT_INITIAL_OFFSETS_DEV[raftId];
    const rect = STORY42_RAFT_LOCAL_FLOOR_RECTS_DEV[raftId];

    const raftRoot = new THREE.Group();
    raftRoot.name = `story42_raft_root_${raftId}`;
    raftRoot.position.set(initialOffset.x, initialOffset.y, initialOffset.z);
    this.raftsContainer.add(raftRoot);

    const deckGroup = this.buildBambooDeck(raftId, rect);
    const foamGroup = this.buildFoamGroup(raftId, rect);
    const lanternGroup = this.buildRaftLantern(raftId, rect);
    const beltGroup = this.buildCounterBeltSurfaces(raftId);

    raftRoot.add(deckGroup, foamGroup, lanternGroup, beltGroup);
    return { raftRoot, deckGroup, foamGroup, lanternGroup, beltGroup };
  }

  /** Builds a mossy bamboo raft with Z-aligned poles whose walkable surface stays at y = 0. */
  private buildBambooDeck(raftId: Story42RaftId, rect: Story42RaftFloorRectDev): THREE.Group {
    const deck = new THREE.Group();
    deck.name = `story42_bamboo_deck_${raftId}`;

    const logMatA = this.trackMaterial(
      new THREE.MeshStandardMaterial({ color: 0xc8a466, roughness: 0.72, metalness: 0.02 })
    );
    const logMatB = this.trackMaterial(
      new THREE.MeshStandardMaterial({ color: 0xb89254, roughness: 0.75, metalness: 0.02 })
    );
    const rimMat = this.trackMaterial(
      new THREE.MeshStandardMaterial({ color: 0x8a6438, roughness: 0.78, metalness: 0.02 })
    );
    const tieMat = this.trackMaterial(
      new THREE.MeshStandardMaterial({ color: 0x4a3728, roughness: 0.94 })
    );

    const logRadius = 0.095;
    const pitch = 0.21;
    const count = Math.max(8, Math.floor((rect.width - 0.04) / pitch));
    const usableSpan = (count - 1) * pitch;
    const startX = -usableSpan / 2;

    const logGeo = this.trackGeometry(
      new THREE.CylinderGeometry(logRadius, logRadius, rect.depth, 10)
    );
    logGeo.rotateX(Math.PI / 2);

    const countA = Math.ceil(count / 2);
    const countB = count - countA;
    const meshA = this.trackInstancedMesh(new THREE.InstancedMesh(logGeo, logMatA, countA));
    const meshB = this.trackInstancedMesh(new THREE.InstancedMesh(logGeo, logMatB, countB));
    meshA.castShadow = true;
    meshA.receiveShadow = true;
    meshB.castShadow = true;
    meshB.receiveShadow = true;

    let idxA = 0;
    let idxB = 0;
    for (let i = 0; i < count; i += 1) {
      this.scratchDummy.position.set(startX + i * pitch, -logRadius, 0);
      this.scratchDummy.rotation.set(0, 0, 0);
      this.scratchDummy.scale.set(1, 1, 1);
      this.scratchDummy.updateMatrix();
      if (i % 2 === 0) meshA.setMatrixAt(idxA++, this.scratchDummy.matrix);
      else meshB.setMatrixAt(idxB++, this.scratchDummy.matrix);
    }
    meshA.instanceMatrix.needsUpdate = true;
    meshB.instanceMatrix.needsUpdate = true;
    deck.add(meshA, meshB);

    // Recessed under-plank cross beams so y = 0 remains completely smooth.
    const beamGeo = this.trackGeometry(new THREE.BoxGeometry(rect.width - 0.14, 0.12, 0.18));
    for (const zPos of [-rect.depth * 0.34, 0, rect.depth * 0.34]) {
      const beam = new THREE.Mesh(beamGeo, rimMat);
      beam.position.set(0, -0.22, zPos);
      beam.castShadow = true;
      beam.receiveShadow = true;
      deck.add(beam);
    }

    // Outer perimeter bamboo rim logs sitting slightly outside station cells.
    const rimRadius = 0.095;
    const rimNSGeo = this.trackGeometry(
      new THREE.CylinderGeometry(rimRadius, rimRadius, rect.width + 0.24, 10)
    );
    rimNSGeo.rotateZ(Math.PI / 2);
    for (const zSign of [-1, 1] as const) {
      const rail = new THREE.Mesh(rimNSGeo, rimMat);
      rail.position.set(0, -0.095, zSign * (rect.depth / 2 + 0.07));
      rail.castShadow = true;
      rail.receiveShadow = true;
      deck.add(rail);
    }

    const rimEWGeo = this.trackGeometry(
      new THREE.CylinderGeometry(rimRadius, rimRadius, rect.depth + 0.24, 10)
    );
    rimEWGeo.rotateX(Math.PI / 2);
    for (const xSign of [-1, 1] as const) {
      const rail = new THREE.Mesh(rimEWGeo, rimMat);
      rail.position.set(xSign * (rect.width / 2 + 0.07), -0.095, 0);
      rail.castShadow = true;
      rail.receiveShadow = true;
      deck.add(rail);
    }

    // Rope lashings across the bamboo deck (flush below/at y = 0.004).
    const ropeStripGeo = this.trackGeometry(new THREE.BoxGeometry(rect.width - 0.18, 0.018, 0.055));
    for (const zPos of [-1.05, 0, 1.05]) {
      const rope = new THREE.Mesh(ropeStripGeo, tieMat);
      rope.position.set(0, -0.005, zPos);
      rope.receiveShadow = true;
      deck.add(rope);
    }
    const knotGeo = this.trackGeometry(new THREE.TorusGeometry(0.11, 0.028, 6, 10));
    for (const zSign of [-1, 1] as const) {
      for (const xPos of [-rect.width / 2, -1.4, 0, 1.4, rect.width / 2]) {
        const knot = new THREE.Mesh(knotGeo, tieMat);
        knot.position.set(xPos, -0.085, zSign * (rect.depth / 2 + 0.07));
        knot.rotation.y = Math.PI / 2;
        deck.add(knot);
      }
    }

    return deck;
  }

  private buildFoamGroup(raftId: Story42RaftId, rect: Story42RaftFloorRectDev): THREE.Group {
    const group = new THREE.Group();
    group.name = `story42_raft_foam_${raftId}`;
    const geometry = this.trackGeometry(new THREE.SphereGeometry(1, 8, 5));
    const xPositions = [-2.2, -0.75, 0.75, 2.2];
    for (const side of [-1, 1] as const) {
      xPositions.forEach((x, index) => {
        const mesh = new THREE.Mesh(geometry, this.foamMaterial);
        const scaleX = 0.24 + (index % 2) * 0.04;
        const scaleY = 0.045;
        const scaleZ = 0.09;
        mesh.position.set(x, WATER_SURFACE_Y + 0.06, side * (rect.depth / 2 + 0.14));
        mesh.scale.set(scaleX, scaleY, scaleZ);
        group.add(mesh);
        this.foamPulses.push({
          mesh,
          phase: index * 0.9 + (side < 0 ? 0 : Math.PI) + (raftId === 'southRaft' ? 1.1 : 0),
          scaleX,
          scaleY,
          scaleZ
        });
      });
    }
    return group;
  }

  /** East-edge hanging lantern pole observed on both rafts in preview-1.jpg and preview-2.jpg. */
  private buildRaftLantern(raftId: Story42RaftId, rect: Story42RaftFloorRectDev): THREE.Group {
    const group = new THREE.Group();
    group.name = `story42_lantern_${raftId}`;

    const woodMat = this.trackMaterial(
      new THREE.MeshStandardMaterial({ color: 0x5c422c, roughness: 0.9 })
    );
    const ironMat = this.trackMaterial(
      new THREE.MeshStandardMaterial({ color: 0x2f332e, roughness: 0.72, metalness: 0.35 })
    );
    const glowMat = this.trackMaterial(
      new THREE.MeshStandardMaterial({
        color: 0xffd166,
        emissive: 0xff9f1c,
        emissiveIntensity: 1.15,
        roughness: 0.32
      })
    );

    const postX = rect.width / 2 + 0.22;
    const postZ = raftId === 'northRaft' ? -0.35 : 0.25;
    const postHeight = 1.9;

    const post = new THREE.Mesh(
      this.trackGeometry(new THREE.CylinderGeometry(0.06, 0.075, postHeight, 8)),
      woodMat
    );
    post.position.set(postX, postHeight / 2 - 0.12, postZ);
    post.castShadow = true;
    group.add(post);

    const armLength = 0.68;
    const arm = new THREE.Mesh(
      this.trackGeometry(new THREE.BoxGeometry(armLength, 0.075, 0.075)),
      woodMat
    );
    arm.position.set(postX + armLength / 2 - 0.03, postHeight - 0.15, postZ);
    arm.castShadow = true;
    group.add(arm);

    const brace = new THREE.Mesh(
      this.trackGeometry(new THREE.BoxGeometry(0.42, 0.055, 0.055)),
      woodMat
    );
    brace.position.set(postX + 0.18, postHeight - 0.33, postZ);
    brace.rotation.z = Math.PI / 4;
    group.add(brace);

    const hangX = postX + armLength - 0.1;
    const chain = new THREE.Mesh(
      this.trackGeometry(new THREE.CylinderGeometry(0.015, 0.015, 0.22, 6)),
      ironMat
    );
    chain.position.set(hangX, postHeight - 0.28, postZ);
    group.add(chain);

    const cap = new THREE.Mesh(
      this.trackGeometry(new THREE.ConeGeometry(0.14, 0.1, 6)),
      ironMat
    );
    cap.position.set(hangX, postHeight - 0.39, postZ);
    group.add(cap);

    const bulb = new THREE.Mesh(
      this.trackGeometry(new THREE.CylinderGeometry(0.095, 0.08, 0.18, 6)),
      glowMat
    );
    bulb.position.set(hangX, postHeight - 0.52, postZ);
    group.add(bulb);

    const basePlate = new THREE.Mesh(
      this.trackGeometry(new THREE.CylinderGeometry(0.11, 0.1, 0.04, 6)),
      ironMat
    );
    basePlate.position.set(hangX, postHeight - 0.62, postZ);
    group.add(basePlate);

    this.lanternGlows.push({
      material: glowMat,
      phase: raftId === 'northRaft' ? 0 : Math.PI * 0.7
    });
    return group;
  }

  /** Blue chevron counter-height conveyor belts mounted per raft atop shared counter stations. */
  private buildCounterBeltSurfaces(raftId: Story42RaftId): THREE.Group {
    const group = new THREE.Group();
    group.name = `story42_counter_belts_${raftId}`;

    const belt = STORY42_COUNTER_BELTS_DEV[raftId];
    const plateMat = this.trackMaterial(
      new THREE.MeshStandardMaterial({ color: 0x3b6f8a, roughness: 0.62, metalness: 0.08 })
    );
    const trimMat = this.trackMaterial(
      new THREE.MeshStandardMaterial({ color: 0x223843, roughness: 0.78 })
    );
    const chevronMat = this.trackMaterial(
      new THREE.MeshStandardMaterial({
        color: 0x67c5e8,
        emissive: 0x1b5c78,
        emissiveIntensity: 0.35,
        roughness: 0.45
      })
    );

    const plateSpan = STORY42_GRID_STEP_DEV * 0.94;
    const plateGeo = this.trackGeometry(new THREE.BoxGeometry(plateSpan, 0.016, plateSpan));
    const trimGeo = this.trackGeometry(new THREE.BoxGeometry(STORY42_GRID_STEP_DEV * 0.98, 0.018, STORY42_GRID_STEP_DEV * 0.98));
    const chevronArmGeo = this.trackGeometry(new THREE.BoxGeometry(0.038, 0.008, 0.18));

    const surfaceY = belt.surfaceHeightDev;
    for (const tile of belt.tiles) {
      const trim = new THREE.Mesh(trimGeo, trimMat);
      trim.position.set(tile.localX, surfaceY + 0.003, tile.localZ);
      trim.receiveShadow = true;
      group.add(trim);

      const plate = new THREE.Mesh(plateGeo, plateMat);
      plate.position.set(tile.localX, surfaceY + 0.008, tile.localZ);
      plate.receiveShadow = true;
      group.add(plate);

      const yaw = Math.atan2(tile.directionX, tile.directionZ);
      for (const phaseIndex of [0, 1] as const) {
        const markerGroup = new THREE.Group();
        markerGroup.rotation.y = yaw;

        const leftWing = new THREE.Mesh(chevronArmGeo, chevronMat);
        leftWing.position.set(-0.056, 0, -0.045);
        leftWing.rotation.y = Math.PI / 4;

        const rightWing = new THREE.Mesh(chevronArmGeo, chevronMat);
        rightWing.position.set(0.056, 0, -0.045);
        rightWing.rotation.y = -Math.PI / 4;

        markerGroup.add(leftWing, rightWing);
        markerGroup.position.set(tile.localX, surfaceY + 0.019, tile.localZ);
        group.add(markerGroup);

        this.beltChevrons.push({
          group: markerGroup,
          tile,
          phaseIndex,
          baseY: surfaceY + 0.019
        });
      }
    }

    return group;
  }

  private buildSwampWaterGroup(): THREE.Group {
    const group = new THREE.Group();
    group.name = 'story42_swamp_water';

    const spanX = STORY42_VIEW_BOUNDS_DEV.maxX - STORY42_VIEW_BOUNDS_DEV.minX + 12;
    const spanZ = STORY42_VIEW_BOUNDS_DEV.maxZ - STORY42_VIEW_BOUNDS_DEV.minZ + 12;

    const bed = new THREE.Mesh(
      this.trackGeometry(new THREE.PlaneGeometry(spanX, spanZ)),
      this.trackMaterial(new THREE.MeshStandardMaterial({ color: 0x0e170a, roughness: 0.98 }))
    );
    bed.rotation.x = -Math.PI / 2;
    bed.position.set(0, -1.45, 0);
    group.add(bed);

    const water = new THREE.Mesh(
      this.trackGeometry(new THREE.PlaneGeometry(spanX, spanZ)),
      this.trackMaterial(
        new THREE.MeshStandardMaterial({
          color: 0x182c16,
          emissive: 0x091408,
          emissiveIntensity: 0.15,
          roughness: 0.22,
          metalness: 0.08,
          transparent: true,
          opacity: 0.96
        })
      )
    );
    water.rotation.x = -Math.PI / 2;
    water.position.set(0, WATER_SURFACE_Y, 0);
    water.receiveShadow = true;
    group.add(water);

    const streakGeo = this.trackGeometry(new THREE.BoxGeometry(0.88, 0.012, 0.042));
    const minX = STORY42_MOVEMENT_BOUNDS_DEV.minX - 2.2;
    const maxX = STORY42_MOVEMENT_BOUNDS_DEV.maxX + 2.2;
    const minZ = STORY42_MOVEMENT_BOUNDS_DEV.minZ - 1.5;
    const zSpan = STORY42_MOVEMENT_BOUNDS_DEV.maxZ - STORY42_MOVEMENT_BOUNDS_DEV.minZ + 3;
    for (let i = 0; i < WATER_STREAK_COUNT; i += 1) {
      const baseX = minX + ((i * 3.17) % (maxX - minX));
      const z = minZ + ((i * 1.43) % zSpan);
      const mesh = new THREE.Mesh(streakGeo, this.streakMaterial);
      mesh.position.set(baseX, WATER_SURFACE_Y + 0.012, z);
      group.add(mesh);
      this.waterStreaks.push({
        mesh,
        baseX,
        phase: i * 0.93,
        speed: 0.28 + (i % 4) * 0.045
      });
    }

    return group;
  }

  /** Swamp shoreline mounds, gnarled trees, and warm clearing outside view/play bounds. */
  private buildSwampBanksAndTrees(): THREE.Group {
    const group = new THREE.Group();
    group.name = 'story42_swamp_banks_and_trees';

    const mudMat = this.trackMaterial(
      new THREE.MeshStandardMaterial({ color: 0x2c361d, roughness: 0.96, flatShading: true })
    );
    const trunkMat = this.trackMaterial(
      new THREE.MeshStandardMaterial({ color: 0x2d241c, roughness: 0.94, flatShading: true })
    );
    const foliageDarkMat = this.trackMaterial(
      new THREE.MeshStandardMaterial({ color: 0x1e3819, roughness: 0.9, flatShading: true })
    );
    const foliageMossMat = this.trackMaterial(
      new THREE.MeshStandardMaterial({ color: 0x355822, roughness: 0.88, flatShading: true })
    );
    const foliageGoldMat = this.trackMaterial(
      new THREE.MeshStandardMaterial({
        color: 0x9aa938,
        emissive: 0x3e4612,
        emissiveIntensity: 0.28,
        roughness: 0.85,
        flatShading: true
      })
    );
    const lilyMat = this.trackMaterial(
      new THREE.MeshStandardMaterial({ color: 0x457d28, roughness: 0.82 })
    );

    const moundGeo = this.trackGeometry(new THREE.DodecahedronGeometry(1, 0));
    const trunkGeo = this.trackGeometry(new THREE.CylinderGeometry(0.22, 0.38, 1, 7));
    const canopyGeo = this.trackGeometry(new THREE.DodecahedronGeometry(1, 1));
    const lilyGeo = this.trackGeometry(new THREE.CylinderGeometry(0.28, 0.28, 0.025, 10));

    const northBankZ = STORY42_VIEW_BOUNDS_DEV.minZ - 0.9;
    for (let i = 0; i < 11; i += 1) {
      const x = -8.2 + i * 1.64;
      const mound = new THREE.Mesh(moundGeo, mudMat);
      mound.position.set(x, -0.18 + (i % 3) * 0.08, northBankZ - (i % 2) * 0.45);
      mound.scale.set(1.25 + (i % 2) * 0.3, 0.55 + (i % 3) * 0.12, 0.95);
      mound.receiveShadow = true;
      this.proceduralBankMounds.push(mound);
      group.add(mound);
    }

    const treeSpecs: ReadonlyArray<{ x: number; z: number; h: number; gold?: boolean }> = [
      { x: -6.8, z: northBankZ - 0.7, h: 2.6 },
      { x: -4.2, z: northBankZ - 1.1, h: 3.1 },
      { x: -1.4, z: northBankZ - 0.9, h: 2.8 },
      { x: 1.9, z: northBankZ - 1.0, h: 3.2, gold: true },
      { x: 4.9, z: northBankZ - 0.8, h: 2.7 },
      { x: 7.4, z: northBankZ - 0.6, h: 2.5 }
    ];
    for (const spec of treeSpecs) {
      const trunk = new THREE.Mesh(trunkGeo, trunkMat);
      trunk.position.set(spec.x, spec.h * 0.35 - 0.3, spec.z);
      trunk.scale.set(1, spec.h, 1);
      trunk.rotation.z = (spec.x % 2) * 0.08;
      trunk.castShadow = true;
      group.add(trunk);

      const canopy = new THREE.Mesh(
        canopyGeo,
        spec.gold ? foliageGoldMat : spec.x < 0 ? foliageDarkMat : foliageMossMat
      );
      canopy.position.set(spec.x, spec.h * 0.85, spec.z);
      canopy.scale.set(1.15, 0.82, 1.05);
      canopy.castShadow = true;
      group.add(canopy);
    }

    const lilyPositions: ReadonlyArray<readonly [number, number]> = [
      [-5.9, -4.6],
      [-6.3, 3.2],
      [6.1, -4.8],
      [6.4, 3.4],
      [-4.9, 5.9],
      [4.7, 5.9]
    ];
    for (const [lx, lz] of lilyPositions) {
      const lily = new THREE.Mesh(lilyGeo, lilyMat);
      lily.position.set(lx, WATER_SURFACE_Y + 0.02, lz);
      group.add(lily);
    }

    return group;
  }

  private async loadSwampBankGlb(): Promise<void> {
    const asset = await loadOc2Glb25Asset('s42-swamp-bank-stakes-v01.glb');
    if (!asset) return;
    if (this.disposed) {
      asset.dispose();
      return;
    }
    this.swampBankAsset = asset;
    const glbGroup = new THREE.Group();
    glbGroup.name = 'Story42SwampBankStakesGlb';
    const northBankZ = -5.1;
    for (const bx of [-5.5, 0, 5.5]) {
      const bank = asset.create();
      if (!bank) continue;
      bank.position.set(bx, -0.04, northBankZ);
      glbGroup.add(bank);
    }
    this.swampBankGlbGroup = glbGroup;
    this.swampBankGroup.add(glbGroup);
    for (const mound of this.proceduralBankMounds) {
      mound.visible = false;
    }
  }

  private updateWaterAndFoam(seconds: number): void {
    const minX = STORY42_MOVEMENT_BOUNDS_DEV.minX - 2.2;
    const maxX = STORY42_MOVEMENT_BOUNDS_DEV.maxX + 2.2;
    const span = maxX - minX;
    for (const entry of this.waterStreaks) {
      const unwrapped = entry.baseX + seconds * entry.speed - minX;
      const wrapped = ((unwrapped % span) + span) % span;
      entry.mesh.position.x = minX + wrapped;
      entry.mesh.rotation.y = Math.sin(seconds * 0.32 + entry.phase) * 0.05;
    }
    this.streakMaterial.opacity = 0.22 + 0.08 * (0.5 + 0.5 * Math.sin(seconds * 0.75));
    this.foamMaterial.opacity = 0.38 + 0.08 * (0.5 + 0.5 * Math.sin(seconds * 1.45));
    for (const entry of this.foamPulses) {
      const pulse = 1 + 0.05 * Math.sin(seconds * 1.65 + entry.phase);
      entry.mesh.scale.set(entry.scaleX * pulse, entry.scaleY * pulse, entry.scaleZ * pulse);
    }
  }

  private updateBeltChevrons(seconds: number): void {
    for (const entry of this.beltChevrons) {
      const phase = ((seconds * BELT_CHEVRON_CYCLE_SPEED + entry.phaseIndex * 0.5) % 1 + 1) % 1;
      const offset = (phase - 0.5) * BELT_CHEVRON_TRAVEL_SPAN;
      entry.group.position.set(
        entry.tile.localX + entry.tile.directionX * offset,
        entry.baseY,
        entry.tile.localZ + entry.tile.directionZ * offset
      );
    }
  }

  private updateLanternGlow(seconds: number): void {
    for (const entry of this.lanternGlows) {
      entry.material.emissiveIntensity = 1.05 + 0.16 * Math.sin(seconds * 3.1 + entry.phase);
    }
  }
}
