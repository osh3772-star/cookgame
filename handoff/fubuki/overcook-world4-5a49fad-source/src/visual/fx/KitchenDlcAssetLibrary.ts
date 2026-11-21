import { Group, Matrix4, Object3D, Quaternion, Vector3 } from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import type {
  ApplianceManifest, DlcAssetId, DlcPropId, KitchenAnchor, KitchenSocket
} from '../../../contracts/kitchen-contract';
import bundledManifest from '../../../build/submissions/kitchen-dlc/1/manifest.json';
import { disposeStory16Objects } from './Story16StageFx';

const manifest = bundledManifest as unknown as ApplianceManifest;
const defaultUrl = new URL('../../../build/submissions/kitchen-dlc/1/appliances.glb', import.meta.url).href;

function align(instance: Object3D, target: Object3D, anchor: KitchenAnchor) {
  const inverseAnchor = new Matrix4().compose(
    new Vector3(...anchor.position), new Quaternion(...anchor.quaternion), new Vector3(1, 1, 1)
  ).invert();
  target.add(instance);
  inverseAnchor.decompose(instance.position, instance.quaternion, instance.scale);
  instance.updateMatrix();
}

/**
 * Runtime observation snapshot of loaded DLC equipment roots against `manifest.equipment`.
 * Counts are calculated per equipment ID entry in `manifest.equipment`.
 */
export interface KitchenDlcAssetAvailability {
  disposed: boolean;
  expectedEquipmentCount: number;
  matchedEquipmentCount: number;
  missingEquipmentIds: string[];
  missingRootNames: string[];
}

export type DlcAssetAvailability = KitchenDlcAssetAvailability;

/** W owns the spawned objects. Meshes and materials are shared until library disposal. */
export class KitchenDlcAssetLibrary {
  readonly manifest = manifest;
  private constructor(private scene: Group | null) {}

  static async load(glbUrl = defaultUrl): Promise<KitchenDlcAssetLibrary> {
    const gltf = await new GLTFLoader().loadAsync(glbUrl);
    return new KitchenDlcAssetLibrary(gltf.scene);
  }

  /**
   * Returns runtime observation counts comparing `this.manifest.equipment` roots against the loaded scene.
   * Calculated per equipment ID without allocating or disposing geometry/materials.
   */
  getAvailability(): KitchenDlcAssetAvailability {
    const disposed = this.scene === null;
    const entries = Object.entries(this.manifest.equipment) as [
      DlcAssetId,
      ApplianceManifest['equipment'][DlcAssetId]
    ][];
    let matchedEquipmentCount = 0;
    const missingEquipmentIds: string[] = [];
    const missingRootNames: string[] = [];

    for (const [equipmentId, spec] of entries) {
      const rootName = spec.root;
      const found = !disposed && this.scene !== null && Boolean(this.scene.getObjectByName(rootName));
      if (found) {
        matchedEquipmentCount += 1;
      } else {
        missingEquipmentIds.push(equipmentId);
        if (!missingRootNames.includes(rootName)) {
          missingRootNames.push(rootName);
        }
      }
    }

    return {
      disposed,
      expectedEquipmentCount: entries.length,
      matchedEquipmentCount,
      missingEquipmentIds,
      missingRootNames
    };
  }

  createEquipment(id: DlcAssetId): Object3D {
    if (!this.scene) throw new Error('Kitchen DLC library is disposed');
    const source = this.scene.getObjectByName(manifest.equipment[id].root);
    if (!source) throw new Error('Missing appliance root for ' + id);
    const instance = source.clone(true);
    instance.position.set(0, 0, 0);
    return instance;
  }

  /** Reparent the same instance on pickup. The extinguisher has separate hand and carry grips. */
  grip(id: DlcPropId, instance: Object3D, socket: Object3D, socketName?: KitchenSocket): void {
    const prop = manifest.equipment[id];
    const selected = socketName ?? prop.defaultSocket;
    const anchor = prop.gripAnchors?.[selected] ?? (selected === prop.defaultSocket ? prop.gripAnchor : undefined);
    if (!anchor) throw new Error(id + ' has no grip for ' + selected);
    align(instance, socket, anchor);
  }

  rest(id: DlcPropId, instance: Object3D, surface: Object3D): void {
    align(instance, surface, manifest.equipment[id].restAnchor);
  }

  /** Named Blender frames, e.g. workPoint, nozzle, pitcher_dock, mustard or soda_cherry. */
  point(id: DlcAssetId, instance: Object3D, name: string): Object3D {
    const anchor = instance.getObjectByName(id + '_' + name);
    if (!anchor) throw new Error(id + ' has no attachment point ' + name);
    return anchor;
  }

  dispose(): void {
    if (!this.scene) return;
    disposeStory16Objects([this.scene]);
    this.scene = null;
  }
}
