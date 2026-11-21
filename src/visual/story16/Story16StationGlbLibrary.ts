/**
 * Station GLB library: the real station models that replace the BoxGeometry / Cylinder station
 * stand-ins of `Story16StageSceneBuilder.buildStationMesh` (and the baked-lettuce crate of the
 * kitchen34 `equipment.glb`).
 *
 * Sources (all unskinned, flat-colour, glTF +Y-up metres, front on +Z, origin at floor level on the
 * footprint centre, one `anchor_station_*` root per file / bundle):
 * - `v1`         `public/assets/astra/oc2-*.glb` - the Fubuki "game import asset v1" station files:
 *                `anchor_station_counter` (+ baked `PlateRest`), `anchor_station_crate` (empty
 *                shell, no baked lettuce), `anchor_station_chopping_board` (+ `KnifeRest`).
 * - `equipment`  `public/assets/sets/w12-salad-equipment-v0.1/equipment.glb` - sink, hob (+ vessel
 *                `pot`), serving, return.
 * - `appliances` `.../appliances.glb` - trash bin.
 *
 * Every root of `equipment` / `appliances` carries a showcase-layout translation that is discarded
 * here (position reset to 0), so a clone always has its base on y = 0 at the station origin.
 *
 * Headless-safe: without a browser runtime (Vitest / Node) `load()` fetches nothing and returns an
 * empty library; scenes can be injected with `registerScene()`. `load()` never throws.
 */
import * as THREE from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import type { Story16StationKind } from './story-1-6-types';

export type Story16StationGlbBundleId = 'v1' | 'equipment' | 'appliances';

export const STORY16_STATION_GLB_BUNDLE_URLS: Readonly<
  Record<Story16StationGlbBundleId, readonly string[]>
> = {
  v1: [
    '/assets/astra/oc2-story11-counter-plate-v01.glb',
    '/assets/astra/oc2-story11-seafood-crate-shell-v01.glb',
    '/assets/astra/oc2-chopping-board-knife-v01.glb'
  ],
  equipment: ['/assets/sets/w12-salad-equipment-v0.1/equipment.glb'],
  appliances: ['/assets/sets/w12-salad-equipment-v0.1/appliances.glb']
};

/** Result of `createStationModel`; every `object` is an independent deep clone safe to dispose. */
export interface Story16StationGlbModel {
  /** Wrapper group: origin at floor level on the footprint centre, front +Z, yaw 0, scale 1. */
  readonly object: THREE.Object3D;
  readonly rootName: string;
  /** Item surface in the model's local frame (before the builder applies the station yaw). */
  readonly itemAnchor: readonly [number, number, number];
  readonly progressBarY: number;
  /** Resting y for the ingredient icon shown on a crate. */
  readonly topIconY: number;
  /** Decorative knife lying on a chopping board (hidden while a chef chops), or null. */
  readonly knifeRest: THREE.Object3D | null;
  /** Highest point of the model (base at y = 0). */
  readonly topY: number;
}

/** What `Story16StageSceneBuilder` needs; the library implements it, tests inject fakes. */
export interface Story16StationGlbSource {
  createStationModel(kind: Story16StationKind): Story16StationGlbModel | null;
  /**
   * True when the GLB of this kind must win over a same-named Astra E stage-pack station node
   * (the pack crates carry baked lettuce, the pack counters no plate surface, ...). Other kinds
   * only replace the procedural box fallback.
   */
  overridesExternalStation(kind: Story16StationKind): boolean;
}

interface StationGlbSpec {
  readonly bundle: Story16StationGlbBundleId;
  readonly root: string;
  /** Wins over a stage-pack station node of the same id. */
  readonly overridesPack: boolean;
  /** Children removed from every clone (dynamic entities draw them instead). */
  readonly detach?: readonly string[];
  readonly knifeRest?: string;
  readonly vessel?: { readonly bundle: Story16StationGlbBundleId; readonly root: string; readonly baseY: number };
  readonly itemAnchor: readonly [number, number, number];
  readonly progressBarY: number;
  readonly topIconY: number;
}

/** Plates are dynamic entities (plate_spawn / counter items), so the baked one is always removed. */
const COUNTER_DETACH = ['PlateRest'] as const;

/**
 * Per-kind replacement table. Numbers come from the measured GLB geometry: counter / crate slab top
 * 0.80, board top 0.84, sink basin 0.82 (workPoint z +0.036, faucet reaches 1.122), hob grate 0.864
 * with the `pot` on top (rim 1.112), serving tray 0.869, return tray 0.8735. `hazard_fire` has no
 * GLB and keeps its procedural flame.
 */
const STATION_SPECS: Readonly<Partial<Record<Story16StationKind, StationGlbSpec>>> = {
  counter: {
    bundle: 'v1',
    root: 'anchor_station_counter',
    overridesPack: true,
    detach: COUNTER_DETACH,
    // v1 counter slab top is 0.800: items rest 5 mm above it.
    itemAnchor: [0, 0.805, 0],
    progressBarY: 1.15,
    topIconY: 0.86
  },
  plate_spawn: {
    bundle: 'v1',
    root: 'anchor_station_counter',
    overridesPack: true,
    detach: COUNTER_DETACH,
    itemAnchor: [0, 0.805, 0],
    progressBarY: 1.15,
    topIconY: 0.86
  },
  crate: {
    bundle: 'v1',
    root: 'anchor_station_crate',
    overridesPack: true,
    // Same height as the ingredient icon (topIconY): lettuce / items sit on the crate floor (0.85).
    itemAnchor: [0, 0.86, 0],
    progressBarY: 1.15,
    // Crate floor top is 0.85 (rim 0.962): the ingredient icon sits on the floor, heaped over the rim.
    topIconY: 0.86
  },
  chopping_board: {
    bundle: 'v1',
    root: 'anchor_station_chopping_board',
    overridesPack: true,
    knifeRest: 'KnifeRest',
    itemAnchor: [0, 0.84, 0],
    progressBarY: 1.15,
    topIconY: 0.86
  },
  sink: {
    bundle: 'equipment',
    root: 'anchor_station_sink',
    overridesPack: false,
    itemAnchor: [0, 0.82, 0.036],
    // The faucet reaches 1.122, so the bar sits above it.
    progressBarY: 1.25,
    topIconY: 0.86
  },
  stove_pot: {
    bundle: 'equipment',
    root: 'anchor_station_hob',
    overridesPack: false,
    vessel: { bundle: 'equipment', root: 'pot', baseY: 0.864 },
    // Cooked rice shows just inside the pot rim (rim 1.112).
    itemAnchor: [0, 1.09, 0],
    progressBarY: 1.28,
    topIconY: 0.86
  },
  service_pass: {
    bundle: 'equipment',
    root: 'anchor_station_serving',
    overridesPack: false,
    itemAnchor: [0, 0.87, 0],
    progressBarY: 1.15,
    topIconY: 0.86
  },
  plate_return: {
    bundle: 'equipment',
    root: 'anchor_station_return',
    overridesPack: false,
    itemAnchor: [0, 0.875, 0],
    progressBarY: 1.15,
    topIconY: 0.86
  },
  trash: {
    bundle: 'appliances',
    root: 'anchor_station_trash_bin',
    overridesPack: false,
    // The bin holds no items; the anchor rests on its steel lid (top 0.705).
    itemAnchor: [0, 0.71, 0],
    progressBarY: 1.15,
    topIconY: 0.86
  }
};

/** Non-station roots a station model may mount (vessels), registered besides `anchor_station_*`. */
const VESSEL_ROOT_NAMES: ReadonlySet<string> = new Set(['pot']);

/** v1 roots that the kitchen34 `Kitchen34AssetLibrary` swaps in, with the baked props to strip. */
const V1_KITCHEN34_DETACH: Readonly<Record<string, readonly string[]>> = {
  anchor_station_counter: COUNTER_DETACH,
  anchor_station_crate: [],
  anchor_station_chopping_board: []
};

const MATERIAL_TEXTURE_KEYS = [
  'map',
  'normalMap',
  'roughnessMap',
  'metalnessMap',
  'emissiveMap',
  'aoMap',
  'alphaMap',
  'bumpMap'
] as const;

export type Story16StationGlbLoadState = 'idle' | 'skipped' | 'loaded' | 'failed' | 'disposed';

export interface Story16StationGlbStatus {
  readonly state: Story16StationGlbLoadState;
  readonly loadedBundles: readonly Story16StationGlbBundleId[];
  readonly rootNames: readonly string[];
  readonly errors: readonly string[];
}

function canLoadInThisRuntime(): boolean {
  return typeof window !== 'undefined' && typeof document !== 'undefined' && typeof fetch === 'function';
}

function templateKey(bundle: Story16StationGlbBundleId, root: string): string {
  return `${bundle}:${root}`;
}

/**
 * Rotation about +Y that turns a +Z-fronted station model towards the chef's stand point, snapped
 * to the nearest quarter turn: `service_pass` / `plate_return` 0, `trash` / `sink` 180,
 * `stove_pot` / `crate` +-90, ...
 */
export function story16StationFacingYaw(
  position: readonly [number, number, number] | readonly number[],
  standPointXZ: readonly [number, number] | readonly number[]
): number {
  const dx = standPointXZ[0] - position[0];
  const dz = standPointXZ[1] - position[2];
  if (Math.hypot(dx, dz) < 0.05) return 0;
  if (Math.abs(dx) > Math.abs(dz)) return dx > 0 ? Math.PI / 2 : -Math.PI / 2;
  return dz > 0 ? 0 : Math.PI;
}

function disposeSubtree(root: THREE.Object3D): void {
  const geometries = new Set<THREE.BufferGeometry>();
  const materials = new Set<THREE.Material>();
  const textures = new Set<THREE.Texture>();
  root.traverse((node) => {
    const mesh = node as THREE.Mesh;
    if (!mesh.isMesh) return;
    if (mesh.geometry) geometries.add(mesh.geometry);
    for (const material of Array.isArray(mesh.material) ? mesh.material : [mesh.material]) {
      if (!material) continue;
      materials.add(material);
      const record = material as unknown as Record<string, unknown>;
      for (const key of MATERIAL_TEXTURE_KEYS) {
        const texture = record[key];
        if (texture instanceof THREE.Texture) textures.add(texture);
      }
    }
  });
  for (const texture of textures) texture.dispose();
  for (const material of materials) material.dispose();
  for (const geometry of geometries) geometry.dispose();
}

function prepareClone(clone: THREE.Object3D, deep: boolean): void {
  clone.traverse((node) => {
    const mesh = node as THREE.Mesh;
    if (!mesh.isMesh) return;
    if (deep) {
      if (mesh.geometry) mesh.geometry = mesh.geometry.clone();
      if (Array.isArray(mesh.material)) {
        mesh.material = mesh.material.map((material) => material.clone());
      } else if (mesh.material) {
        mesh.material = mesh.material.clone();
      }
    }
    mesh.castShadow = true;
    mesh.receiveShadow = true;
  });
}

export class Story16StationGlbLibrary implements Story16StationGlbSource {
  private state: Story16StationGlbLoadState = 'idle';
  private readonly errors: string[] = [];
  private readonly loadedBundles = new Set<Story16StationGlbBundleId>();
  /** `bundle:rootName` -> authored root node (never added to a scene). */
  private readonly roots = new Map<string, THREE.Object3D>();
  private readonly scenes: THREE.Object3D[] = [];
  private disposed = false;

  /**
   * Loads the given bundles (default: the three small v1 station files). Never rejects: failures
   * are collected in `getStatus().errors`. `loadScene` is an injection point for tests.
   */
  static async load(
    options: {
      readonly bundles?: readonly Story16StationGlbBundleId[];
      readonly loadScene?: (url: string) => Promise<THREE.Object3D>;
    } = {}
  ): Promise<Story16StationGlbLibrary> {
    const library = new Story16StationGlbLibrary();
    await library.loadBundles(options.bundles ?? ['v1'], options.loadScene);
    return library;
  }

  /** Loads further bundles into this library; resolves true when at least one new root registered. */
  public async loadBundles(
    bundles: readonly Story16StationGlbBundleId[],
    loadScene?: (url: string) => Promise<THREE.Object3D>
  ): Promise<boolean> {
    if (this.disposed) return false;
    let loader: ((url: string) => Promise<THREE.Object3D>) | null = loadScene ?? null;
    if (!loader) {
      if (!canLoadInThisRuntime()) {
        if (this.state === 'idle') this.state = 'skipped';
        return false;
      }
      const gltfLoader = new GLTFLoader();
      loader = async (url) => (await gltfLoader.loadAsync(url)).scene;
    }
    const pending = bundles
      .filter((bundle) => !this.loadedBundles.has(bundle))
      .flatMap((bundle) => STORY16_STATION_GLB_BUNDLE_URLS[bundle].map((url) => ({ bundle, url })));
    const results = await Promise.allSettled(pending.map(({ url }) => loader!(url)));
    let registered = 0;
    results.forEach((result, index) => {
      const { bundle, url } = pending[index];
      if (result.status === 'fulfilled') {
        registered += this.registerScene(bundle, result.value);
      } else {
        const reason = result.reason;
        this.errors.push(`${url}: ${reason instanceof Error ? reason.message : String(reason)}`);
      }
    });
    if (!this.disposed) {
      for (const bundle of new Set(pending.map((p) => p.bundle))) {
        // A bundle counts as loaded once any of its roots registered.
        if ([...this.roots.keys()].some((key) => key.startsWith(`${bundle}:`))) this.loadedBundles.add(bundle);
      }
      this.state = this.roots.size > 0 ? 'loaded' : 'failed';
    }
    return registered > 0;
  }

  /**
   * Registers the `anchor_station_*` (and vessel) roots of a loaded GLB scene. The library takes
   * ownership of `scene` and releases it in `dispose()`. Returns how many roots were registered.
   */
  public registerScene(bundle: Story16StationGlbBundleId, scene: THREE.Object3D): number {
    if (this.disposed) {
      disposeSubtree(scene);
      return 0;
    }
    this.scenes.push(scene);
    let count = 0;
    for (const child of [...scene.children]) {
      if (!child.name.startsWith('anchor_station_') && !VESSEL_ROOT_NAMES.has(child.name)) continue;
      const strip: THREE.Object3D[] = [];
      child.traverse((node) => {
        const typed = node as THREE.Object3D & { isCamera?: boolean; isLight?: boolean };
        if (node !== child && (typed.isCamera || typed.isLight)) strip.push(node);
      });
      for (const node of strip) node.removeFromParent();
      this.roots.set(templateKey(bundle, child.name), child);
      count += 1;
    }
    if (count > 0) {
      this.loadedBundles.add(bundle);
      this.state = 'loaded';
    }
    return count;
  }

  public hasRoot(bundle: Story16StationGlbBundleId, root: string): boolean {
    return this.roots.has(templateKey(bundle, root));
  }

  public hasStation(kind: Story16StationKind): boolean {
    const spec = STATION_SPECS[kind];
    if (!spec || !this.hasRoot(spec.bundle, spec.root)) return false;
    return !spec.vessel || this.hasRoot(spec.vessel.bundle, spec.vessel.root);
  }

  public overridesExternalStation(kind: Story16StationKind): boolean {
    return STATION_SPECS[kind]?.overridesPack === true;
  }

  /**
   * Clone of one authored root with its showcase offset removed (position 0) and `detach` children
   * stripped. `deep` also clones geometry and materials (needed when the clone is disposed).
   */
  private cloneRoot(
    bundle: Story16StationGlbBundleId,
    root: string,
    deep: boolean,
    detach: readonly string[] = []
  ): THREE.Object3D | null {
    const node = this.roots.get(templateKey(bundle, root));
    if (!node) return null;
    const clone = node.clone(true);
    clone.position.set(0, 0, 0);
    for (const name of detach) clone.getObjectByName(name)?.removeFromParent();
    prepareClone(clone, deep);
    return clone;
  }

  /**
   * Shallow (geometry / material shared with the library) clone of a v1 root for the kitchen34
   * `Kitchen34AssetLibrary`, or null when that root is not a loaded v1 root. The baked plate of the
   * counter is stripped: kitchen34 plates are dynamic entities.
   */
  public createV1StationRoot(rootName: string): THREE.Object3D | null {
    if (this.disposed) return null;
    const detach = V1_KITCHEN34_DETACH[rootName];
    if (!detach) return null;
    return this.cloneRoot('v1', rootName, false, detach);
  }

  public createStationModel(kind: Story16StationKind): Story16StationGlbModel | null {
    if (this.disposed) return null;
    const spec = STATION_SPECS[kind];
    if (!spec) return null;
    const body = this.cloneRoot(spec.bundle, spec.root, true, spec.detach);
    if (!body) return null;
    const object = new THREE.Group();
    object.name = `story16_station_glb_${kind}`;
    object.add(body);
    if (spec.vessel) {
      const vessel = this.cloneRoot(spec.vessel.bundle, spec.vessel.root, true);
      if (!vessel) {
        disposeSubtree(object);
        return null;
      }
      vessel.position.set(0, spec.vessel.baseY, 0);
      object.add(vessel);
    }
    object.updateMatrixWorld(true);
    const box = new THREE.Box3().setFromObject(object);
    return {
      object,
      rootName: spec.root,
      itemAnchor: spec.itemAnchor,
      progressBarY: spec.progressBarY,
      topIconY: spec.topIconY,
      knifeRest: spec.knifeRest ? (body.getObjectByName(spec.knifeRest) ?? null) : null,
      topY: box.isEmpty() ? spec.itemAnchor[1] : box.max.y
    };
  }

  public getStatus(): Story16StationGlbStatus {
    return {
      state: this.state,
      loadedBundles: [...this.loadedBundles],
      rootNames: [...this.roots.keys()],
      errors: [...this.errors]
    };
  }

  /** Releases the loaded originals once. Deep clones from `createStationModel` stay valid. */
  public dispose(): void {
    if (this.disposed) return;
    this.disposed = true;
    this.state = 'disposed';
    for (const scene of this.scenes) disposeSubtree(scene);
    this.scenes.length = 0;
    this.roots.clear();
    this.loadedBundles.clear();
  }
}
