import { Group, Matrix4, Object3D, Quaternion, Vector3 } from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import bundledManifest from '../../../build/submissions/kitchen-dlc-vessels/1/manifest.json';
import { disposeStory16Objects } from './Story16StageFx';

export type DlcVesselId = 'cup' | 'grill_rack';
export type DlcVesselSocket = 'carry_socket' | 'hand_r_socket';
export type DlcVesselVec3 = readonly [number, number, number];
export type DlcVesselQuat = readonly [number, number, number, number];

export interface DlcVesselAnchor {
  readonly position: DlcVesselVec3;
  readonly quaternion: DlcVesselQuat;
}

export interface DlcVesselDimensions {
  readonly width: number;
  readonly height: number;
  readonly depth: number;
}

export interface DlcVesselSpec {
  readonly root: DlcVesselId;
  readonly kind: 'vessel';
  readonly propId: DlcVesselId;
  readonly category: 'vessel';
  readonly vesselType: string;
  readonly isMug: boolean;
  readonly measurementBasis: 'compatible_authored';
  readonly dimensions: DlcVesselDimensions;
  readonly counterHeightCompatibility: number;
  readonly defaultSocket: DlcVesselSocket;
  readonly restAnchor: DlcVesselAnchor;
  readonly gripAnchor: DlcVesselAnchor;
  readonly gripAnchors: Readonly<Partial<Record<DlcVesselSocket, DlcVesselAnchor>>>;
  readonly points: Readonly<Record<string, DlcVesselVec3>>;
}

export interface DlcVesselManifest {
  readonly release: string;
  readonly specVersion: '1.0.0';
  readonly glb: string;
  readonly measurementBasis: 'COMPATIBLE_AUTHORED_VALUES';
  readonly measurementNote: string;
  readonly coordinates: string;
  readonly counterReferenceHeight: number;
  readonly vessels: Readonly<Record<DlcVesselId, DlcVesselSpec>>;
  readonly equipment: Readonly<Record<DlcVesselId, DlcVesselSpec>>;
}

/**
 * Runtime observation snapshot of loaded DLC vessel roots (`cup`, `grill_rack`) against `manifest.vessels`.
 */
export interface KitchenDlcVesselAvailability {
  disposed: boolean;
  expectedVesselCount: number;
  matchedVesselCount: number;
  missingVesselIds: string[];
  missingRootNames: string[];
}

export type DlcVesselAvailability = KitchenDlcVesselAvailability;

const manifest = bundledManifest as unknown as DlcVesselManifest;
const defaultUrl = new URL(
  '../../../build/submissions/kitchen-dlc-vessels/1/vessels.glb',
  import.meta.url
).href;

function align(instance: Object3D, target: Object3D, anchor: DlcVesselAnchor): void {
  const inverseAnchor = new Matrix4()
    .compose(
      new Vector3(...anchor.position),
      new Quaternion(...anchor.quaternion),
      new Vector3(1, 1, 1)
    )
    .invert();
  target.add(instance);
  inverseAnchor.decompose(instance.position, instance.quaternion, instance.scale);
  instance.updateMatrix();
}

/**
 * Standalone DLC vessel GLB library (`cup`, `grill_rack`).
 * Spawned instances own their transforms and share library-owned geometry and materials until `dispose()`.
 */
export class KitchenDlcVesselLibrary {
  readonly manifest = manifest;
  private readonly roots: Map<string, Object3D>;
  private scene: Group | null;

  private constructor(scene: Group) {
    this.scene = scene;
    this.roots = new Map(scene.children.map((root) => [root.name, root]));
  }

  static async load(glbUrl = defaultUrl): Promise<KitchenDlcVesselLibrary> {
    const gltf = await new GLTFLoader().loadAsync(glbUrl);
    return new KitchenDlcVesselLibrary(gltf.scene);
  }

  private resolveRoot(rootName: string): Object3D | null {
    if (!this.scene) return null;
    return this.roots.get(rootName) ?? this.scene.getObjectByName(rootName) ?? null;
  }

  hasVessel(id: string): boolean {
    if (!this.scene) return false;
    if (!Object.prototype.hasOwnProperty.call(this.manifest.vessels, id)) return false;
    const spec = this.manifest.vessels[id as DlcVesselId];
    return Boolean(spec && this.resolveRoot(spec.root));
  }

  getAvailability(): KitchenDlcVesselAvailability {
    const disposed = this.scene === null;
    const entries = Object.entries(this.manifest.vessels) as [DlcVesselId, DlcVesselSpec][];
    let matchedVesselCount = 0;
    const missingVesselIds: string[] = [];
    const missingRootNames: string[] = [];

    for (const [vesselId, spec] of entries) {
      const rootName = spec.root;
      const found = !disposed && this.resolveRoot(rootName) !== null;
      if (found) {
        matchedVesselCount += 1;
      } else {
        missingVesselIds.push(vesselId);
        if (!missingRootNames.includes(rootName)) {
          missingRootNames.push(rootName);
        }
      }
    }

    return {
      disposed,
      expectedVesselCount: entries.length,
      matchedVesselCount,
      missingVesselIds,
      missingRootNames
    };
  }

  createVessel(id: DlcVesselId): Object3D {
    if (!this.scene) {
      throw new Error('Kitchen DLC vessel library is disposed');
    }
    if (!Object.prototype.hasOwnProperty.call(this.manifest.vessels, id)) {
      throw new Error('Unknown DLC vessel id: ' + String(id));
    }
    const spec = this.manifest.vessels[id];
    const source = this.resolveRoot(spec.root);
    if (!source) {
      throw new Error('Missing DLC vessel root for ' + id + ': ' + spec.root);
    }
    const instance = source.clone(true);
    instance.position.set(0, 0, 0);
    return instance;
  }

  grip(
    id: DlcVesselId,
    instance: Object3D,
    socket: Object3D,
    socketName?: DlcVesselSocket
  ): void {
    const spec = this.manifest.vessels[id];
    if (!spec) {
      throw new Error('Unknown DLC vessel id: ' + String(id));
    }
    const selected = socketName ?? spec.defaultSocket;
    const anchor =
      spec.gripAnchors?.[selected] ??
      (selected === spec.defaultSocket ? spec.gripAnchor : undefined);
    if (!anchor) {
      throw new Error(id + ' has no grip anchor for ' + selected);
    }
    align(instance, socket, anchor);
  }

  rest(id: DlcVesselId, instance: Object3D, surface: Object3D): void {
    const spec = this.manifest.vessels[id];
    if (!spec) {
      throw new Error('Unknown DLC vessel id: ' + String(id));
    }
    align(instance, surface, spec.restAnchor);
  }

  point(id: DlcVesselId, instance: Object3D, name: string): Object3D {
    const anchor = instance.getObjectByName(id + '_' + name);
    if (!anchor) {
      throw new Error(id + ' has no attachment point ' + name);
    }
    return anchor;
  }

  /** Release shared geometry and materials after removing all spawned instances. */
  dispose(): void {
    if (!this.scene) return;
    disposeStory16Objects([this.scene]);
    this.roots.clear();
    this.scene = null;
  }
}
