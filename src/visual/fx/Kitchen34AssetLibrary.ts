import { Object3D, Group } from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import manifest from '../../../build/submissions/kitchen34/1/manifest.json';
import { disposeStory16Objects } from './Story16StageFx';
import type { KitchenFullCatalogSandbox } from '../kitchen/KitchenFullCatalogSandbox';
import { Story16StationGlbLibrary } from '../story16/Story16StationGlbLibrary';

export type IngredientLook = keyof (typeof manifest.ingredients)['fish'];
type GearId = keyof typeof manifest.equipment;
type Alias = keyof typeof manifest.aliases;

/** `userData` tag on a station root cloned from a v1 station GLB instead of `equipment.glb`. */
export const KITCHEN34_STATION_OVERRIDE_TAG = 'k34StationOverride';

/** Creates socket-local presentation geometry. Placement and logical ownership remain with the host. */
export class Kitchen34AssetLibrary {
  private disposed = false;
  /** v1 counter / crate / chopping-board roots that replace the `equipment.glb` ones (optional). */
  private stationOverrides: Story16StationGlbLibrary | null = null;
  constructor(private readonly equipment: Group, private readonly ingredients: Group) {}

  /**
   * `options.stationOverrides === false` skips the v1 station GLBs (`public/assets/astra/oc2-*.glb`);
   * otherwise they load beside the base GLBs. A missing / failed override never fails the load: the
   * library then serves the `equipment.glb` roots exactly as before.
   */
  static async load(urls = {
    equipment: new URL('../../../build/submissions/kitchen34/1/equipment.glb', import.meta.url).href,
    ingredients: new URL('../../../build/submissions/kitchen34/1/ingredients.glb', import.meta.url).href
  }, options: { readonly stationOverrides?: boolean } = {}) {
    const loader = new GLTFLoader();
    const overridesPromise = options.stationOverrides === false
      ? Promise.resolve(null)
      : Story16StationGlbLibrary.load({ bundles: ['v1'] }).catch(() => null);
    const results = await Promise.allSettled([loader.loadAsync(urls.equipment),loader.loadAsync(urls.ingredients)]);
    const overrides = await overridesPromise;
    const scenes = results.flatMap(result => result.status === 'fulfilled' ? [result.value.scene] : []);
    const error = results.find(r => r.status === 'rejected');
    if (error?.status === 'rejected') {
      disposeStory16Objects(scenes);
      overrides?.dispose();
      throw error.reason;
    }
    const library = new Kitchen34AssetLibrary(scenes[0], scenes[1]);
    if (overrides) library.registerStationOverrides(overrides);
    return library;
  }

  /** The library takes ownership of `overrides` and disposes it with itself. */
  registerStationOverrides(overrides: Story16StationGlbLibrary): void {
    if (this.disposed) {
      overrides.dispose();
      return;
    }
    this.stationOverrides?.dispose();
    this.stationOverrides = overrides;
  }

  /** Station roots currently served from the v1 GLBs rather than `equipment.glb` (QA / tests). */
  getStationOverrideRoots(): string[] {
    return ['anchor_station_counter', 'anchor_station_crate', 'anchor_station_chopping_board']
      .filter(root => this.stationOverrides?.hasRoot('v1', root));
  }

  equipmentInfo(id: GearId | Alias) {
    const canonical = id in manifest.aliases ? manifest.aliases[id as Alias] as GearId : id as GearId;
    return manifest.equipment[canonical];
  }

  createEquipment(id: GearId | Alias): Object3D {
    const root = this.equipmentInfo(id).root;
    const override = this.createStationOverride(root);
    const instance = override ?? this.clone(this.equipment, root);
    instance.position.set(0, 0, 0);
    return instance;
  }
  mountSandbox(sandbox: Pick<KitchenFullCatalogSandbox, 'mountExternalExpansionGlb'>) {
    if (this.disposed) throw new Error('Kitchen asset library has been disposed');
    return sandbox.mountExternalExpansionGlb(this.equipment);
  }
  createIngredient(id: keyof typeof manifest.ingredients, look: IngredientLook): Object3D {
    return this.clone(this.ingredients, manifest.ingredients[id][look]);
  }

  private createStationOverride(root: string): Object3D | null {
    if (this.disposed) throw new Error('Kitchen asset library has been disposed');
    const instance = this.stationOverrides?.createV1StationRoot(root) ?? null;
    if (instance) instance.userData[KITCHEN34_STATION_OVERRIDE_TAG] = root;
    return instance;
  }

  private clone(scene: Group, id: string): Object3D {
    if (this.disposed) throw new Error('Kitchen asset library has been disposed');
    const root = scene.children.find(n => n.name === id);
    if (!root) throw new Error('Missing kitchen GLB root ' + id);
    return root.clone(true);
  }

  /** The library owns the shared meshes. Remove all displayed clones before calling dispose. */
  dispose(): void {
    if (this.disposed) return;
    disposeStory16Objects([this.equipment, this.ingredients]);
    this.stationOverrides?.dispose();
    this.stationOverrides = null;
    this.disposed = true;
  }
}

