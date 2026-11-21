import * as THREE from 'three';
import {
  mountStory16Backdrop,
  separateStory16BakedItems,
  type MountedStory16Backdrop
} from './Story16ExternalAdapter';
import {
  loadStory16SaladPropsAsset,
  STORY16_W12_SALAD_PROPS_GLB_URL,
  type LoadedStory16SaladPropsAsset,
  type W12SaladPropKey
} from './Story16SaladPropsAssetLoader';
import { getStageLayout } from './story-1-6-config';
import type {
  Story16HeldItem,
  Story16PreparedIngredientId,
  Story16RawIngredientId,
  Story16StageId,
  Story16StageLayout,
  Story16StateSnapshot,
  Story16StationSpec
} from './story-1-6-types';
import {
  story16StationFacingYaw,
  type Story16StationGlbModel,
  type Story16StationGlbSource
} from './Story16StationGlbLibrary';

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
      delete m.userData[SHARED_ASSET_RESOURCES_FLAG];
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

const W12_SALAD_KEY_FOR_KIND: Readonly<
  Partial<Record<Story16RawIngredientId | Story16PreparedIngredientId, W12SaladPropKey>>
> = {
  tomato_whole: 'tomato_whole',
  tomato: 'tomato_chopped',
  lettuce_whole: 'lettuce_whole',
  lettuce: 'lettuce_chopped',
  cucumber_whole: 'cucumber_whole',
  cucumber: 'cucumber_chopped'
};

function buildIngredientPropMesh(
  kind: Story16RawIngredientId | Story16PreparedIngredientId,
  lookupAssetMesh?: MeshLookup,
  w12Props?: LoadedStory16SaladPropsAsset | null
): THREE.Object3D {
  const grp = new THREE.Group();
  grp.name = `story16_item_${kind}`;

  const w12Key = W12_SALAD_KEY_FOR_KIND[kind];
  if (w12Key && w12Props) {
    const w12Mesh = w12Props.cloneProp(w12Key, 0.3);
    if (w12Mesh) {
      grp.add(w12Mesh);
      return grp;
    }
  }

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

/** Contact is measured before parenting so a tilted stage or carry socket cannot change it. */
function restOnSurface(root: THREE.Object3D, y: number): void {
  const bounds = new THREE.Box3().setFromObject(root);
  if (!bounds.isEmpty()) root.position.y += y - bounds.min.y;
}

function dishSurfaceAt(dish: THREE.Object3D, x: number, z: number): number {
  const bounds = new THREE.Box3().setFromObject(dish);
  if (bounds.isEmpty()) return 0;
  const ray = new THREE.Raycaster(
    new THREE.Vector3(x, bounds.max.y + 0.02, z),
    new THREE.Vector3(0, -1, 0)
  );
  return ray.intersectObject(dish, true)[0]?.point.y ?? bounds.max.y;
}

function buildPlateWithToppingsMesh(
  ingredients: readonly Story16PreparedIngredientId[],
  lookupAssetMesh?: MeshLookup,
  w12Props?: LoadedStory16SaladPropsAsset | null
): THREE.Object3D {
  const grp = new THREE.Group();
  grp.name = 'story16_plate';

  const basePlate = lookupAssetMesh?.('plate') ?? new THREE.Mesh(
    new THREE.CylinderGeometry(0.24, 0.19, 0.035, 18),
    new THREE.MeshStandardMaterial({ color: '#f5f4f0', roughness: 0.25 })
  );
  basePlate.castShadow = true;
  basePlate.scale.multiplyScalar(1.1);
  restOnSurface(basePlate, 0);
  grp.add(basePlate);

  if (ingredients.length === 0) return grp;
  const plateSize = new THREE.Box3().setFromObject(basePlate).getSize(new THREE.Vector3());
  const plateRadius = Math.min(plateSize.x, plateSize.z) / 2;
  const placeFood = (food: THREE.Object3D, x: number, z: number): void => {
    food.position.set(x, 0, z);
    restOnSurface(food, dishSurfaceAt(basePlate, x, z) + 0.003);
    grp.add(food);
  };

  if (ingredients.length === 3 && ingredients.includes('nori') && ingredients.includes('cooked_rice') &&
      ingredients.includes('cucumber')) {
    const externalSushi = lookupAssetMesh?.('sushi_cucumber');
    if (externalSushi) {
      const size = new THREE.Box3().setFromObject(externalSushi).getSize(new THREE.Vector3());
      const width = Math.max(size.x, size.z);
      if (width > 0) externalSushi.scale.multiplyScalar(Math.min(1, plateRadius * 1.55 / width));
      placeFood(externalSushi, 0, 0);
      return grp;
    }
    const rollRadius = plateRadius * 0.23;
    for (const [x, z] of [[-0.33, 0.2], [0.33, 0.2], [0, -0.29]] as const) {
      const roll = new THREE.Group();
      const wrap = new THREE.Mesh(
        new THREE.CylinderGeometry(rollRadius, rollRadius, 0.065, 12),
        new THREE.MeshStandardMaterial({ color: '#1b3a2b', roughness: 0.7 })
      );
      const rice = new THREE.Mesh(
        new THREE.CylinderGeometry(rollRadius * 0.86, rollRadius * 0.86, 0.009, 12),
        new THREE.MeshStandardMaterial({ color: '#ffffff', roughness: 0.55 })
      );
      const cucumber = new THREE.Mesh(
        new THREE.CylinderGeometry(rollRadius * 0.36, rollRadius * 0.36, 0.006, 10),
        new THREE.MeshStandardMaterial({ color: '#48bb78', roughness: 0.45 })
      );
      rice.position.y = 0.036;
      cucumber.position.y = 0.043;
      roll.add(wrap, rice, cucumber);
      placeFood(roll, x * plateRadius, z * plateRadius);
    }
    return grp;
  }

  const colors: Readonly<Record<Story16PreparedIngredientId, string>> = {
    lettuce: '#48bb78',
    tomato: '#e53e3e',
    cucumber: '#2f855a',
    nori: '#1a202c',
    cooked_rice: '#f8fafc'
  };
  const offset = ingredients.length === 1 ? 0 : plateRadius * 0.53;
  const radius = plateRadius * 0.25;
  const w12Extent = ingredients.length === 1 ? plateRadius * 1.1 : plateRadius * 0.82;
  ingredients.forEach((ingredient, index) => {
    const angle = index / ingredients.length * Math.PI * 2;
    const w12Key = W12_SALAD_KEY_FOR_KIND[ingredient];
    if (w12Key && w12Props) {
      const w12Topping = w12Props.cloneProp(w12Key, w12Extent);
      if (w12Topping) {
        placeFood(w12Topping, Math.cos(angle) * offset, Math.sin(angle) * offset);
        return;
      }
    }
    const geometry = ingredient === 'nori'
      ? new THREE.BoxGeometry(radius * 1.6, 0.01, radius * 1.3)
      : new THREE.SphereGeometry(radius, 10, 8);
    const topping = new THREE.Mesh(geometry, new THREE.MeshStandardMaterial({ color: colors[ingredient], roughness: 0.5 }));
    if (ingredient !== 'nori') topping.scale.y = 0.62;
    topping.castShadow = true;
    placeFood(topping, Math.cos(angle) * offset, Math.sin(angle) * offset);
  });
  return grp;
}

function buildPotContents(ready: boolean): THREE.Mesh {
  const geometry = ready
    ? new THREE.SphereGeometry(0.153, 12, 8, 0, Math.PI * 2, 0, Math.PI / 2)
    : new THREE.CylinderGeometry(0.158, 0.158, 0.01, 18);
  const contents = new THREE.Mesh(
    geometry,
    new THREE.MeshStandardMaterial({ color: ready ? '#fff5d9' : '#dbc6a2', roughness: 0.6 })
  );
  if (ready) contents.scale.y = 0.22;
  restOnSurface(contents, 0);
  return contents;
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
    spot.position.set(sx, dishSurfaceAt(base, sx, sz) + 0.004, sz);
    grp.add(spot);
  }
  return grp;
}

export interface Story16StageSceneBuilderOptions {
  readonly loadW12Props?: boolean;
  readonly w12PropsUrl?: string | null;
}

interface CrateTopSlot {
  readonly station: Story16StationSpec;
  readonly group: THREE.Group;
  readonly surfaceY: number;
  readonly bakedMesh: THREE.Object3D | null;
  activeIcon: THREE.Object3D;
}

interface BoardCueSlot {
  readonly station: Story16StationSpec;
  readonly group: THREE.Group;
  readonly external: boolean;
  readonly fallbackBoard: THREE.Mesh | null;
  readonly cueMount: THREE.Group;
}

/** Surface heights measured from a station GLB library model (replaces the per-kind box offsets). */
interface LibraryStationSurface {
  /** Item anchor in the station group's frame: the model-local item point turned by the station yaw. */
  readonly anchor: THREE.Vector3;
  /** y on which a crate ingredient icon rests. */
  readonly iconY: number;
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
  private currentScene: THREE.Scene | null = null;
  private stageLight: THREE.DirectionalLight | null = null;
  private readonly stationItemAnchors = new Map<string, THREE.Group>();
  private readonly crateTopIcons = new Map<string, THREE.Object3D>();
  private readonly crateTopSlots = new Map<string, CrateTopSlot>();
  private readonly boardCueSlots = new Map<string, BoardCueSlot>();
  private externalBackdrop: MountedStory16Backdrop | null = null;
  private readonly progressBars = new Map<string, THREE.Mesh>();
  private readonly animatedFlames: THREE.Object3D[] = [];
  private readonly externalPropTemplates = new Map<string, THREE.Object3D>();
  private readonly externalStageRoots = new Map<'balloon' | 'restaurant', THREE.Object3D>();
  private externalStationCount = 0;
  private proceduralFallbackCount = 0;
  /** Station GLB library (v1 counter / crate / board, equipment sink / hob / ...); null = boxes only. */
  private stationGlbSource: Story16StationGlbSource | null = null;
  private libraryStationCount = 0;
  /** Decorative knife of each library chopping board, hidden while that board is being chopped. */
  private readonly knifeRests = new Map<string, THREE.Object3D>();
  private stormRainStreaks: THREE.Group | null = null;
  private nearestHighlightRing: THREE.Mesh | null = null;
  private lastHeldSignature = '';
  private readonly otherHeldVisuals = new Map<string, { root: THREE.Group; sig: string }>();
  private readonly stationStateSignatures = new Map<string, string>();
  private w12SaladPropsAsset: LoadedStory16SaladPropsAsset | null = null;
  private knifeUsingW12 = false;
  private disposed = false;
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

  constructor(
    private readonly lookupAssetMesh?: MeshLookup,
    options: Story16StageSceneBuilderOptions = {}
  ) {
    this.stageGroup.name = 'Story16StageEnvironment';
    this.heldVisualRoot.name = 'Story16ChefHeldVisual';
    this.knifeVisualRoot.name = 'Story16ChefKnifeVisual';
    this.knifeVisualRoot.visible = false;

    const shouldLoadW12 = options.loadW12Props !== false && options.w12PropsUrl !== null;
    if (shouldLoadW12) {
      void this.loadW12SaladPropsAsync(options.w12PropsUrl ?? STORY16_W12_SALAD_PROPS_GLB_URL);
    }
  }

  public registerExternalPropRoot(propId: string, templateRoot: THREE.Object3D): void {
    const template = cloneExternalTemplate(templateRoot);
    const previous = this.externalPropTemplates.get(propId);
    if (previous) this.disposeOwnedObjects([previous]);
    this.externalPropTemplates.set(propId, template);
    this.stationStateSignatures.clear();
    this.lastHeldSignature = '';
    for (const slot of this.otherHeldVisuals.values()) slot.sig = '';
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

  /**
   * Registers (or clears with null) the station GLB source. When the active layout and scene are
   * given the environment is rebuilt so already-mounted stations pick the GLBs up; before the first
   * `syncLayout` no rebuild is needed.
   */
  public registerStationGlbSource(
    source: Story16StationGlbSource | null,
    activeLayout?: Story16StageLayout,
    scene?: THREE.Scene
  ): void {
    this.stationGlbSource = source;
    if (activeLayout && scene) {
      this.rebuildEnvironmentForStage(activeLayout, scene);
    }
  }

  public getActiveExternalStageRoot(): THREE.Object3D | null {
    if (!this.activeStage) return null;
    const groupKey: 'balloon' | 'restaurant' =
      this.activeStage === 'sushi_restaurant_after_crash' ? 'restaurant' : 'balloon';
    return this.externalStageRoots.get(groupKey) ?? null;
  }

  /**
   * `externalStationCount` counts every GLB-mounted station (stage pack and station GLB library),
   * `libraryStationCount` the library subset, `proceduralFallbackCount` the box fallbacks.
   */
  public getMountedStationStats(): {
    readonly externalStationCount: number;
    readonly proceduralFallbackCount: number;
    readonly libraryStationCount: number;
    readonly registeredPropIds: readonly string[];
    readonly externalStagesMounted: readonly string[];
  } {
    return {
      externalStationCount: this.externalStationCount,
      proceduralFallbackCount: this.proceduralFallbackCount,
      libraryStationCount: this.libraryStationCount,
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
    }
    if (heldSocket && this.heldVisualRoot.parent !== heldSocket) {
      // A chef switch can move the primary root onto a socket still carrying
      // yesterday's secondary visual. Detach that visual before reparenting.
      for (const slot of this.otherHeldVisuals.values()) {
        if (slot.root.parent === heldSocket) slot.root.removeFromParent();
      }
      heldSocket.add(this.heldVisualRoot);
    }
    if (handRSocket && this.knifeVisualRoot.parent !== handRSocket) {
      if (this.knifeVisualRoot.children.length === 0) {
        const w12Knife = this.w12SaladPropsAsset?.cloneProp('knife', 0.28) ?? null;
        const knifeMesh =
          w12Knife ??
          this.resolveProp('knife') ??
          new THREE.Mesh(
            new THREE.BoxGeometry(0.04, 0.04, 0.28),
            new THREE.MeshStandardMaterial({ color: '#cbd5e1', metalness: 0.85, roughness: 0.25 })
          );
        this.knifeUsingW12 = w12Knife !== null;
        this.knifeVisualRoot.add(knifeMesh);
      }
      handRSocket.add(this.knifeVisualRoot);
    }
  }

  private rebuildEnvironmentForStage(layout: Story16StageLayout, scene: THREE.Scene): void {
    this.currentScene = scene;
    this.disposeStageChildren();
    this.activeStage = layout.stage;
    this.elapsedSec = 0;
    this.stageGroup.rotation.set(0, 0, 0);
    this.stormRainStreaks = null;
    this.stationItemAnchors.clear();
    this.crateTopIcons.clear();
    this.crateTopSlots.clear();
    this.boardCueSlots.clear();
    this.progressBars.clear();
    this.animatedFlames.length = 0;
    this.stationStateSignatures.clear();
    this.externalStationCount = 0;
    this.proceduralFallbackCount = 0;
    this.libraryStationCount = 0;
    this.knifeRests.clear();

    // 1. Atmosphere, sky background, and depth fog per stage (`163232`, `163240`, `163254`, `163303`)
    if (scene) {
      if (layout.stage === 'balloon') {
        scene.background = new THREE.Color('#58a6ff');
        scene.fog = new THREE.Fog('#93c5fd', 20, 52);
      } else if (layout.stage === 'balloon_storm') {
        scene.background = new THREE.Color('#1e293b');
        scene.fog = new THREE.Fog('#253041', 10, 28);
      } else if (layout.stage === 'descent') {
        scene.background = new THREE.Color('#4c1d0f');
        scene.fog = new THREE.Fog('#6c2712', 9, 27);
      } else {
        scene.background = new THREE.Color('#0a0e17');
        scene.fog = new THREE.Fog('#0f172a', 15, 36);
      }
    }

    // 2. Stage-specific accent lighting (strictly at most 1 additional light, no shadow map resolution increase)
    if (layout.stage === 'balloon') {
      this.stageLight = new THREE.DirectionalLight('#fffbeb', 0.65);
      this.stageLight.name = 'story16_stage_light_balloon';
      this.stageLight.position.set(5, 12, 4);
      this.stageLight.castShadow = false;
    } else if (layout.stage === 'balloon_storm') {
      this.stageLight = new THREE.DirectionalLight('#93c5fd', 0.5);
      this.stageLight.name = 'story16_stage_light_storm';
      this.stageLight.position.set(-4, 11, 3);
      this.stageLight.castShadow = false;
    } else if (layout.stage === 'descent') {
      this.stageLight = new THREE.DirectionalLight('#f97316', 0.65);
      this.stageLight.name = 'story16_stage_light_descent';
      this.stageLight.position.set(6, 4.5, -3);
      this.stageLight.castShadow = false;
    } else {
      this.stageLight = new THREE.DirectionalLight('#ffedd5', 0.6);
      this.stageLight.name = 'story16_stage_light_restaurant';
      this.stageLight.position.set(0, 8, 2);
      this.stageLight.castShadow = false;
    }
    this.stageGroup.add(this.stageLight);

    const floorGroup = new THREE.Group();
    floorGroup.name = `stage_floor_${layout.stage}`;

    if (layout.stage === 'sushi_restaurant_after_crash') {
      // Polished slate restaurant tile floor (`163303.png`)
      const baseFloor = new THREE.Mesh(
        new THREE.BoxGeometry(8.6, 0.16, 7.4),
        new THREE.MeshStandardMaterial({ color: '#334155', roughness: 0.52, metalness: 0.1 })
      );
      baseFloor.position.set(0, -0.08, -0.1);
      baseFloor.receiveShadow = true;
      floorGroup.add(baseFloor);

      // Damaged plank debris strips from crashed balloon (splintered cedar/pine with clear contrast against tile)
      const plankMat = new THREE.MeshStandardMaterial({ color: '#d97706', roughness: 0.68 });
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
        new THREE.MeshStandardMaterial({ color: '#881337', roughness: 0.65 })
      );
      backWall.position.set(0, 0.65, -4.05);
      const neonSign = new THREE.Mesh(
        new THREE.BoxGeometry(3.2, 0.28, 0.12),
        new THREE.MeshStandardMaterial({
          color: '#38bdf8',
          emissive: '#0284c7',
          emissiveIntensity: 1.3,
          roughness: 0.2
        })
      );
      neonSign.position.set(0, 1.15, -3.88);
      floorGroup.add(backWall, neonSign);
    } else {
      // Hot-air balloon wooden gondola deck differentiated per stage
      const deckMat =
        layout.stage === 'balloon_storm'
          ? new THREE.MeshStandardMaterial({ color: '#4a3b32', roughness: 0.42, metalness: 0.08 })
          : layout.stage === 'descent'
          ? new THREE.MeshStandardMaterial({ color: '#543624', roughness: 0.78 })
          : new THREE.MeshStandardMaterial({ color: '#c2925b', roughness: 0.62 });

      const deck = new THREE.Mesh(new THREE.BoxGeometry(7.2, 0.2, 6.8), deckMat);
      deck.position.set(0, -0.1, -0.15);
      deck.receiveShadow = true;
      floorGroup.add(deck);

      // Sandbag bamboo railing posts at 4 corners
      const railMat =
        layout.stage === 'balloon_storm'
          ? new THREE.MeshStandardMaterial({ color: '#3d3028', roughness: 0.55 })
          : layout.stage === 'descent'
          ? new THREE.MeshStandardMaterial({ color: '#442618', roughness: 0.82 })
          : new THREE.MeshStandardMaterial({ color: '#8f6543', roughness: 0.72 });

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
        new THREE.MeshStandardMaterial({
          color: layout.stage === 'balloon' ? '#785235' : '#523826',
          roughness: 0.7
        })
      );
      burnerBase.position.set(0, 0.22, 0);
      burnerBase.castShadow = true;
      const flame = new THREE.Mesh(
        new THREE.ConeGeometry(0.28, 0.65, 10),
        new THREE.MeshStandardMaterial({
          color: '#fb923c',
          emissive: '#ea580c',
          emissiveIntensity: layout.stage === 'descent' ? 1.6 : 1.2
        })
      );
      flame.position.set(0, 0.75, 0);
      this.animatedFlames.push(flame);
      floorGroup.add(burnerBase, flame);

      if (layout.stage === 'balloon_storm' || layout.stage === 'descent') {
        const streaks = new THREE.Group();
        streaks.name = 'storm_rain_streaks';
        const streakMat = new THREE.MeshBasicMaterial({
          color: layout.stage === 'descent' ? '#fed7aa' : '#bae6fd',
          transparent: true,
          opacity: layout.stage === 'descent' ? 0.35 : 0.45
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
              emissive: layout.stage === 'descent' ? '#b91c1c' : '#dc2626',
              emissiveIntensity: layout.stage === 'descent' ? 1.5 : 1.3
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
            color: '#ea580c',
            emissive: '#7c2d12',
            emissiveIntensity: 0.35,
            transparent: true,
            opacity: 0.45,
            roughness: 0.9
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
    if (extRoot) {
      this.externalBackdrop = mountStory16Backdrop(extRoot, this.stageGroup, floorGroup, layout);
    }

    for (const s of layout.stations) {
      const extNode = extRoot?.getObjectByName(s.stationId);
      const libraryStation = this.mountLibraryStation(s, extNode !== undefined);
      if (libraryStation) {
        this.stageGroup.add(libraryStation);
        this.externalStationCount += 1;
        this.libraryStationCount += 1;
      } else if (extNode) {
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

  /**
   * Mounts the station GLB library model of `s.kind` (null when there is no source, no model for
   * this kind, the stage pack owns the station and the library does not override it, or the
   * library throws), so the caller falls through to the pack node / procedural box unchanged.
   */
  private mountLibraryStation(s: Story16StationSpec, hasExternalNode: boolean): THREE.Group | null {
    const source = this.stationGlbSource;
    if (!source) return null;
    if (hasExternalNode && !source.overridesExternalStation(s.kind)) return null;
    let model: Story16StationGlbModel | null = null;
    try {
      model = source.createStationModel(s.kind);
    } catch (error) {
      console.warn(`[Story16] Station GLB for ${s.stationId} failed; using the fallback.`, error);
      model = null;
    }
    if (!model) return null;

    const grp = new THREE.Group();
    grp.name = s.stationId;
    grp.position.set(s.position[0], 0, s.position[2]);

    // The GLB front is +Z: turn it towards the chef's stand point. The item anchor stays unrotated
    // (items keep their authored orientation), so its model-local offset is rotated by the yaw.
    const yaw = story16StationFacingYaw(s.position, s.standPointXZ);
    model.object.name = `${s.stationId}_model`;
    model.object.rotation.y = yaw;
    grp.add(model.object);

    if (s.kind === 'chopping_board' || s.kind === 'sink' || s.kind === 'stove_pot') {
      const color = s.kind === 'sink' ? '#38bdf8' : s.kind === 'stove_pot' ? '#f59e0b' : '#22c55e';
      const bar = new THREE.Mesh(
        new THREE.BoxGeometry(0.55, 0.05, 0.08),
        new THREE.MeshBasicMaterial({ color })
      );
      bar.position.set(0, model.progressBarY, 0);
      bar.visible = false;
      this.progressBars.set(s.stationId, bar);
      grp.add(bar);
    }

    if (s.kind === 'chopping_board' && model.knifeRest) {
      this.knifeRests.set(s.stationId, model.knifeRest);
    }

    const anchor = new THREE.Vector3(...model.itemAnchor).applyAxisAngle(new THREE.Vector3(0, 1, 0), yaw);
    this.mountStationItemSurface(s, grp, true, null, null, { anchor, iconY: model.topIconY });
    return grp;
  }

  private mountExternalStationNode(s: Story16StationSpec, sourceNode: THREE.Object3D): THREE.Group {
    const grp = new THREE.Group();
    grp.name = s.stationId;
    grp.position.set(s.position[0], 0, s.position[2]);

    const cloned = cloneExternalTemplate(sourceNode);
    cloned.name = `${s.stationId}_model`;
    cloned.position.set(0, 0, 0);
    const bakedCrateContents = separateStory16BakedItems(s, cloned);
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

    this.mountStationItemSurface(s, grp, true, bakedCrateContents);
    return grp;
  }

  private buildStationMesh(s: Story16StationSpec): THREE.Group {
    const grp = new THREE.Group();
    grp.name = s.stationId;
    grp.position.set(s.position[0], 0, s.position[2]);

    const colorByKind: Readonly<Record<string, string>> = {
      service_pass: '#f1f5f9',
      plate_return: '#9333ea',
      chopping_board: '#b45309',
      crate: '#78350f',
      stove_pot: '#334155',
      sink: '#0284c7',
      trash: '#1e293b',
      plate_spawn: '#9a3412',
      counter: '#9a3412'
    };

    const body = new THREE.Mesh(
      new THREE.BoxGeometry(0.92, 0.78, 0.92),
      new THREE.MeshStandardMaterial({
        color: colorByKind[s.kind] ?? '#8f6543',
        roughness: 0.65
      })
    );
    body.position.y = 0.39;
    body.castShadow = true;
    body.receiveShadow = true;
    grp.add(body);

    let fallbackBoard: THREE.Mesh | null = null;
    if (s.kind === 'counter' || s.kind === 'plate_spawn') {
      const counterTop = new THREE.Mesh(
        new THREE.BoxGeometry(0.94, 0.03, 0.94),
        new THREE.MeshStandardMaterial({ color: '#f5efe6', roughness: 0.35 })
      );
      counterTop.position.y = 0.795;
      counterTop.receiveShadow = true;
      grp.add(counterTop);
    } else if (s.kind === 'service_pass') {
      const arrow = new THREE.Mesh(
        new THREE.ConeGeometry(0.22, 0.35, 3),
        new THREE.MeshStandardMaterial({ color: '#0f172a', roughness: 0.5 })
      );
      arrow.rotation.x = -Math.PI / 2;
      arrow.position.set(0, 0.83, 0);
      grp.add(arrow);
    } else if (s.kind === 'chopping_board') {
      const board = new THREE.Mesh(
        new THREE.BoxGeometry(0.64, 0.05, 0.56),
        new THREE.MeshStandardMaterial({ color: '#fef3c7', roughness: 0.45 })
      );
      board.position.set(0, 0.825, 0);
      grp.add(board);
      fallbackBoard = board;

      const bar = new THREE.Mesh(
        new THREE.BoxGeometry(0.55, 0.05, 0.08),
        new THREE.MeshBasicMaterial({ color: '#22c55e' })
      );
      bar.position.set(0, 1.15, 0);
      bar.visible = false;
      this.progressBars.set(s.stationId, bar);
      grp.add(bar);
    } else if (s.kind === 'sink') {
      const sinkBasin = new THREE.Mesh(
        new THREE.BoxGeometry(0.72, 0.03, 0.72),
        new THREE.MeshStandardMaterial({ color: '#bae6fd', roughness: 0.25 })
      );
      sinkBasin.position.set(0, 0.795, 0);
      grp.add(sinkBasin);

      const bar = new THREE.Mesh(
        new THREE.BoxGeometry(0.55, 0.05, 0.08),
        new THREE.MeshBasicMaterial({ color: '#38bdf8' })
      );
      bar.position.set(0, 1.15, 0);
      bar.visible = false;
      this.progressBars.set(s.stationId, bar);
      grp.add(bar);
    } else if (s.kind === 'trash') {
      const trashRim = new THREE.Mesh(
        new THREE.BoxGeometry(0.86, 0.04, 0.86),
        new THREE.MeshStandardMaterial({ color: '#64748b', metalness: 0.5, roughness: 0.4 })
      );
      trashRim.position.set(0, 0.8, 0);
      grp.add(trashRim);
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

    this.mountStationItemSurface(s, grp, false, null, fallbackBoard);
    return grp;
  }

  private mountStationItemSurface(
    station: Story16StationSpec,
    group: THREE.Group,
    external: boolean,
    bakedCrateContents: THREE.Object3D | null = null,
    fallbackBoard: THREE.Mesh | null = null,
    librarySurface: LibraryStationSurface | null = null
  ): void {
    let surfaceY = station.position[1] + 0.004;
    let surfaceZ = 0;
    if (librarySurface) {
      // Station GLB library model: the crate icon rests on the measured crate floor and the item
      // anchor follows the model, so none of the per-kind box offsets below apply.
      surfaceY = librarySurface.iconY;
    } else if (station.kind === 'chopping_board') {
      surfaceY += external ? 0.04 : 0.05;
    } else if (station.kind === 'stove_pot') {
      surfaceY += 0.24;
    } else if (external && station.kind === 'sink') {
      surfaceY += 0.02;
      surfaceZ = 0.036;
    } else if (external && station.kind === 'plate_return') {
      surfaceY += 0.046;
    } else if (bakedCrateContents) {
      surfaceY += 0.05;
    }

    if (station.kind === 'crate' && station.crateIngredient) {
      const w12Key = W12_SALAD_KEY_FOR_KIND[station.crateIngredient];
      const w12Icon = w12Key ? this.w12SaladPropsAsset?.cloneProp(w12Key, 0.27) ?? null : null;
      let icon: THREE.Object3D;
      if (w12Icon) {
        if (bakedCrateContents) bakedCrateContents.visible = false;
        restOnSurface(w12Icon, surfaceY);
        group.add(w12Icon);
        icon = w12Icon;
      } else {
        icon =
          bakedCrateContents ??
          buildIngredientPropMesh(station.crateIngredient, this.resolveProp, this.w12SaladPropsAsset);
        if (!bakedCrateContents) {
          icon.scale.setScalar(0.85);
          restOnSurface(icon, surfaceY);
          group.add(icon);
        }
      }
      this.crateTopIcons.set(station.stationId, icon);
      this.crateTopSlots.set(station.stationId, {
        station,
        group,
        surfaceY,
        bakedMesh: bakedCrateContents,
        activeIcon: icon
      });
    }

    // A library chopping board is a complete board model (knife included): no extra board cue on top.
    if (station.kind === 'chopping_board' && !librarySurface) {
      const cueMount = new THREE.Group();
      cueMount.name = `board_cue_${station.stationId}`;
      cueMount.position.set(0, surfaceY + 0.002, surfaceZ);
      group.add(cueMount);
      const slot: BoardCueSlot = {
        station,
        group,
        external,
        fallbackBoard,
        cueMount
      };
      this.boardCueSlots.set(station.stationId, slot);
      this.applyW12BoardCue(slot);
    }

    const anchor = new THREE.Group();
    anchor.name = `anchor_${station.stationId}`;
    if (librarySurface) anchor.position.copy(librarySurface.anchor);
    else anchor.position.set(0, surfaceY, surfaceZ);
    this.stationItemAnchors.set(station.stationId, anchor);
    group.add(anchor);
  }

  public syncDynamicState(
    snapshot: Story16StateSnapshot,
    nearestStation: Story16StationSpec | null,
    dtSec: number,
    isChopping = false
  ): void {
    const scene = this.stageGroup.parent;
    if (this.activeStage !== snapshot.stage && scene instanceof THREE.Scene) {
      // An engine tick can publish a new stage before the host's next layout pass.
      this.rebuildEnvironmentForStage(getStageLayout(snapshot.stage), scene);
    }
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

    this.externalBackdrop?.syncCooking(snapshot.stations);

    const stationStates = new Map(snapshot.stations.map((station) => [station.stationId, station] as const));

    // The chef's own knife shows while chopping: hide the knife lying on that board meanwhile, and
    // also whenever the board holds an item (the knife would clip through the ingredient).
    for (const [stationId, rest] of this.knifeRests) {
      const occupied = (stationStates.get(stationId)?.itemOnSurface ?? null) !== null;
      rest.visible = !((isChopping && nearestStation?.stationId === stationId) || occupied);
    }

    // Visible station contents come from this snapshot, including cleared surfaces.
    for (const [stationId, anchor] of this.stationItemAnchors) {
      const state = stationStates.get(stationId);
      const item = state?.itemOnSurface ?? null;
      const cook = state?.cookingState ?? null;
      const icon = this.crateTopIcons.get(stationId);
      if (icon) icon.visible = item === null;
      const boardCue = this.boardCueSlots.get(stationId);
      if (boardCue) boardCue.cueMount.visible = item === null;

      const sig = JSON.stringify({ item, cook: cook?.ready ?? null });
      if (this.stationStateSignatures.get(stationId) !== sig) {
        this.stationStateSignatures.set(stationId, sig);
        this.clearGroup(anchor);
        if (item) {
          const mesh = this.createHeldMesh(item);
          if (mesh) anchor.add(mesh);
        } else if (cook) {
          anchor.add(buildPotContents(cook.ready));
        }
      }

      const bar = this.progressBars.get(stationId);
      if (bar) {
        if (item?.kind === 'raw' && item.chopCount > 0) {
          bar.visible = true;
          bar.scale.x = Math.max(0.15, item.chopCount / 3);
        } else if (item?.kind === 'dirty_plate' && item.washCount > 0) {
          bar.visible = true;
          bar.scale.x = Math.max(0.15, item.washCount / 2);
        } else if (cook) {
          bar.visible = true;
          bar.scale.x = Math.max(
            0.15,
            cook.elapsedSec / cook.durationSec
          );
          (bar.material as THREE.MeshBasicMaterial).color.set(
            cook.ready ? '#22c55e' : '#f59e0b'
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
    const usedSockets = new Set<THREE.Object3D>();
    for (const entry of entries) {
      if (!entry.socket || !entry.item || keep.has(entry.actorId) ||
          entry.socket === this.heldVisualRoot.parent || usedSockets.has(entry.socket)) continue;
      keep.add(entry.actorId);
      usedSockets.add(entry.socket);
      let slot = this.otherHeldVisuals.get(entry.actorId);
      if (!slot) {
        const root = new THREE.Group();
        root.name = `Story16ChefHeldVisual_${entry.actorId}`;
        slot = { root, sig: '' };
        this.otherHeldVisuals.set(entry.actorId, slot);
      }
      if (slot.root.parent !== entry.socket) entry.socket.add(slot.root);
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
    const mesh = held.kind === 'dirty_plate' ? buildDirtyPlateMesh(this.resolveProp)
      : held.kind === 'plate' ? buildPlateWithToppingsMesh(held.ingredients, this.resolveProp, this.w12SaladPropsAsset)
      : buildIngredientPropMesh(held.ingredient, this.resolveProp, this.w12SaladPropsAsset);
    restOnSurface(mesh, 0);
    return mesh;
  }

  private async loadW12SaladPropsAsync(url: string): Promise<void> {
    try {
      const asset = await loadStory16SaladPropsAsset(url);
      if (this.disposed) {
        asset.dispose();
        return;
      }
      this.w12SaladPropsAsset = asset;
      this.upgradeMountedVisualsWithW12();
    } catch {
      // Non-fatal fallback in headless Node/vitest or offline mode: keep props.glb/procedural meshes.
    }
  }

  private upgradeMountedVisualsWithW12(): void {
    const asset = this.w12SaladPropsAsset;
    if (!asset || this.disposed) return;

    if (!this.knifeUsingW12 && this.knifeVisualRoot.children.length > 0) {
      const w12Knife = asset.cloneProp('knife', 0.28);
      if (w12Knife) {
        this.clearGroup(this.knifeVisualRoot);
        this.knifeVisualRoot.add(w12Knife);
        this.knifeUsingW12 = true;
      }
    }

    for (const [stationId, slot] of this.crateTopSlots) {
      const ingredient = slot.station.crateIngredient;
      if (!ingredient) continue;
      const w12Key = W12_SALAD_KEY_FOR_KIND[ingredient];
      if (!w12Key) continue;
      const w12Icon = asset.cloneProp(w12Key, 0.27);
      if (!w12Icon) continue;

      const wasVisible = slot.activeIcon.visible;
      if (slot.bakedMesh) {
        slot.bakedMesh.visible = false;
      } else if (slot.activeIcon.parent === slot.group) {
        slot.activeIcon.removeFromParent();
        this.disposeOwnedObjects([slot.activeIcon]);
      }
      restOnSurface(w12Icon, slot.surfaceY);
      w12Icon.visible = wasVisible;
      slot.group.add(w12Icon);
      slot.activeIcon = w12Icon;
      this.crateTopIcons.set(stationId, w12Icon);
    }

    for (const slot of this.boardCueSlots.values()) {
      this.applyW12BoardCue(slot);
    }

    this.stationStateSignatures.clear();
    this.lastHeldSignature = '';
    for (const slot of this.otherHeldVisuals.values()) slot.sig = '';
  }

  private applyW12BoardCue(slot: BoardCueSlot): void {
    const asset = this.w12SaladPropsAsset;
    if (!asset || slot.cueMount.children.length > 0) return;
    const w12Board = asset.cloneProp('chopping_board_surface', slot.external ? 0.36 : 0.44);
    if (!w12Board) return;
    if (!slot.external && slot.fallbackBoard) {
      slot.fallbackBoard.visible = false;
      slot.cueMount.position.y = slot.station.position[1] + 0.004;
    }
    slot.cueMount.add(w12Board);
  }

  private clearGroup(group: THREE.Group): void {
    const children = [...group.children];
    group.clear();
    this.disposeOwnedObjects(children);
  }

  private disposeOwnedObjects(roots: readonly THREE.Object3D[]): void {
    const geometries = new Set<THREE.BufferGeometry>();
    const materials = new Set<THREE.Material>();
    for (const root of roots) root.traverse((node) => {
      // AssetStore still owns shared props.glb resources.
      if (node.userData[SHARED_ASSET_RESOURCES_FLAG] === true || !(node instanceof THREE.Mesh)) return;
      geometries.add(node.geometry);
      for (const material of Array.isArray(node.material) ? node.material : [node.material]) {
        materials.add(material);
      }
    });
    for (const geometry of geometries) geometry.dispose();
    for (const material of materials) material.dispose();
  }

  private disposeStageChildren(): void {
    this.externalBackdrop?.release();
    this.externalBackdrop = null;
    if (this.stageLight) {
      this.stageLight.removeFromParent();
      this.stageLight.dispose();
      this.stageLight = null;
    }
    this.clearGroup(this.stageGroup);
    this.stageGroup.removeFromParent();
  }

  public dispose(): void {
    this.disposed = true;
    if (this.currentScene) {
      this.currentScene.fog = null;
      this.currentScene = null;
    }
    this.syncOtherChefHeldVisuals([]);
    this.clearGroup(this.heldVisualRoot);
    this.heldVisualRoot.removeFromParent();
    this.clearGroup(this.knifeVisualRoot);
    this.knifeVisualRoot.removeFromParent();
    this.disposeStageChildren();
    this.crateTopSlots.clear();
    this.boardCueSlots.clear();
    this.w12SaladPropsAsset?.dispose();
    this.w12SaladPropsAsset = null;
    this.disposeOwnedObjects([...this.externalPropTemplates.values()]);
    this.externalPropTemplates.clear();
    this.externalStageRoots.clear();
    this.stationGlbSource = null;
    this.knifeRests.clear();
  }
}
