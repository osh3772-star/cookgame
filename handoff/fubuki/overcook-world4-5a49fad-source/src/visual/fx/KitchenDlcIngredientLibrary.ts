import type { Group, Object3D } from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import type { IngredientLook, IngredientManifest } from '../../../contracts/kitchen-contract';
import bundledManifest from '../../../build/submissions/kitchen-dlc/1/ingredients-manifest.json';
import { disposeStory16Objects } from './Story16StageFx';

const manifest = bundledManifest satisfies IngredientManifest;
export type DlcIngredientId = keyof typeof manifest;
const defaultUrl = new URL('../../../build/submissions/kitchen-dlc/1/dlc-ingredients.glb', import.meta.url).href;

const INGREDIENT_LOOK_STATES: readonly IngredientLook[] = [
  'whole',
  'prepared',
  'cooking',
  'warning',
  'ruined'
];

/**
 * Runtime observation snapshot of loaded DLC ingredient roots against the manifest.
 * If the manifest references the same root name across multiple entries, `expectedRootCount`,
 * `matchedRootCount`, and `missingRootNames` are defined over unique root names.
 */
export interface KitchenDlcIngredientAvailability {
  disposed: boolean;
  expectedIngredientCount: number;
  expectedRootCount: number;
  matchedRootCount: number;
  completeIngredientCount: number;
  missingRootNames: string[];
}

export type DlcIngredientAvailability = KitchenDlcIngredientAvailability;

/** Instances own their transforms and share library-owned geometry and materials. */
export class KitchenDlcIngredientLibrary {
  readonly manifest = manifest;
  private readonly roots: Map<string, Object3D>;
  private scene: Group | null;

  private constructor(scene: Group) {
    this.scene = scene;
    this.roots = new Map(scene.children.map(root => [root.name, root]));
  }

  static async load(glbUrl = defaultUrl): Promise<KitchenDlcIngredientLibrary> {
    const { scene } = await new GLTFLoader().loadAsync(glbUrl);
    return new KitchenDlcIngredientLibrary(scene);
  }

  hasIngredient(id: string, state: IngredientLook): boolean {
    if (!this.scene) return false;
    if (!Object.prototype.hasOwnProperty.call(this.manifest, id)) return false;
    const stateMap = (this.manifest as IngredientManifest)[id];
    if (!stateMap || !Object.prototype.hasOwnProperty.call(stateMap, state)) return false;
    const rootName = stateMap[state];
    return typeof rootName === 'string' && this.roots.has(rootName);
  }

  /**
   * Returns runtime observation counts comparing `this.manifest` against loaded scene roots.
   * When the manifest references the same root name multiple times, `expectedRootCount` is the
   * unique root count. Does not allocate or dispose geometry/materials.
   */
  getAvailability(): KitchenDlcIngredientAvailability {
    const disposed = this.scene === null;
    const entries = Object.entries(this.manifest as IngredientManifest);
    const uniqueExpectedRoots = new Set<string>();
    let completeIngredientCount = 0;

    for (const [, stateMap] of entries) {
      let ingredientComplete = !disposed && INGREDIENT_LOOK_STATES.length > 0;
      for (const state of INGREDIENT_LOOK_STATES) {
        const rootName = stateMap?.[state];
        if (typeof rootName === 'string' && rootName.length > 0) {
          uniqueExpectedRoots.add(rootName);
          if (disposed || !this.roots.has(rootName)) {
            ingredientComplete = false;
          }
        } else {
          ingredientComplete = false;
        }
      }
      if (ingredientComplete) {
        completeIngredientCount += 1;
      }
    }

    let matchedRootCount = 0;
    const missingRootNames: string[] = [];
    for (const rootName of uniqueExpectedRoots) {
      if (!disposed && this.roots.has(rootName)) {
        matchedRootCount += 1;
      } else {
        missingRootNames.push(rootName);
      }
    }

    return {
      disposed,
      expectedIngredientCount: entries.length,
      expectedRootCount: uniqueExpectedRoots.size,
      matchedRootCount,
      completeIngredientCount,
      missingRootNames
    };
  }

  createIngredient(id: DlcIngredientId, state: IngredientLook): Object3D {
    if (!this.scene) throw new Error('Kitchen DLC ingredient library is disposed');
    const name = this.manifest[id][state];
    const source = this.roots.get(name);
    if (!source) throw new Error('Missing DLC ingredient root: ' + name);
    return source.clone(true);
  }

  /** Release after removing all instances that use these resources. */
  dispose(): void {
    if (!this.scene) return;
    disposeStory16Objects([this.scene]);
    this.roots.clear();
    this.scene = null;
  }
}
