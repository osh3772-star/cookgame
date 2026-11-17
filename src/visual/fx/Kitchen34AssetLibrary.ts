import { Object3D, Group } from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import manifest from '../../../build/submissions/kitchen34/1/manifest.json';
import { disposeStory16Objects } from './Story16StageFx';
import type { KitchenFullCatalogSandbox } from '../kitchen/KitchenFullCatalogSandbox';

export type IngredientLook = keyof (typeof manifest.ingredients)['fish'];
type GearId = keyof typeof manifest.equipment;
type Alias = keyof typeof manifest.aliases;

/** Creates socket-local presentation geometry. Placement and logical ownership remain with the host. */
export class Kitchen34AssetLibrary {
  private disposed = false;
  constructor(private readonly equipment: Group, private readonly ingredients: Group) {}

  static async load(urls = {
    equipment: new URL('../../../build/submissions/kitchen34/1/equipment.glb', import.meta.url).href,
    ingredients: new URL('../../../build/submissions/kitchen34/1/ingredients.glb', import.meta.url).href
  }) {
    const loader = new GLTFLoader();
    const results = await Promise.allSettled([loader.loadAsync(urls.equipment),loader.loadAsync(urls.ingredients)]);
    const scenes = results.flatMap(result => result.status === 'fulfilled' ? [result.value.scene] : []);
    const error = results.find(r => r.status === 'rejected');
    if (error?.status === 'rejected') {
      disposeStory16Objects(scenes);
      throw error.reason;
    }
    return new Kitchen34AssetLibrary(scenes[0], scenes[1]);
  }

  equipmentInfo(id: GearId | Alias) {
    const canonical = id in manifest.aliases ? manifest.aliases[id as Alias] as GearId : id as GearId;
    return manifest.equipment[canonical];
  }

  createEquipment(id: GearId | Alias): Object3D {
    const instance = this.clone(this.equipment, this.equipmentInfo(id).root);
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
    this.disposed = true;
  }
}

