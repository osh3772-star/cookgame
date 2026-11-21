import * as THREE from 'three';
import {
  SURF34_BELTS_DEV,
  SURF34_GRID_STEP_DEV,
  SURF34_ROOM_BOUNDS_DEV,
  SURF34_VIEW_BOUNDS_DEV,
  SURF34_WIND_BOARD_RAILS_DEV,
  getSurf34WaveSnapshot,
  surf34BeltLength,
  surf34BeltPointAt,
  type Surf34BeltSpec,
  type Surf34WaveSnapshot
} from './SurfStory34WaveKitchen';
import {
  loadOc2Glb25Asset,
  OC2_GLB25_DECISIONS,
  type LoadedOc2Glb25Asset
} from './Oc2Glb25AssetLoader';

interface BeltMarker {
  readonly root: THREE.Group;
  readonly belt: Surf34BeltSpec;
  readonly index: number;
}

interface WindStreak {
  readonly mesh: THREE.Mesh;
  readonly startX: number;
  readonly endX: number;
  readonly z: number;
  readonly phase: number;
}

export class SurfStory34WaveVisual {
  public readonly root = new THREE.Group();

  private readonly ownedGeometries = new Set<THREE.BufferGeometry>();
  private readonly ownedMaterials = new Set<THREE.Material>();
  private readonly beltGroup = new THREE.Group();
  private readonly windRailGroup = new THREE.Group();
  private readonly beltMarkers: BeltMarker[] = [];
  private readonly windStreaks: WindStreak[] = [];
  private readonly waveWash: THREE.Mesh;
  private readonly waveCrest: THREE.Group;
  private readonly waveWashMaterial: THREE.MeshStandardMaterial;
  private readonly foamMaterial: THREE.MeshStandardMaterial;
  private boardwalkAsset: LoadedOc2Glb25Asset | null = null;
  private readonly boardwalkGroup = new THREE.Group();
  private readonly northFenceMeshes: THREE.Mesh[] = [];
  private disposed = false;

  constructor() {
    this.root.name = 'surf34_wave_beach_visual_root';
    this.beltGroup.name = 'surf34_phase_belts';
    this.windRailGroup.name = 'surf34_phase_wind_rails';

    this.buildWaterAndSand();
    this.buildShoreline();
    this.buildBelts();
    this.buildWindRails();
    this.waveWashMaterial = this.trackMaterial(
      new THREE.MeshStandardMaterial({
        color: 0x47c7c1,
        roughness: 0.42,
        transparent: true,
        opacity: 0,
        depthWrite: false
      })
    );
    this.waveWash = this.addMesh(
      this.root,
      this.trackGeometry(new THREE.PlaneGeometry(
        SURF34_ROOM_BOUNDS_DEV.maxX - SURF34_ROOM_BOUNDS_DEV.minX,
        SURF34_ROOM_BOUNDS_DEV.maxZ - SURF34_ROOM_BOUNDS_DEV.minZ
      )),
      this.waveWashMaterial,
      [0, 0.028, 0]
    );
    this.waveWash.rotation.x = -Math.PI / 2;
    this.waveWash.visible = false;
    this.waveWash.name = 'surf34_transient_wave_wash';

    this.foamMaterial = this.trackMaterial(
      new THREE.MeshStandardMaterial({
        color: 0xe7fff1,
        roughness: 0.68,
        transparent: true,
        opacity: 0.72,
        depthWrite: false
      })
    );
    this.waveCrest = this.buildWaveCrest();
    this.root.add(this.waveCrest);
    this.boardwalkGroup.name = OC2_GLB25_DECISIONS.surf34BoardwalkParentGroup;
    this.root.add(this.boardwalkGroup);
    void this.loadBoardwalkTrimGlb();
    this.setSimulationTime(0);
  }

  /** Advances the environment only from caller-owned round time and returns its shared course snapshot. */
  public setSimulationTime(simulationSeconds: number): Surf34WaveSnapshot {
    const snapshot = getSurf34WaveSnapshot(simulationSeconds);
    this.setWaveSnapshot(snapshot);
    return snapshot;
  }

  public setWaveSnapshot(snapshot: Surf34WaveSnapshot): void {
    if (this.disposed) return;
    const phaseSeconds = Number.isFinite(snapshot.phaseSeconds) ? Math.max(0, snapshot.phaseSeconds) : 0;
    this.beltGroup.visible = snapshot.phase === 1;
    this.windRailGroup.visible = snapshot.phase === 2;
    this.updateBeltMarkers(phaseSeconds);
    this.updateWindStreaks(phaseSeconds);
    this.updateWave(snapshot.wave);
  }

  public dispose(): void {
    if (this.disposed) return;
    this.disposed = true;
    this.boardwalkGroup.removeFromParent();
    this.boardwalkGroup.clear();
    this.boardwalkAsset?.dispose();
    this.boardwalkAsset = null;
    this.root.removeFromParent();
    for (const material of this.ownedMaterials) material.dispose();
    for (const geometry of this.ownedGeometries) geometry.dispose();
    this.ownedMaterials.clear();
    this.ownedGeometries.clear();
    this.beltMarkers.length = 0;
    this.windStreaks.length = 0;
  }

  private trackGeometry<T extends THREE.BufferGeometry>(geometry: T): T {
    this.ownedGeometries.add(geometry);
    return geometry;
  }

  private trackMaterial<T extends THREE.Material>(material: T): T {
    this.ownedMaterials.add(material);
    return material;
  }

  private addMesh(
    parent: THREE.Group,
    geometry: THREE.BufferGeometry,
    material: THREE.Material,
    position: readonly [number, number, number],
    castShadow = false
  ): THREE.Mesh {
    const mesh = new THREE.Mesh(geometry, material);
    mesh.position.set(position[0], position[1], position[2]);
    mesh.castShadow = castShadow;
    mesh.receiveShadow = true;
    parent.add(mesh);
    return mesh;
  }

  private buildWaterAndSand(): void {
    const waterMaterial = this.trackMaterial(
      new THREE.MeshStandardMaterial({ color: 0x168f9b, roughness: 0.42, metalness: 0.02 })
    );
    const waterWidth = SURF34_VIEW_BOUNDS_DEV.maxX - SURF34_VIEW_BOUNDS_DEV.minX + 1.2;
    const waterDepth = SURF34_VIEW_BOUNDS_DEV.maxZ - SURF34_VIEW_BOUNDS_DEV.minZ + 1.2;
    const water = this.addMesh(
      this.root,
      this.trackGeometry(new THREE.PlaneGeometry(waterWidth, waterDepth)),
      waterMaterial,
      [0, -0.24, 0]
    );
    water.rotation.x = -Math.PI / 2;
    water.name = 'surf34_turquoise_ocean';

    const sandMaterial = this.trackMaterial(
      new THREE.MeshStandardMaterial({ color: 0xd8b678, roughness: 0.96, flatShading: true })
    );
    const sand = this.addMesh(
      this.root,
      this.trackGeometry(new THREE.BoxGeometry(
        SURF34_ROOM_BOUNDS_DEV.maxX - SURF34_ROOM_BOUNDS_DEV.minX,
        0.12,
        SURF34_ROOM_BOUNDS_DEV.maxZ - SURF34_ROOM_BOUNDS_DEV.minZ
      )),
      sandMaterial,
      [0, -0.06, 0]
    );
    sand.name = 'surf34_playable_sand';

    const rippleMaterial = this.trackMaterial(
      new THREE.MeshStandardMaterial({
        color: 0x83dfd5,
        roughness: 0.55,
        transparent: true,
        opacity: 0.5,
        depthWrite: false
      })
    );
    const rippleGeometry = this.trackGeometry(new THREE.BoxGeometry(0.72, 0.012, 0.035));
    for (let index = 0; index < 24; index += 1) {
      const edge = Math.floor(index / 6);
      const offset = (index % 6) / 5;
      const x = edge < 2
        ? -SURF34_ROOM_BOUNDS_DEV.maxX + offset * SURF34_ROOM_BOUNDS_DEV.maxX * 2
        : (edge === 2 ? 1 : -1) * (SURF34_ROOM_BOUNDS_DEV.maxX + 0.34);
      const z = edge < 2
        ? (edge === 0 ? -1 : 1) * (SURF34_ROOM_BOUNDS_DEV.maxZ + 0.34)
        : -SURF34_ROOM_BOUNDS_DEV.maxZ + offset * SURF34_ROOM_BOUNDS_DEV.maxZ * 2;
      const ripple = this.addMesh(this.root, rippleGeometry, rippleMaterial, [x, -0.21, z]);
      ripple.rotation.y = edge < 2 ? 0 : Math.PI / 2;
      ripple.rotation.z = Math.sin(index * 2.3) * 0.025;
    }
  }

  private buildShoreline(): void {
    const postGeometry = this.trackGeometry(new THREE.CylinderGeometry(0.11, 0.14, 0.72, 7));
    const woodMaterial = this.trackMaterial(
      new THREE.MeshStandardMaterial({ color: 0x9b6236, roughness: 0.94, flatShading: true })
    );
    const postX = SURF34_ROOM_BOUNDS_DEV.maxX + 0.28;
    const postZ = SURF34_ROOM_BOUNDS_DEV.maxZ + 0.28;
    const postSpacing = SURF34_GRID_STEP_DEV * 3;
    for (const side of [-1, 1] as const) {
      for (let z = -postZ; z <= postZ + 0.001; z += postSpacing) {
        this.addMesh(this.root, postGeometry, woodMaterial, [side * postX, 0.36, z], true);
      }
      for (let x = -postX; x <= postX + 0.001; x += postSpacing) {
        const post = this.addMesh(this.root, postGeometry, woodMaterial, [x, 0.36, side * postZ], true);
        if (side < 0) this.northFenceMeshes.push(post);
      }
    }
    const railY = 0.4;
    const sideRailGeometry = this.trackGeometry(new THREE.BoxGeometry(0.09, 0.09, postZ * 2));
    for (const side of [-1, 1] as const) {
      this.addMesh(this.root, sideRailGeometry, woodMaterial, [side * postX, railY, 0]);
    }
    const endRailGeometry = this.trackGeometry(new THREE.BoxGeometry(postX * 2, 0.09, 0.09));
    for (const side of [-1, 1] as const) {
      const endRail = this.addMesh(this.root, endRailGeometry, woodMaterial, [0, railY, side * postZ]);
      if (side < 0) this.northFenceMeshes.push(endRail);
    }

    const rockGeometry = this.trackGeometry(new THREE.DodecahedronGeometry(0.42, 0));
    const rockMaterials = [0x89765c, 0xa18b69, 0x756852].map((color) =>
      this.trackMaterial(new THREE.MeshStandardMaterial({ color, roughness: 1, flatShading: true }))
    );
    const rockPositions: readonly (readonly [number, number, number])[] = [
      [-5.9, -0.08, -2.55], [-5.95, -0.12, 0.3], [-5.88, -0.1, 2.65],
      [5.9, -0.11, -2.65], [5.98, -0.1, 0.2], [5.88, -0.08, 2.55],
      [-3.6, -0.1, -4.02], [0.2, -0.12, -4.04], [3.7, -0.1, -4.0],
      [-3.8, -0.1, 4.04], [0.1, -0.12, 4.02], [3.75, -0.1, 4.0]
    ];
    rockPositions.forEach((position, index) => {
      const rock = this.addMesh(
        this.root,
        rockGeometry,
        rockMaterials[index % rockMaterials.length],
        position,
        true
      );
      rock.scale.set(0.82 + (index % 3) * 0.1, 0.7 + (index % 2) * 0.1, 0.74);
      rock.rotation.set(index * 0.04, index * 0.31, index * 0.025);
    });

    this.buildPalmTree(-5.95, -4.18, -1);
    this.buildPalmTree(5.95, -4.18, 1);
    this.buildPalmTree(-5.95, 4.18, 1);
    this.buildPalmTree(5.95, 4.18, -1);
    this.buildStarfish(-3.85, 3.28);
    this.buildStarfish(4.05, 3.28);
  }

  private buildPalmTree(x: number, z: number, lean: number): void {
    const trunkGeometry = this.trackGeometry(new THREE.CylinderGeometry(0.12, 0.2, 1.85, 7));
    const trunkMaterial = this.trackMaterial(
      new THREE.MeshStandardMaterial({ color: 0x865434, roughness: 0.96, flatShading: true })
    );
    const trunk = this.addMesh(this.root, trunkGeometry, trunkMaterial, [x, 0.92, z], true);
    trunk.rotation.z = lean * 0.08;

    const leafGeometry = this.trackGeometry(new THREE.ConeGeometry(0.18, 1.35, 5));
    const leafMaterials = [
      0x367a48,
      0x478b4d,
      0x57924e
    ].map((color) => this.trackMaterial(
      new THREE.MeshStandardMaterial({ color, roughness: 0.9, flatShading: true })
    ));
    for (let index = 0; index < 7; index += 1) {
      const angle = (index / 7) * Math.PI * 2;
      const leaf = this.addMesh(
        this.root,
        leafGeometry,
        leafMaterials[index % leafMaterials.length],
        [x + Math.cos(angle) * 0.42, 1.88, z + Math.sin(angle) * 0.42],
        true
      );
      leaf.rotation.set(Math.cos(angle) * 0.8, -angle, Math.sin(angle) * 0.8);
      leaf.scale.set(1, 1.15, 0.8);
    }
  }

  private buildStarfish(x: number, z: number): void {
    const shape = new THREE.Shape();
    const points = 10;
    for (let index = 0; index < points; index += 1) {
      const angle = -Math.PI / 2 + (index / points) * Math.PI * 2;
      const radius = index % 2 === 0 ? 0.23 : 0.105;
      const px = Math.cos(angle) * radius;
      const py = Math.sin(angle) * radius;
      if (index === 0) shape.moveTo(px, py);
      else shape.lineTo(px, py);
    }
    shape.closePath();
    const material = this.trackMaterial(
      new THREE.MeshStandardMaterial({ color: 0xe58a53, roughness: 0.86, side: THREE.DoubleSide })
    );
    const star = this.addMesh(
      this.root,
      this.trackGeometry(new THREE.ShapeGeometry(shape)),
      material,
      [x, 0.012, z]
    );
    star.rotation.x = -Math.PI / 2;
  }

  private buildBelts(): void {
    const beltMaterial = this.trackMaterial(
      new THREE.MeshStandardMaterial({ color: 0x4a4b49, roughness: 0.86, flatShading: true })
    );
    const edgeMaterial = this.trackMaterial(
      new THREE.MeshStandardMaterial({ color: 0xb77a42, roughness: 0.91, flatShading: true })
    );
    const markerMaterial = this.trackMaterial(
      new THREE.MeshStandardMaterial({ color: 0xe5d7b6, roughness: 0.78 })
    );
    for (const belt of SURF34_BELTS_DEV) {
      for (let index = 1; index < belt.path.length; index += 1) {
        const [ax, az] = belt.path[index - 1];
        const [bx, bz] = belt.path[index];
        const dx = bx - ax;
        const dz = bz - az;
        const length = Math.hypot(dx, dz);
        const centerX = (ax + bx) / 2;
        const centerZ = (az + bz) / 2;
        const segment = new THREE.Group();
        segment.position.set(centerX, 0.075, centerZ);
        segment.rotation.y = Math.atan2(dx, dz);
        this.addMesh(
          segment,
          this.trackGeometry(new THREE.BoxGeometry(0.52, 0.12, length + 0.06)),
          beltMaterial,
          [0, 0, 0]
        );
        for (const side of [-1, 1] as const) {
          this.addMesh(
            segment,
            this.trackGeometry(new THREE.BoxGeometry(0.045, 0.07, length + 0.06)),
            edgeMaterial,
            [side * 0.26, 0.035, 0]
          );
        }
        this.beltGroup.add(segment);
      }
      for (let index = 0; index < 3; index += 1) {
        const marker = new THREE.Group();
        const armGeometry = this.trackGeometry(new THREE.BoxGeometry(0.045, 0.018, 0.22));
        const left = this.addMesh(marker, armGeometry, markerMaterial, [-0.08, 0, -0.04]);
        const right = this.addMesh(marker, armGeometry, markerMaterial, [0.08, 0, -0.04]);
        left.rotation.y = Math.PI - 0.58;
        right.rotation.y = -Math.PI + 0.58;
        this.beltGroup.add(marker);
        this.beltMarkers.push({ root: marker, belt, index });
      }
    }
    this.root.add(this.beltGroup);
  }

  private buildWindRails(): void {
    const railMaterial = this.trackMaterial(
      new THREE.MeshStandardMaterial({ color: 0x9a7046, roughness: 0.9, flatShading: true })
    );
    const streakMaterial = this.trackMaterial(
      new THREE.MeshStandardMaterial({
        color: 0xe6fff2,
        roughness: 0.52,
        transparent: true,
        opacity: 0.65,
        depthWrite: false
      })
    );
    for (const [stationId, rail] of Object.entries(SURF34_WIND_BOARD_RAILS_DEV)) {
      const length = Math.abs(rail.outerX - rail.innerX) + 0.7;
      const centerX = (rail.outerX + rail.innerX) / 2;
      const trackGeometry = this.trackGeometry(new THREE.BoxGeometry(length, 0.075, 0.09));
      for (const side of [-1, 1] as const) {
        this.addMesh(
          this.windRailGroup,
          trackGeometry,
          railMaterial,
          [centerX, 0.055, rail.z + side * 0.2]
        );
      }
      const startX = Math.min(rail.innerX, rail.outerX) - 0.25;
      const endX = Math.max(rail.innerX, rail.outerX) + 0.25;
      for (let index = 0; index < 4; index += 1) {
        const streak = this.addMesh(
          this.windRailGroup,
          this.trackGeometry(new THREE.BoxGeometry(0.4, 0.018, 0.035)),
          streakMaterial,
          [startX, 0.34 + (index % 2) * 0.05, rail.z + (index % 2 ? 0.65 : -0.65)]
        );
        streak.rotation.y = stationId.endsWith('1') ? 0.1 : -0.1;
        this.windStreaks.push({
          mesh: streak,
          startX,
          endX,
          z: streak.position.z,
          phase: index * 0.27 + (stationId.endsWith('1') ? 0 : Math.PI)
        });
      }
    }
    this.root.add(this.windRailGroup);
  }

  private buildWaveCrest(): THREE.Group {
    const group = new THREE.Group();
    group.name = 'surf34_wave_foam_crest';
    const crestGeometry = this.trackGeometry(new THREE.BoxGeometry(
      SURF34_ROOM_BOUNDS_DEV.maxX - SURF34_ROOM_BOUNDS_DEV.minX + 0.55,
      0.018,
      0.12
    ));
    this.addMesh(group, crestGeometry, this.foamMaterial, [0, 0, 0]);
    const foamGeometry = this.trackGeometry(new THREE.SphereGeometry(0.13, 8, 5));
    for (let index = 0; index < 17; index += 1) {
      const foam = this.addMesh(
        group,
        foamGeometry,
        this.foamMaterial,
        [
          -SURF34_ROOM_BOUNDS_DEV.maxX + (index / 16) * (SURF34_ROOM_BOUNDS_DEV.maxX * 2),
          0.035,
          Math.sin(index * 1.71) * 0.06
        ]
      );
      foam.scale.set(1.3, 0.42, 0.72);
    }
    group.visible = false;
    return group;
  }

  private updateBeltMarkers(phaseSeconds: number): void {
    for (const entry of this.beltMarkers) {
      const length = surf34BeltLength(entry.belt);
      if (length <= 0) continue;
      const travel = (phaseSeconds * entry.belt.speedDev / length + entry.index / 3) % 1;
      const [x, z] = surf34BeltPointAt(entry.belt, travel);
      const next = surf34BeltPointAt(entry.belt, (travel + 0.008) % 1);
      entry.root.position.set(x, 0.15, z);
      entry.root.rotation.y = Math.atan2(next[0] - x, next[1] - z);
    }
  }

  private updateWindStreaks(phaseSeconds: number): void {
    for (const entry of this.windStreaks) {
      const span = entry.endX - entry.startX;
      const progress = ((phaseSeconds * 0.62 + entry.phase) % 1 + 1) % 1;
      entry.mesh.position.x = entry.startX + progress * span;
      entry.mesh.position.z = entry.z + Math.sin(phaseSeconds * 1.7 + entry.phase) * 0.08;
    }
  }

  private updateWave(wave: Surf34WaveSnapshot['wave']): void {
    if (!wave) {
      this.waveWash.visible = false;
      this.waveCrest.visible = false;
      return;
    }
    const progress = Math.min(1, Math.max(0, wave.progress));
    const minZ = SURF34_ROOM_BOUNDS_DEV.minZ - 0.75;
    const maxZ = SURF34_ROOM_BOUNDS_DEV.maxZ + 0.75;
    this.waveCrest.position.set(0, 0.045, minZ + (maxZ - minZ) * progress);
    this.waveCrest.visible = true;
    this.waveWash.visible = true;
    this.waveWashMaterial.opacity = 0.08 + Math.sin(Math.PI * progress) * 0.18;
  }

  private async loadBoardwalkTrimGlb(): Promise<void> {
    const asset = await loadOc2Glb25Asset('surf34-boardwalk-trim-v01.glb');
    if (!asset) return;
    if (this.disposed) {
      asset.dispose();
      return;
    }
    this.boardwalkAsset = asset;
    const northEdgeZ = -(SURF34_ROOM_BOUNDS_DEV.maxZ + 0.16);
    for (const xPos of OC2_GLB25_DECISIONS.surf34BoardwalkXPositions) {
      const trim = asset.create();
      if (!trim) continue;
      trim.position.set(xPos, 0, northEdgeZ);
      this.boardwalkGroup.add(trim);
    }
    for (const mesh of this.northFenceMeshes) {
      mesh.visible = false;
    }
  }
}
