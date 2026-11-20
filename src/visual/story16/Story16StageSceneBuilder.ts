import * as THREE from 'three';
import type {
  Story16HeldItem,
  Story16PreparedIngredientId,
  Story16RawIngredientId,
  Story16StageId,
  Story16StageLayout,
  Story16StateSnapshot,
  Story16StationSpec
} from './story-1-6-types';

type MeshLookup = (propName: string) => THREE.Object3D | null;

/**
 * Marks nodes whose geometry/materials are shared with a loaded asset set (AssetStore prop
 * clones share props.glb resources). Only the asset set may release those; clearing a held item
 * or a station surface must never dispose them.
 */
const SHARED_ASSET_RESOURCES_FLAG = 'story16SharedAssetResources';

function cloneExternalTemplate(source: THREE.Object3D): THREE.Object3D {
  const cloned = source.clone(true);
  cloned.traverse((obj) => {
    if ((obj as THREE.Mesh).isMesh) {
      const m = obj as THREE.Mesh;
      if (m.geometry) m.geometry = m.geometry.clone();
      if (Array.isArray(m.material)) {
        m.material = m.material.map((mat) => mat.clone());
      } else if (m.material) {
        m.material = m.material.clone();
      }
      m.castShadow = true;
      m.receiveShadow = true;
    }
  });
  return cloned;
}

const ASSET_NAME_FOR_KIND: Readonly<Record<Story16RawIngredientId | Story16PreparedIngredientId, string>> = {
  tomato_whole: 'tomato_whole',
  tomato: 'tomato_chopped',
  lettuce_whole: 'lettuce_whole',
  lettuce: 'lettuce_chopped',
  cucumber_whole: 'cucumber_whole',
  cucumber: 'cucumber_chopped',
  nori: 'nori',
  rice_raw: 'rice_raw',
  cooked_rice: 'cooked_rice'
};

function buildIngredientPropMesh(
  kind: Story16RawIngredientId | Story16PreparedIngredientId,
  lookupAssetMesh?: MeshLookup
): THREE.Object3D {
  const grp = new THREE.Group();
  grp.name = `story16_item_${kind}`;

  // Reuse Pilot/Proxy GLB OR registered Astra E Stage 2 external prop meshes first
  const assetName = ASSET_NAME_FOR_KIND[kind];
  const glbMesh = lookupAssetMesh?.(assetName);
  if (glbMesh) {
    glbMesh.scale.setScalar(1.15);
    grp.add(glbMesh);
    return grp;
  }

  // Fallback stylized temporary meshes for cucumber / nori / rice
  if (kind === 'cucumber_whole') {
    const body = new THREE.Mesh(
      new THREE.CapsuleGeometry(0.075, 0.22, 6, 12),
      new THREE.MeshStandardMaterial({ color: '#2f855a', roughness: 0.45 })
    );
    body.rotation.z = Math.PI / 2;
    body.position.y = 0.08;
    body.castShadow = true;
    grp.add(body);
  } else if (kind === 'cucumber') {
    const sliceMat = new THREE.MeshStandardMaterial({ color: '#68d391', roughness: 0.5 });
    for (let i = -1; i <= 1; i++) {
      const slice = new THREE.Mesh(new THREE.CylinderGeometry(0.065, 0.065, 0.025, 12), sliceMat);
      slice.position.set(i * 0.065, 0.02, (i % 2) * 0.03);
      slice.castShadow = true;
      grp.add(slice);
    }
  } else if (kind === 'nori') {
    const sheet = new THREE.Mesh(
      new THREE.BoxGeometry(0.24, 0.02, 0.24),
      new THREE.MeshStandardMaterial({ color: '#1b3a2b', roughness: 0.8 })
    );
    sheet.position.y = 0.015;
    sheet.castShadow = true;
    grp.add(sheet);
  } else if (kind === 'rice_raw') {
    const sack = new THREE.Mesh(
      new THREE.SphereGeometry(0.12, 12, 10),
      new THREE.MeshStandardMaterial({ color: '#e2e8f0', roughness: 0.85 })
    );
    sack.scale.set(1.0, 0.75, 0.9);
    sack.position.y = 0.09;
    sack.castShadow = true;
    grp.add(sack);
  } else if (kind === 'cooked_rice') {
    const bowl = new THREE.Mesh(
      new THREE.CylinderGeometry(0.12, 0.08, 0.07, 14),
      new THREE.MeshStandardMaterial({ color: '#f8fafc', roughness: 0.35 })
    );
    bowl.position.y = 0.04;
    const rice = new THREE.Mesh(
      new THREE.SphereGeometry(0.11, 12, 10, 0, Math.PI * 2, 0, Math.PI * 0.6),
      new THREE.MeshStandardMaterial({ color: '#ffffff', roughness: 0.65 })
    );
    rice.position.y = 0.06;
    grp.add(bowl, rice);
  } else if (kind === 'lettuce_whole') {
    // Whole lettuce head: light-green flattened sphere on a darker leaf base.
    const head = new THREE.Mesh(
      new THREE.SphereGeometry(0.13, 14, 12),
      new THREE.MeshStandardMaterial({ color: '#68d391', roughness: 0.55 })
    );
    head.scale.set(1.0, 0.72, 1.0);
    head.position.y = 0.09;
    head.castShadow = true;
    const base = new THREE.Mesh(
      new THREE.SphereGeometry(0.1, 12, 10),
      new THREE.MeshStandardMaterial({ color: '#2f855a', roughness: 0.6 })
    );
    base.scale.set(1.0, 0.5, 1.0);
    base.position.y = 0.03;
    base.castShadow = true;
    grp.add(base, head);
  } else if (kind === 'lettuce') {
    // Chopped lettuce: three small light-green leaf pieces.
    const leafMat = new THREE.MeshStandardMaterial({ color: '#68d391', roughness: 0.5 });
    for (let i = -1; i <= 1; i++) {
      const leaf = new THREE.Mesh(new THREE.BoxGeometry(0.09, 0.02, 0.12), leafMat);
      leaf.position.set(i * 0.07, 0.02, (i % 2) * 0.04);
      leaf.rotation.y = i * 0.5;
      leaf.castShadow = true;
      grp.add(leaf);
    }
  } else if (kind === 'tomato_whole') {
    // Whole tomato: red sphere with a green stem.
    const fruit = new THREE.Mesh(
      new THREE.SphereGeometry(0.11, 14, 12),
      new THREE.MeshStandardMaterial({ color: '#e53e3e', roughness: 0.4 })
    );
    fruit.scale.set(1.0, 0.85, 1.0);
    fruit.position.y = 0.09;
    fruit.castShadow = true;
    const stem = new THREE.Mesh(
      new THREE.CylinderGeometry(0.015, 0.02, 0.06, 8),
      new THREE.MeshStandardMaterial({ color: '#2f855a', roughness: 0.6 })
    );
    stem.position.y = 0.19;
    stem.castShadow = true;
    grp.add(fruit, stem);
  } else if (kind === 'tomato') {
    // Chopped tomato: three thin red slices.
    const sliceMat = new THREE.MeshStandardMaterial({ color: '#fc8181', roughness: 0.45 });
    for (let i = -1; i <= 1; i++) {
      const slice = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.06, 0.025, 12), sliceMat);
      slice.position.set(i * 0.06, 0.02, (i % 2) * 0.03);
      slice.castShadow = true;
      grp.add(slice);
    }
  }
  return grp;
}

function buildPlateWithToppingsMesh(
  ingredients: readonly Story16PreparedIngredientId[],
  lookupAssetMesh?: MeshLookup
): THREE.Object3D {
  const grp = new THREE.Group();
  grp.name = 'story16_plate';

  const basePlate = lookupAssetMesh?.('plate');
  if (basePlate) {
    basePlate.scale.setScalar(1.1);
    grp.add(basePlate);
  } else {
    const disc = new THREE.Mesh(
      new THREE.CylinderGeometry(0.24, 0.19, 0.035, 18),
      new THREE.MeshStandardMaterial({ color: '#f5f4f0', roughness: 0.25 })
    );
    disc.position.y = 0.02;
    disc.castShadow = true;
    grp.add(disc);
  }

  if (ingredients.length === 0) return grp;

  const isSushiSet =
    ingredients.includes('nori') || ingredients.includes('cooked_rice');

  if (isSushiSet && ingredients.includes('nori') && ingredients.includes('cooked_rice') && ingredients.includes('cucumber')) {
    const externalSushi = lookupAssetMesh?.('sushi_cucumber');
    if (externalSushi) {
      externalSushi.position.y = 0.05;
      grp.add(externalSushi);
      return grp;
    }
    // Render 3 crisp cucumber sushi maki rolls matching `163254.png` card
    const offsets: readonly [number, number][] = [
      [-0.075, 0.045],
      [0.075, 0.045],
      [0, -0.065]
    ];
    for (const [ox, oz] of offsets) {
      const roll = new THREE.Group();
      roll.position.set(ox, 0.07, oz);
      const wrap = new THREE.Mesh(
        new THREE.CylinderGeometry(0.055, 0.055, 0.065, 12),
        new THREE.MeshStandardMaterial({ color: '#1b3a2b', roughness: 0.7 })
      );
      const riceTop = new THREE.Mesh(
        new THREE.CylinderGeometry(0.047, 0.047, 0.068, 12),
        new THREE.MeshStandardMaterial({ color: '#ffffff', roughness: 0.55 })
      );
      const core = new THREE.Mesh(
        new THREE.CylinderGeometry(0.02, 0.02, 0.072, 10),
        new THREE.MeshStandardMaterial({ color: '#48bb78', roughness: 0.45 })
      );
      roll.add(wrap, riceTop, core);
      grp.add(roll);
    }
    return grp;
  }

  // Otherwise layer distinct colored prepared ingredients cleanly atop the plate
  const colorMap: Readonly<Record<Story16PreparedIngredientId, string>> = {
    lettuce: '#48bb78',
    tomato: '#e53e3e',
    cucumber: '#2f855a',
    nori: '#1a202c',
    cooked_rice: '#f8fafc'
  };
  ingredients.forEach((ing, idx) => {
    const angle = (idx / Math.max(1, ingredients.length)) * Math.PI * 2;
    const radius = ingredients.length === 1 ? 0 : 0.07;
    const mound = new THREE.Mesh(
      new THREE.SphereGeometry(0.078, 10, 8),
      new THREE.MeshStandardMaterial({ color: colorMap[ing], roughness: 0.5 })
    );
    mound.scale.set(1.1, 0.55, 1.1);
    mound.position.set(Math.cos(angle) * radius, 0.06 + idx * 0.012, Math.sin(angle) * radius);
    mound.castShadow = true;
    grp.add(mound);
  });

  return grp;
}

function buildDirtyPlateMesh(lookupAssetMesh?: MeshLookup): THREE.Object3D {
  const grp = new THREE.Group();
  grp.name = 'story16_dirty_plate';
  const extDirty = lookupAssetMesh?.('dirty_plate');
  if (extDirty) {
    extDirty.scale.setScalar(1.1);
    grp.add(extDirty);
    return grp;
  }
  const base = buildPlateWithToppingsMesh([], lookupAssetMesh);
  grp.add(base);

  const smudgeMat = new THREE.MeshStandardMaterial({ color: '#78350f', roughness: 0.85 });
  for (const [sx, sz, r] of [
    [-0.06, 0.04, 0.065],
    [0.07, -0.03, 0.055],
    [0.01, 0.07, 0.045]
  ] as const) {
    const spot = new THREE.Mesh(new THREE.CylinderGeometry(r, r, 0.012, 10), smudgeMat);
    spot.position.set(sx, 0.042, sz);
    grp.add(spot);
  }
  return grp;
}

/**
 * Renders Stage-separated temporary procedural 3D environments & station visuals
 * for `Story 1-6` (`balloon`, `balloon_storm`, `descent`, `sushi_restaurant_after_crash`)
 * without duplicating permanent Astra E/M production `.blend` assets.
 */
export class Story16StageSceneBuilder {
  public readonly stageGroup = new THREE.Group();
  public readonly heldVisualRoot = new THREE.Group();
  public readonly knifeVisualRoot = new THREE.Group();

  private activeStage: Story16StageId | null = null;
  private readonly stationItemAnchors = new Map<string, THREE.Group>();
  private readonly progressBars = new Map<string, THREE.Mesh>();
  private readonly animatedFlames: THREE.Object3D[] = [];
  private readonly externalPropTemplates = new Map<string, THREE.Object3D>();
  private readonly externalStageRoots = new Map<'balloon' | 'restaurant', THREE.Object3D>();
  private externalStationCount = 0;
  private proceduralFallbackCount = 0;
  private stormRainStreaks: THREE.Group | null = null;
  private nearestHighlightRing: THREE.Mesh | null = null;
  private lastHeldSignature = '';
  private readonly otherHeldVisuals = new Map<string, { root: THREE.Group; sig: string }>();
  private readonly stationStateSignatures = new Map<string, string>();
  private elapsedSec = 0;

  private readonly resolveProp = (propName: string): THREE.Object3D | null => {
    const ext = this.externalPropTemplates.get(propName);
    if (ext) {
      return cloneExternalTemplate(ext);
    }
    const shared = this.lookupAssetMesh?.(propName) ?? null;
    // AssetStore clones keep the template's geometry/materials (released by AssetStore.dispose()).
    shared?.traverse((node) => {
      node.userData[SHARED_ASSET_RESOURCES_FLAG] = true;
    });
    return shared;
  };

  constructor(private readonly lookupAssetMesh?: MeshLookup) {
    this.stageGroup.name = 'Story16StageEnvironment';
    this.heldVisualRoot.name = 'Story16ChefHeldVisual';
    this.knifeVisualRoot.name = 'Story16ChefKnifeVisual';
    this.knifeVisualRoot.visible = false;
  }

  public registerExternalPropRoot(propId: string, templateRoot: THREE.Object3D): void {
    this.externalPropTemplates.set(propId, cloneExternalTemplate(templateRoot));
    this.stationStateSignatures.clear();
    this.lastHeldSignature = '';
  }

  public registerExternalPropPack(packRoot: THREE.Object3D, propIds: readonly string[]): string[] {
    const registered: string[] = [];
    for (const id of propIds) {
      const found = packRoot.getObjectByName(id);
      if (found) {
        this.registerExternalPropRoot(id, found);
        registered.push(id);
      }
    }
    return registered;
  }

  public mountExternalStageRoot(
    stageGroup: 'balloon' | 'restaurant',
    externalRoot: THREE.Object3D,
    activeLayout?: Story16StageLayout,
    scene?: THREE.Scene
  ): void {
    this.externalStageRoots.set(stageGroup, externalRoot);
    if (activeLayout && scene) {
      const activeGroup: 'balloon' | 'restaurant' =
        activeLayout.stage === 'sushi_restaurant_after_crash' ? 'restaurant' : 'balloon';
      if (activeGroup === stageGroup) {
        this.rebuildEnvironmentForStage(activeLayout, scene);
      }
    }
  }

  public getActiveExternalStageRoot(): THREE.Object3D | null {
    if (!this.activeStage) return null;
    const groupKey: 'balloon' | 'restaurant' =
      this.activeStage === 'sushi_restaurant_after_crash' ? 'restaurant' : 'balloon';
    return this.externalStageRoots.get(groupKey) ?? null;
  }

  public getMountedStationStats(): {
    readonly externalStationCount: number;
    readonly proceduralFallbackCount: number;
    readonly registeredPropIds: readonly string[];
    readonly externalStagesMounted: readonly string[];
  } {
    return {
      externalStationCount: this.externalStationCount,
      proceduralFallbackCount: this.proceduralFallbackCount,
      registeredPropIds: [...this.externalPropTemplates.keys()],
      externalStagesMounted: [...this.externalStageRoots.keys()]
    };
  }

  public syncLayout(
    layout: Story16StageLayout,
    scene: THREE.Scene,
    heldSocket?: THREE.Object3D,
    handRSocket?: THREE.Object3D
  ): void {
    if (this.activeStage !== layout.stage) {
      this.rebuildEnvironmentForStage(layout, scene);
      this.activeStage = layout.stage;
    }
    if (heldSocket && this.heldVisualRoot.parent !== heldSocket) {
      heldSocket.add(this.heldVisualRoot);
    }
    if (handRSocket && this.knifeVisualRoot.parent !== handRSocket) {
      if (this.knifeVisualRoot.children.length === 0) {
        const knifeMesh =
          this.resolveProp('knife') ??
          new THREE.Mesh(
            new THREE.BoxGeometry(0.04, 0.04, 0.28),
            new THREE.MeshStandardMaterial({ color: '#cbd5e1', metalness: 0.85, roughness: 0.25 })
          );
        this.knifeVisualRoot.add(knifeMesh);
      }
      handRSocket.add(this.knifeVisualRoot);
    }
  }

  private rebuildEnvironmentForStage(layout: Story16StageLayout, scene: THREE.Scene): void {
    this.disposeStageChildren();
    this.stageGroup.rotation.set(0, 0, 0);
    this.stormRainStreaks = null;
    this.stationItemAnchors.clear();
    this.progressBars.clear();
    this.animatedFlames.length = 0;
    this.stationStateSignatures.clear();
    this.externalStationCount = 0;
    this.proceduralFallbackCount = 0;

    // Update sky/background atmosphere per stage (`163232`, `163240`, `163254`, `163303`)
    if (layout.stage === 'balloon') {
      scene.background = new THREE.Color('#4a90d9');
    } else if (layout.stage === 'balloon_storm') {
      scene.background = new THREE.Color('#4a5568');
    } else if (layout.stage === 'descent') {
      scene.background = new THREE.Color('#64748b');
    } else {
      scene.background = new THREE.Color('#1f2937');
    }

    const floorGroup = new THREE.Group();
    floorGroup.name = `stage_floor_${layout.stage}`;

    if (layout.stage === 'sushi_restaurant_after_crash') {
      // Restaurant tile + crashed wooden balloon plank shards (`163303.png`)
      const baseFloor = new THREE.Mesh(
        new THREE.BoxGeometry(8.6, 0.16, 7.4),
        new THREE.MeshStandardMaterial({ color: '#9ca3af', roughness: 0.78 })
      );
      baseFloor.position.set(0, -0.08, -0.1);
      baseFloor.receiveShadow = true;
      floorGroup.add(baseFloor);

      // Damaged plank debris strips from crashed balloon
      const plankMat = new THREE.MeshStandardMaterial({ color: '#b7895c', roughness: 0.72 });
      for (const [px, pz, rot] of [
        [-1.8, -0.5, 0.15],
        [-0.4, 0.8, -0.25],
        [0.9, -1.3, 0.08],
        [2.0, 0.7, -0.12]
      ] as const) {
        const plank = new THREE.Mesh(new THREE.BoxGeometry(1.4, 0.03, 0.28), plankMat);
        plank.position.set(px, 0.015, pz);
        plank.rotation.y = rot;
        plank.receiveShadow = true;
        floorGroup.add(plank);
      }

      // Outer crimson/brick restaurant perimeter + NEGI SUSHI cyan sign bar
      const backWall = new THREE.Mesh(
        new THREE.BoxGeometry(9.0, 1.35, 0.28),
        new THREE.MeshStandardMaterial({ color: '#7f1d1d', roughness: 0.75 })
      );
      backWall.position.set(0, 0.65, -4.05);
      const neonSign = new THREE.Mesh(
        new THREE.BoxGeometry(3.2, 0.28, 0.12),
        new THREE.MeshStandardMaterial({
          color: '#38bdf8',
          emissive: '#0284c7',
          emissiveIntensity: 0.9
        })
      );
      neonSign.position.set(0, 1.15, -3.88);
      floorGroup.add(backWall, neonSign);
    } else {
      // Hot-air balloon wooden gondola deck (`163232`, `163240`, `163254`)
      const deck = new THREE.Mesh(
        new THREE.BoxGeometry(7.2, 0.2, 6.8),
        new THREE.MeshStandardMaterial({ color: '#c69966', roughness: 0.68 })
      );
      deck.position.set(0, -0.1, -0.15);
      deck.receiveShadow = true;
      floorGroup.add(deck);

      // Sandbag bamboo railing posts at 4 corners
      const railMat = new THREE.MeshStandardMaterial({ color: '#9c7349', roughness: 0.75 });
      for (const [rx, rz, rw, rd] of [
        [0, -3.6, 7.2, 0.2],
        [0, 3.3, 7.2, 0.2],
        [-3.6, -0.15, 0.2, 6.9],
        [3.6, -0.15, 0.2, 6.9]
      ] as const) {
        const rail = new THREE.Mesh(new THREE.BoxGeometry(rw, 0.35, rd), railMat);
        rail.position.set(rx, 0.18, rz);
        rail.castShadow = true;
        floorGroup.add(rail);
      }

      // Center balloon burner assembly
      const burnerBase = new THREE.Mesh(
        new THREE.BoxGeometry(0.85, 0.45, 0.85),
        new THREE.MeshStandardMaterial({ color: '#8f6543', roughness: 0.72 })
      );
      burnerBase.position.set(0, 0.22, 0);
      burnerBase.castShadow = true;
      const flame = new THREE.Mesh(
        new THREE.ConeGeometry(0.28, 0.65, 10),
        new THREE.MeshStandardMaterial({
          color: '#fb923c',
          emissive: '#ea580c',
          emissiveIntensity: 1.2
        })
      );
      flame.position.set(0, 0.75, 0);
      this.animatedFlames.push(flame);
      floorGroup.add(burnerBase, flame);

      if (layout.stage === 'balloon_storm' || layout.stage === 'descent') {
        const streaks = new THREE.Group();
        streaks.name = 'storm_rain_streaks';
        const streakMat = new THREE.MeshBasicMaterial({
          color: '#e2e8f0',
          transparent: true,
          opacity: 0.38
        });
        for (let i = 0; i < 16; i++) {
          const streak = new THREE.Mesh(new THREE.BoxGeometry(0.03, 1.35, 0.03), streakMat);
          const ang = (i / 16) * Math.PI * 2;
          const r = 4.2 + (i % 3) * 0.9;
          streak.position.set(Math.cos(ang) * r, 2.2 + (i % 4) * 0.6, Math.sin(ang) * r);
          streak.rotation.z = 0.25;
          streaks.add(streak);
        }
        this.stormRainStreaks = streaks;
        floorGroup.add(streaks);

        for (const [fx, fz] of [
          [-3.1, -3.1],
          [3.1, -3.1],
          [-2.8, 2.8]
        ] as const) {
          const cornerFire = new THREE.Mesh(
            new THREE.ConeGeometry(0.24, 0.7, 8),
            new THREE.MeshStandardMaterial({
              color: '#f97316',
              emissive: '#dc2626',
              emissiveIntensity: 1.3
            })
          );
          cornerFire.position.set(fx, 0.45, fz);
          this.animatedFlames.push(cornerFire);
          floorGroup.add(cornerFire);
        }
      }
      if (layout.stage === 'descent') {
        const cloudDisc = new THREE.Mesh(
          new THREE.CylinderGeometry(5.8, 5.8, 0.08, 24),
          new THREE.MeshStandardMaterial({
            color: '#cbd5e1',
            transparent: true,
            opacity: 0.32
          })
        );
        cloudDisc.position.set(0, -1.2, 0);
        floorGroup.add(cloudDisc);
      }
    }

    this.stageGroup.add(floorGroup);

    // Render every station block + FX hook markers for Astra E/M hybrid alignment
    const groupKey: 'balloon' | 'restaurant' =
      layout.stage === 'sushi_restaurant_after_crash' ? 'restaurant' : 'balloon';
    const extRoot = this.externalStageRoots.get(groupKey);

    for (const s of layout.stations) {
      const extNode = extRoot?.getObjectByName(s.stationId);
      if (extNode) {
        const extStation = this.mountExternalStationNode(s, extNode);
        this.stageGroup.add(extStation);
        this.externalStationCount += 1;
      } else {
        const stationObj = this.buildStationMesh(s);
        this.stageGroup.add(stationObj);
        this.proceduralFallbackCount += 1;
      }
    }

    // Nearest interactable indicator ring
    const ringGeom = new THREE.RingGeometry(0.42, 0.52, 24);
    ringGeom.rotateX(-Math.PI / 2);
    const ringMat = new THREE.MeshBasicMaterial({
      color: '#facc15',
      side: THREE.DoubleSide
    });
    this.nearestHighlightRing = new THREE.Mesh(ringGeom, ringMat);
    this.nearestHighlightRing.position.set(0, 0.025, 0);
    this.nearestHighlightRing.visible = false;
    this.stageGroup.add(this.nearestHighlightRing);

    scene.add(this.stageGroup);
  }

  private mountExternalStationNode(s: Story16StationSpec, sourceNode: THREE.Object3D): THREE.Group {
    const grp = new THREE.Group();
    grp.name = s.stationId;
    grp.position.set(s.position[0], 0, s.position[2]);

    const cloned = cloneExternalTemplate(sourceNode);
    cloned.position.set(0, 0, 0);
    grp.add(cloned);

    if (s.kind === 'chopping_board' || s.kind === 'sink' || s.kind === 'stove_pot') {
      const color = s.kind === 'sink' ? '#38bdf8' : s.kind === 'stove_pot' ? '#f59e0b' : '#22c55e';
      const bar = new THREE.Mesh(
        new THREE.BoxGeometry(0.55, 0.05, 0.08),
        new THREE.MeshBasicMaterial({ color })
      );
      bar.position.set(0, s.kind === 'stove_pot' ? 1.28 : 1.15, 0);
      bar.visible = false;
      this.progressBars.set(s.stationId, bar);
      grp.add(bar);
    }

    if (s.kind === 'crate' && s.crateIngredient) {
      // External (GLB) crates otherwise show a bare box: add the ingredient
      // icon on top so each crate is identifiable (mirrors buildStationMesh).
      const topIcon = buildIngredientPropMesh(s.crateIngredient, this.resolveProp);
      topIcon.position.set(0, 0.81, 0);
      topIcon.scale.setScalar(0.85);
      grp.add(topIcon);
    }

    const itemAnchor = new THREE.Group();
    itemAnchor.name = `anchor_${s.stationId}`;
    itemAnchor.position.set(0, s.kind === 'stove_pot' ? 1.02 : 0.84, 0);
    grp.add(itemAnchor);
    this.stationItemAnchors.set(s.stationId, itemAnchor);
    return grp;
  }

  private buildStationMesh(s: Story16StationSpec): THREE.Group {
    const grp = new THREE.Group();
    grp.name = s.stationId;
    grp.position.set(s.position[0], 0, s.position[2]);

    const colorByKind: Readonly<Record<string, string>> = {
      service_pass: '#e2e8f0',
      plate_return: '#9f7aea',
      chopping_board: '#b7791f',
      crate: '#975a16',
      stove_pot: '#4a5568',
      sink: '#63b3ed',
      trash: '#2d3748',
      plate_spawn: '#a06c42',
      counter: '#a06c42'
    };

    const body = new THREE.Mesh(
      new THREE.BoxGeometry(0.92, 0.8, 0.92),
      new THREE.MeshStandardMaterial({
        color: colorByKind[s.kind] ?? '#8f6543',
        roughness: 0.65
      })
    );
    body.position.y = 0.4;
    body.castShadow = true;
    body.receiveShadow = true;
    grp.add(body);

    if (s.kind === 'service_pass') {
      const arrow = new THREE.Mesh(
        new THREE.ConeGeometry(0.22, 0.35, 3),
        new THREE.MeshStandardMaterial({ color: '#1e293b', roughness: 0.5 })
      );
      arrow.rotation.x = -Math.PI / 2;
      arrow.position.set(0, 0.83, 0);
      grp.add(arrow);
    } else if (s.kind === 'chopping_board') {
      const board = new THREE.Mesh(
        new THREE.BoxGeometry(0.62, 0.05, 0.54),
        new THREE.MeshStandardMaterial({ color: '#e2c091', roughness: 0.55 })
      );
      board.position.set(0, 0.825, 0);
      grp.add(board);

      const bar = new THREE.Mesh(
        new THREE.BoxGeometry(0.55, 0.05, 0.08),
        new THREE.MeshBasicMaterial({ color: '#22c55e' })
      );
      bar.position.set(0, 1.15, 0);
      bar.visible = false;
      this.progressBars.set(s.stationId, bar);
      grp.add(bar);
    } else if (s.kind === 'crate' && s.crateIngredient) {
      const topIcon = buildIngredientPropMesh(s.crateIngredient, this.resolveProp);
      topIcon.position.set(0, 0.81, 0);
      topIcon.scale.setScalar(0.85);
      grp.add(topIcon);
    } else if (s.kind === 'sink') {
      const bar = new THREE.Mesh(
        new THREE.BoxGeometry(0.55, 0.05, 0.08),
        new THREE.MeshBasicMaterial({ color: '#38bdf8' })
      );
      bar.position.set(0, 1.15, 0);
      bar.visible = false;
      this.progressBars.set(s.stationId, bar);
      grp.add(bar);
    } else if (s.kind === 'stove_pot') {
      const pot = new THREE.Mesh(
        new THREE.CylinderGeometry(0.24, 0.21, 0.24, 16),
        new THREE.MeshStandardMaterial({ color: '#cbd5e1', metalness: 0.7, roughness: 0.35 })
      );
      pot.position.set(0, 0.92, 0);
      grp.add(pot);

      const bar = new THREE.Mesh(
        new THREE.BoxGeometry(0.55, 0.05, 0.08),
        new THREE.MeshBasicMaterial({ color: '#f59e0b' })
      );
      bar.position.set(0, 1.28, 0);
      bar.visible = false;
      this.progressBars.set(s.stationId, bar);
      grp.add(bar);
    }

    const itemAnchor = new THREE.Group();
    itemAnchor.name = `anchor_${s.stationId}`;
    itemAnchor.position.set(0, s.kind === 'stove_pot' ? 1.02 : 0.84, 0);
    grp.add(itemAnchor);
    this.stationItemAnchors.set(s.stationId, itemAnchor);

    return grp;
  }

  public syncDynamicState(
    snapshot: Story16StateSnapshot,
    nearestStation: Story16StationSpec | null,
    dtSec: number,
    isChopping = false
  ): void {
    this.elapsedSec += dtSec;
    this.knifeVisualRoot.visible = isChopping;

    if (snapshot.stage === 'balloon_storm') {
      this.stageGroup.rotation.z = Math.sin(this.elapsedSec * 2.2) * 0.025;
      this.stageGroup.rotation.x = Math.cos(this.elapsedSec * 1.7) * 0.015;
    } else if (snapshot.stage === 'descent') {
      this.stageGroup.rotation.z = Math.sin(this.elapsedSec * 3.1) * 0.038;
      this.stageGroup.rotation.x = Math.cos(this.elapsedSec * 2.5) * 0.024;
    } else {
      this.stageGroup.rotation.set(0, 0, 0);
    }

    if (this.stormRainStreaks) {
      this.stormRainStreaks.position.y = -((this.elapsedSec * 5.0) % 2.0);
    }

    for (let i = 0; i < this.animatedFlames.length; i++) {
      const f = this.animatedFlames[i];
      const pulse = 0.88 + Math.sin(this.elapsedSec * 9.5 + i * 1.3) * 0.16;
      f.scale.set(pulse, 0.9 + Math.cos(this.elapsedSec * 12 + i) * 0.2, pulse);
    }

    if (this.nearestHighlightRing) {
      if (nearestStation) {
        this.nearestHighlightRing.visible = true;
        this.nearestHighlightRing.position.set(
          nearestStation.position[0],
          0.03,
          nearestStation.position[2]
        );
      } else {
        this.nearestHighlightRing.visible = false;
      }
    }

    // Sync items sitting on station surfaces
    for (const st of snapshot.stations) {
      const anchor = this.stationItemAnchors.get(st.stationId);
      if (!anchor) continue;

      const sig = JSON.stringify({ item: st.itemOnSurface, cook: st.cookingState?.ready ?? null });
      if (this.stationStateSignatures.get(st.stationId) !== sig) {
        this.stationStateSignatures.set(st.stationId, sig);
        this.clearGroup(anchor);
        if (st.itemOnSurface) {
          if (st.itemOnSurface.kind === 'raw' || st.itemOnSurface.kind === 'prepared') {
            anchor.add(buildIngredientPropMesh(st.itemOnSurface.ingredient, this.resolveProp));
          } else if (st.itemOnSurface.kind === 'plate') {
            anchor.add(buildPlateWithToppingsMesh(st.itemOnSurface.ingredients, this.resolveProp));
          } else if (st.itemOnSurface.kind === 'dirty_plate') {
            anchor.add(buildDirtyPlateMesh(this.resolveProp));
          }
        } else if (st.cookingState?.ready) {
          anchor.add(buildIngredientPropMesh('cooked_rice', this.resolveProp));
        }
      }

      const bar = this.progressBars.get(st.stationId);
      if (bar) {
        if (st.itemOnSurface?.kind === 'raw' && st.itemOnSurface.chopCount > 0) {
          bar.visible = true;
          bar.scale.x = Math.max(0.15, st.itemOnSurface.chopCount / 3);
        } else if (st.itemOnSurface?.kind === 'dirty_plate' && st.itemOnSurface.washCount > 0) {
          bar.visible = true;
          bar.scale.x = Math.max(0.15, st.itemOnSurface.washCount / 2);
        } else if (st.cookingState) {
          bar.visible = true;
          bar.scale.x = Math.max(
            0.15,
            st.cookingState.elapsedSec / st.cookingState.durationSec
          );
          (bar.material as THREE.MeshBasicMaterial).color.set(
            st.cookingState.ready ? '#22c55e' : '#f59e0b'
          );
        } else {
          bar.visible = false;
        }
      }
    }

    // Sync chef carried item visual on `carry_socket`
    const heldSig = JSON.stringify(snapshot.heldItem);
    if (this.lastHeldSignature !== heldSig) {
      this.lastHeldSignature = heldSig;
      this.clearGroup(this.heldVisualRoot);
      const mesh = this.createHeldMesh(snapshot.heldItem);
      if (mesh) {
        this.heldVisualRoot.add(mesh);
      }
    }
  }

  /**
   * Two-chef play: the active chef's item stays on `heldVisualRoot`; every other chef shows its own
   * hand item on its own carry socket here. Entries not listed are removed.
   */
  public syncOtherChefHeldVisuals(
    entries: readonly {
      readonly actorId: string;
      readonly socket: THREE.Object3D | undefined;
      readonly item: Story16HeldItem | null;
    }[]
  ): void {
    const keep = new Set<string>();
    for (const entry of entries) {
      keep.add(entry.actorId);
      let slot = this.otherHeldVisuals.get(entry.actorId);
      if (!slot) {
        const root = new THREE.Group();
        root.name = `Story16ChefHeldVisual_${entry.actorId}`;
        slot = { root, sig: '' };
        this.otherHeldVisuals.set(entry.actorId, slot);
      }
      if (entry.socket && slot.root.parent !== entry.socket) entry.socket.add(slot.root);
      if (!entry.socket) slot.root.removeFromParent();
      const sig = JSON.stringify(entry.item);
      if (slot.sig !== sig) {
        slot.sig = sig;
        this.clearGroup(slot.root);
        const mesh = this.createHeldMesh(entry.item);
        if (mesh) slot.root.add(mesh);
      }
    }
    for (const [actorId, slot] of [...this.otherHeldVisuals.entries()]) {
      if (keep.has(actorId)) continue;
      this.clearGroup(slot.root);
      slot.root.removeFromParent();
      this.otherHeldVisuals.delete(actorId);
    }
  }

  private createHeldMesh(held: Story16HeldItem | null): THREE.Object3D | null {
    if (!held) return null;
    if (held.kind === 'dirty_plate') {
      return buildDirtyPlateMesh(this.resolveProp);
    }
    if (held.kind === 'plate') {
      return buildPlateWithToppingsMesh(held.ingredients, this.resolveProp);
    }
    return buildIngredientPropMesh(held.ingredient, this.resolveProp);
  }

  private clearGroup(grp: THREE.Group): void {
    while (grp.children.length > 0) {
      const child = grp.children[0];
      grp.remove(child);
      child.traverse((n) => {
        // Shared asset-set resources (e.g. the props.glb plate/tomato carried by any chef) stay
        // alive for the other chefs, stations and the next pickup.
        if (n.userData[SHARED_ASSET_RESOURCES_FLAG] === true) return;
        if ((n as THREE.Mesh).isMesh) {
          const m = n as THREE.Mesh;
          m.geometry?.dispose();
          const mats = Array.isArray(m.material) ? m.material : [m.material];
          for (const mat of mats) mat?.dispose();
        }
      });
    }
  }

  private disposeStageChildren(): void {
    this.clearGroup(this.stageGroup);
    this.stageGroup.removeFromParent();
  }

  public dispose(): void {
    this.syncOtherChefHeldVisuals([]);
    this.clearGroup(this.heldVisualRoot);
    this.heldVisualRoot.removeFromParent();
    this.clearGroup(this.knifeVisualRoot);
    this.knifeVisualRoot.removeFromParent();
    this.disposeStageChildren();
    this.externalPropTemplates.clear();
    this.externalStageRoots.clear();
  }
}
