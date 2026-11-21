import * as THREE from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import * as SkeletonUtils from 'three/examples/jsm/utils/SkeletonUtils.js';
import type { ChefColorVariant } from '../contracts-bridge';
import type { ClonedChefInstance } from './chef-instancing';

/**
 * FK-rig chef models (`oc2-chef-7-fk-rigs-v01-PC`) mounted next to the asset-set chef template.
 *
 * The seven rig GLBs ship skin + the three contract sockets (`hand_r_socket`, `carry_socket`,
 * `hat_pivot`) but NO animation clips, so they cannot pass `AssetStore.validateChefGltf` and are
 * deliberately NOT loaded through an asset set. Their skeletons reuse the shared skeleton's bone
 * names (`pelvis`, `spine`, `chest`, `head`, `upper_arm_*`, `forearm_*`, `thigh_*`, `shin_*`, ...),
 * which is what the asset set's clips bind to by name, so a rig instance is driven by the active
 * set's `chefAnimations` + `clipEvents` through the ordinary `ChefVisual` path. The `.blend` QA
 * poses (`QA_Walk_InPlace`, `QA_Carry_Pose`) are verification-only and are never loaded here.
 *
 * Selection follows the codebase's existing URL idiom (`?set=`, `?activeSet=`): pass
 * `?chef=<rigId>` on the story-1-6 or demo page. No selection = the asset-set template chef,
 * exactly as before.
 */
export const CHEF_RIG_IDS = [
  'glasses',
  'squirrel',
  'green_human',
  'yellow_alien',
  'yellow_panda',
  'brown_cat',
  'green_grandma',
  'monkey',
  'walrus',
  'unicorn'
] as const;

export type ChefRigId = (typeof CHEF_RIG_IDS)[number];

export interface ChefRigCatalogEntry {
  readonly id: ChefRigId;
  readonly fileName: string;
  readonly label: string;
}

export const CHEF_RIG_BASE_URL = '/assets/chefs-fk-v0.1';

export const CHEF_RIG_CATALOG: readonly ChefRigCatalogEntry[] = [
  { id: 'glasses', fileName: '01_glasses.glb', label: 'Glasses chef' },
  { id: 'squirrel', fileName: '02_squirrel.glb', label: 'Squirrel chef' },
  { id: 'green_human', fileName: '03_green_human.glb', label: 'Green human chef' },
  { id: 'yellow_alien', fileName: '04_yellow_alien.glb', label: 'Yellow alien chef' },
  { id: 'yellow_panda', fileName: '05_yellow_panda.glb', label: 'Yellow panda chef' },
  { id: 'brown_cat', fileName: '06_brown_cat.glb', label: 'Brown cat chef' },
  { id: 'green_grandma', fileName: '07_green_grandma.glb', label: 'Green grandma chef' },
  { id: 'monkey', fileName: '08_monkey.glb', label: 'Monkey chef' },
  { id: 'walrus', fileName: '09_walrus.glb', label: 'Walrus chef' },
  { id: 'unicorn', fileName: '10_unicorn.glb', label: 'Unicorn chef' }
];

/** Roster appearance id (`ChefVisual` / frontend) -> FK-rig id (`oc2-chef-7-fk-rigs-v01` + 3 new). */
export const CHEF_RIG_ID_BY_APPEARANCE: Readonly<Record<string, ChefRigId>> = {
  glasses: 'glasses',
  squirrel: 'squirrel',
  human_green: 'green_human',
  alien: 'yellow_alien',
  panda: 'yellow_panda',
  cat: 'brown_cat',
  grandma: 'green_grandma',
  monkey: 'monkey',
  walrus: 'walrus',
  unicorn: 'unicorn'
};

const APPEARANCE_ID_BY_CHEF_RIG: Readonly<Record<ChefRigId, string>> = {
  glasses: 'glasses',
  squirrel: 'squirrel',
  green_human: 'human_green',
  yellow_alien: 'alien',
  yellow_panda: 'panda',
  brown_cat: 'cat',
  green_grandma: 'grandma',
  monkey: 'monkey',
  walrus: 'walrus',
  unicorn: 'unicorn'
};

export function chefRigIdForAppearance(appearanceId: string | null | undefined): ChefRigId | null {
  if (!appearanceId) return null;
  const key = appearanceId.trim().toLowerCase();
  return CHEF_RIG_ID_BY_APPEARANCE[key] ?? parseChefRigId(key);
}

export function appearanceIdForChefRig(rigId: ChefRigId): string {
  return APPEARANCE_ID_BY_CHEF_RIG[rigId];
}

export function parseChefRigId(raw: string | null | undefined): ChefRigId | null {
  if (!raw) return null;
  const normalized = raw.trim().toLowerCase();
  return (CHEF_RIG_IDS as readonly string[]).includes(normalized)
    ? (normalized as ChefRigId)
    : null;
}

export function chefRigCatalogEntry(rigId: ChefRigId): ChefRigCatalogEntry {
  const entry = CHEF_RIG_CATALOG.find((c) => c.id === rigId);
  if (!entry) {
    throw new Error(`ChefRigLibrary: unknown chef rig '${rigId}'`);
  }
  return entry;
}

/** Contract sockets every mounted chef must expose (same list as `AssetStore`). */
export const CHEF_RIG_REQUIRED_SOCKETS = ['hand_r_socket', 'carry_socket', 'hat_pivot'] as const;

/**
 * Bones the shared asset-set clips animate by name (`idle`, `walk`, `carry_idle`, `carry_walk`,
 * `pickup`, `putdown`, `chop`, `throw`). A rig missing any of these cannot be driven by the
 * existing motions, so preload rejects it instead of mounting a silently broken chef.
 */
export const CHEF_RIG_REQUIRED_CLIP_BONES: readonly string[] = [
  'pelvis',
  'spine',
  'chest',
  'head',
  'upper_arm_L',
  'forearm_L',
  'upper_arm_R',
  'forearm_R',
  'thigh_L',
  'shin_L',
  'thigh_R',
  'shin_R'
];

/** Pilot chef reference height in scene units (`chef-scale` fixture / CandidateChefInspector). */
export const PILOT_REFERENCE_HEIGHT_U = 1.3604846557229757;

/** Helper-node names excluded from rest-height measurement (same rule as CandidateChefInspector). */
function isHelperNode(name: string): boolean {
  const lower = name.toLowerCase();
  return (
    lower.includes('forward_arrow') ||
    lower.includes('unit_marker') ||
    lower.includes('gripprobe') ||
    lower.includes('contactshadow')
  );
}

/** Rest-pose world height from per-vertex positions (bind pose), helper nodes excluded. */
function measureRestHeight(scene: THREE.Object3D): number {
  scene.updateMatrixWorld(true);
  const bounds = new THREE.Box3();
  const v = new THREE.Vector3();
  scene.traverse((obj) => {
    if (!(obj as THREE.Mesh).isMesh || isHelperNode(obj.name)) return;
    const mesh = obj as THREE.Mesh;
    const posAttr = mesh.geometry.getAttribute('position');
    if (!posAttr) return;
    for (let i = 0; i < posAttr.count; i++) {
      mesh.getVertexPosition(i, v).applyMatrix4(mesh.matrixWorld);
      bounds.expandByPoint(v);
    }
  });
  return bounds.isEmpty() ? 0 : bounds.max.y - bounds.min.y;
}

export class ChefRigLibrary {
  private readonly loader = new GLTFLoader();
  private readonly templates = new Map<ChefRigId, THREE.Group>();
  private readonly pendingPreloads = new Map<ChefRigId, Promise<void>>();
  private readonly restHeights = new Map<ChefRigId, number>();
  private readonly uniformScales = new Map<ChefRigId, number>();
  private disposed = false;

  public async preload(rigId: ChefRigId, baseUrl: string = CHEF_RIG_BASE_URL): Promise<void> {
    if (this.disposed) {
      throw new Error(`ChefRigLibrary: disposed before preload('${rigId}')`);
    }
    if (this.templates.has(rigId)) return;
    const inflight = this.pendingPreloads.get(rigId);
    if (inflight) return inflight;

    const load = (async () => {
      const entry = chefRigCatalogEntry(rigId);
      const url = `${baseUrl}/${entry.fileName}`;
      const res = await fetch(url);
      if (!res.ok) {
        throw new Error(`ChefRigLibrary: fetch failed (${res.status} ${res.statusText}): ${url}`);
      }
      const buf = await res.arrayBuffer();
      await this.registerFromBuffer(rigId, buf);
    })().finally(() => {
      if (this.pendingPreloads.get(rigId) === load) {
        this.pendingPreloads.delete(rigId);
      }
    });
    this.pendingPreloads.set(rigId, load);
    return load;
  }

  /** Parses and registers an FK-rig GLB buffer directly (shared by `preload()` and headless tests). */
  public async registerFromBuffer(rigId: ChefRigId, buf: ArrayBuffer): Promise<void> {
    if (this.disposed) {
      throw new Error(`ChefRigLibrary: disposed before registerFromBuffer('${rigId}')`);
    }
    if (this.templates.has(rigId)) return;
    const gltf = await this.loader.parseAsync(buf.slice(0), '');
    const scene = gltf.scene;
    if (this.disposed) {
      this.disposeSceneResources(scene);
      throw new Error(`ChefRigLibrary: disposed while parsing '${rigId}'`);
    }
    this.validateRig(rigId, scene);
    const height = measureRestHeight(scene);
    if (!(height > 1e-4)) {
      this.disposeSceneResources(scene);
      throw new Error(`ChefRigLibrary: rig '${rigId}' has no measurable geometry`);
    }
    // The rigs keep their authored size (~2.0u by the same measure); the playable stages,
    // stations and socket offsets are tuned for the ~1.36u pilot chef, so the clone is
    // uniformly scaled to the pilot reference height instead of mounting it oversized.
    this.restHeights.set(rigId, height);
    this.uniformScales.set(rigId, PILOT_REFERENCE_HEIGHT_U / height);
    this.templates.set(rigId, scene);
  }

  public dispose(): void {
    if (this.disposed) return;
    this.disposed = true;
    for (const template of this.templates.values()) {
      this.disposeSceneResources(template);
    }
    this.templates.clear();
    this.pendingPreloads.clear();
    this.restHeights.clear();
    this.uniformScales.clear();
  }

  private disposeSceneResources(root: THREE.Object3D): void {
    const geometries = new Set<THREE.BufferGeometry>();
    const materials = new Set<THREE.Material>();
    const textures = new Set<THREE.Texture>();
    root.traverse((node) => {
      const mesh = node as THREE.Mesh;
      if (!mesh.isMesh) return;
      if (mesh.geometry) geometries.add(mesh.geometry);
      for (const mat of Array.isArray(mesh.material) ? mesh.material : [mesh.material]) {
        if (!mat) continue;
        materials.add(mat);
        const rec = mat as unknown as Record<string, unknown>;
        for (const key of ['map', 'normalMap', 'roughnessMap', 'metalnessMap', 'emissiveMap', 'aoMap']) {
          const tex = rec[key];
          if (tex instanceof THREE.Texture) textures.add(tex);
        }
      }
    });
    for (const tex of textures) tex.dispose();
    for (const mat of materials) mat.dispose();
    for (const geo of geometries) geo.dispose();
  }

  public isPreloaded(rigId: ChefRigId): boolean {
    return this.templates.has(rigId);
  }

  /** Rest-pose world height (scene units) measured at preload; `undefined` before preload. */
  public getRestHeight(rigId: ChefRigId): number | undefined {
    return this.restHeights.get(rigId);
  }

  /** Uniform scale applied to the rig clone so its rest height matches the pilot chef. */
  public getUniformScaleTo136U(rigId: ChefRigId): number | undefined {
    return this.uniformScales.get(rigId);
  }

  /**
   * Clones a preloaded rig into a `ClonedChefInstance`, mirroring `instantiateChefFromTemplate`
   * (SkeletonUtils clone, unit scales, shadow flags, contact shadow disc). Differences: the rig
   * materials are the authored per-character colours (there is no `mat_chef_cloth_tint` slot),
   * so `setColorVariant` only records the variant, and the contact shadow is per-instance
   * (disposed with the instance) because the AssetStore's shared disc stays private to it.
   */
  public instantiate(
    rigId: ChefRigId,
    actorId: string,
    variant: ChefColorVariant
  ): ClonedChefInstance {
    const template = this.templates.get(rigId);
    if (!template) {
      throw new Error(`ChefRigLibrary: rig '${rigId}' is not preloaded (call preload() first)`);
    }

    const actorRoot = new THREE.Group();
    actorRoot.name = `ActorRoot_${actorId}`;
    actorRoot.scale.set(1, 1, 1);

    const clonedRig = SkeletonUtils.clone(template);
    clonedRig.name = `ChefRig_${actorId}`;
    clonedRig.position.set(0, 0, 0);
    clonedRig.quaternion.identity();
    clonedRig.scale.set(1, 1, 1);

    clonedRig.traverse((node) => {
      node.scale.set(1, 1, 1);
      if ((node as THREE.Mesh).isMesh) {
        const mesh = node as THREE.Mesh;
        mesh.castShadow = true;
        mesh.receiveShadow = true;
      }
    });
    // Uniformly scale the whole rig to the pilot reference height (see preload()).
    clonedRig.scale.setScalar(this.uniformScales.get(rigId) ?? 1);

    const shadowGeom = new THREE.CircleGeometry(0.33, 20);
    const shadowMat = new THREE.MeshBasicMaterial({
      color: '#3B332B',
      transparent: true,
      opacity: 0.34,
      depthWrite: false
    });
    const contactShadowDisc = new THREE.Mesh(shadowGeom, shadowMat);
    contactShadowDisc.name = `ContactShadow_${actorId}`;
    contactShadowDisc.rotation.x = -Math.PI / 2;
    contactShadowDisc.position.set(0, 0.008, 0);
    contactShadowDisc.renderOrder = 1;

    actorRoot.add(contactShadowDisc);
    actorRoot.add(clonedRig);

    let currentVariant = variant;
    let disposed = false;

    return {
      actorId,
      get variant() {
        return currentVariant;
      },
      actorRoot,
      rigRoot: clonedRig,
      contactShadowDisc,
      privateMaterials: [],
      setColorVariant(nextVariant: ChefColorVariant) {
        // Rig models ship fixed authored colours and no cloth-tint material slot;
        // the variant is recorded for API parity but does not recolour the model.
        currentVariant = nextVariant;
      },
      disposeInstanceOnly() {
        if (disposed) return;
        disposed = true;
        if (actorRoot.parent) {
          actorRoot.parent.remove(actorRoot);
        }
        shadowGeom.dispose();
        shadowMat.dispose();
      }
    };
  }

  private validateRig(rigId: ChefRigId, scene: THREE.Object3D): void {
    for (const sockName of CHEF_RIG_REQUIRED_SOCKETS) {
      const sock = scene.getObjectByName(sockName);
      if (!sock) {
        throw new Error(`ChefRigLibrary: rig '${rigId}' is missing required socket '${sockName}'`);
      }
      let cur: THREE.Object3D | null = sock;
      while (cur) {
        if (
          Math.abs(cur.scale.x - 1) > 1e-4 ||
          Math.abs(cur.scale.y - 1) > 1e-4 ||
          Math.abs(cur.scale.z - 1) > 1e-4
        ) {
          throw new Error(
            `ChefRigLibrary: rig '${rigId}' has non-unit scale [${cur.scale
              .toArray()
              .join(',')}] on socket ancestor '${cur.name}'`
          );
        }
        cur = cur.parent;
      }
    }
    for (const boneName of CHEF_RIG_REQUIRED_CLIP_BONES) {
      if (!scene.getObjectByName(boneName)) {
        throw new Error(
          `ChefRigLibrary: rig '${rigId}' is missing bone '${boneName}' required by the shared chef clips`
        );
      }
    }
  }
}
