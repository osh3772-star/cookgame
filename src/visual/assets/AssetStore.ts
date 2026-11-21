import * as THREE from 'three';
import { GLTFLoader, type GLTF } from 'three/examples/jsm/loaders/GLTFLoader.js';
import type {
  AssetSetManifest,
  ChefColorVariant,
  ClipEventTable,
  ClipName,
  PropAnchorSpec
} from '../contracts-bridge';
import {
  instantiateChefFromTemplate,
  type ClonedChefInstance
} from './chef-instancing';

export type BinaryFetcher = (urlPath: string) => Promise<ArrayBuffer>;

const REQUIRED_CLIPS: readonly ClipName[] = [
  'idle',
  'walk',
  'carry_idle',
  'carry_walk',
  'pickup',
  'putdown',
  'chop',
  'throw'
];

const REQUIRED_SOCKETS = ['hand_r_socket', 'carry_socket', 'hat_pivot'] as const;

export interface LoadedAssetBundle {
  readonly manifest: AssetSetManifest;
  readonly clipEvents: ClipEventTable;
  readonly environmentLayout: Record<string, unknown>;
  readonly propSpecs: ReadonlyMap<string, PropAnchorSpec>;
  readonly chefAnimations: readonly THREE.AnimationClip[];
  readonly kitchenTemplate: THREE.Group;
  readonly propsTemplate: THREE.Group;
}

export interface RoundtripFixtureInspection {
  readonly url: string;
  readonly sha256: string;
  readonly clipNames: readonly string[];
  readonly hasWalkClip: boolean;
  readonly hasHandRSocket: boolean;
  readonly hasOneUnitMarker: boolean;
  readonly hasForwardArrow: boolean;
  readonly scene: THREE.Group;
  readonly animations: readonly THREE.AnimationClip[];
}

async function computeSha256Hex(buffer: ArrayBuffer): Promise<string> {
  const hashBuf = await globalThis.crypto.subtle.digest('SHA-256', buffer);
  const bytes = new Uint8Array(hashBuf);
  let hex = '';
  for (let i = 0; i < bytes.length; i++) {
    hex += bytes[i].toString(16).padStart(2, '0');
  }
  return hex;
}

function decodeUtf8Json<T>(buffer: ArrayBuffer): T {
  const text = new TextDecoder('utf-8').decode(buffer);
  return JSON.parse(text) as T;
}

/**
 * Loads an immutable asset set, verifies SHA-256 hashes of every GLB & manifest (Appendix E5),
 * validates required clips/sockets/unit-scales, instantiates chefs/props, and manages shared GPU
 * resource disposal idempotently (Cards T05, T11, T24-W, V01, V12).
 */
export class AssetStore {
  private readonly loader = new GLTFLoader();
  private readonly fetcher: BinaryFetcher;

  private loadedBundle: LoadedAssetBundle | null = null;
  private chefTemplateScene: THREE.Group | null = null;
  private readonly activeChefInstances = new Map<string, ClonedChefInstance>();
  private readonly sharedGeometries = new Set<THREE.BufferGeometry>();
  private readonly sharedMaterials = new Set<THREE.Material>();
  private readonly sharedTextures = new Set<THREE.Texture>();

  private sharedContactShadowGeom: THREE.CircleGeometry | null = null;
  private sharedContactShadowMat: THREE.MeshBasicMaterial | null = null;
  private isDisposed = false;

  constructor(customFetcher?: BinaryFetcher) {
    this.fetcher =
      customFetcher ??
      (async (urlPath: string) => {
        const res = await fetch(urlPath);
        if (!res.ok) {
          throw new Error(`Asset fetch failed (${res.status} ${res.statusText}): ${urlPath}`);
        }
        return await res.arrayBuffer();
      });
  }

  public async loadActiveSet(activePointerUrl = '/assets/active-set.json'): Promise<LoadedAssetBundle> {
    const pointerBuf = await this.fetcher(activePointerUrl);
    const pointer = decodeUtf8Json<{ manifestUrl: string }>(pointerBuf);
    if (!pointer.manifestUrl) {
      throw new Error(`Invalid active-set.json at '${activePointerUrl}': missing manifestUrl`);
    }
    return await this.loadSet(pointer.manifestUrl);
  }

  /**
   * Dedicated T04/T05/G1 minimal roundtrip GLB loader.
   * Accepts a standalone 1-clip (`walk`) roundtrip fixture GLB without requiring all 8 final clips,
   * verifies optional SHA-256 and unit [1,1,1] scale along socket ancestors, and returns inspection metadata.
   */
  public async inspectRoundtripFixtureGlb(
    glbUrl: string,
    expectedSha256?: string
  ): Promise<RoundtripFixtureInspection> {
    const buf = await this.fetcher(glbUrl);
    const sha256 = await computeSha256Hex(buf);
    if (expectedSha256 && sha256.toLowerCase() !== expectedSha256.toLowerCase()) {
      throw new Error(
        `Roundtrip GLB hash mismatch for '${glbUrl}': expected ${expectedSha256.slice(0, 12)}..., got ${sha256.slice(0, 12)}...`
      );
    }

    const gltf = await this.parseGlb(buf);
    const clipNames = gltf.animations.map((a) => a.name);
    const hasWalkClip = clipNames.some((n) => n === 'walk' || n.toLowerCase() === 'walk_inplace');
    if (!hasWalkClip) {
      throw new Error(
        `Invalid T04 roundtrip GLB '${glbUrl}': expected 'walk' clip, found [${clipNames.join(', ')}]`
      );
    }

    const handSock = gltf.scene.getObjectByName('hand_r_socket');
    if (handSock) {
      let cur: THREE.Object3D | null = handSock;
      while (cur) {
        if (
          Math.abs(cur.scale.x - 1) > 1e-4 ||
          Math.abs(cur.scale.y - 1) > 1e-4 ||
          Math.abs(cur.scale.z - 1) > 1e-4
        ) {
          throw new Error(
            `Invalid T04 roundtrip GLB '${glbUrl}': non-unit scale [${cur.scale.toArray().join(',')}] on '${cur.name}'`
          );
        }
        cur = cur.parent;
      }
    }

    this.trackSharedResources(gltf.scene);

    let hasOneUnitMarker = false;
    let hasForwardArrow = false;
    gltf.scene.traverse((n) => {
      const lower = n.name.toLowerCase();
      if (lower.includes('marker') || lower.includes('1u') || lower.includes('1m')) {
        hasOneUnitMarker = true;
      }
      if (lower.includes('forward') || lower.includes('arrow')) {
        hasForwardArrow = true;
      }
    });

    return {
      url: glbUrl,
      sha256,
      clipNames,
      hasWalkClip,
      hasHandRSocket: Boolean(handSock),
      hasOneUnitMarker,
      hasForwardArrow,
      scene: gltf.scene,
      animations: gltf.animations
    };
  }

  public async loadSet(manifestUrl: string): Promise<LoadedAssetBundle> {
    if (this.loadedBundle) {
      this.dispose();
    }
    this.isDisposed = false;

    const manifestBuf = await this.fetcher(manifestUrl);
    const manifest = decodeUtf8Json<AssetSetManifest>(manifestBuf);

    const fileBuffers = new Map<string, ArrayBuffer>();
    for (const entry of manifest.files) {
      const buf = await this.fetcher(entry.path);
      const actualHash = await computeSha256Hex(buf);
      if (actualHash !== entry.sha256) {
        throw new Error(
          `Asset hash mismatch for '${entry.path}' (role=${entry.role}): expected ${entry.sha256.slice(0, 12)}..., got ${actualHash.slice(0, 12)}...`
        );
      }
      fileBuffers.set(entry.role, buf);
    }

    const chefBuf = fileBuffers.get('chef_glb');
    const kitchenBuf = fileBuffers.get('kitchen_glb');
    const propsBuf = fileBuffers.get('props_glb');
    const clipEventsBuf = fileBuffers.get('clip_events');
    const envBuf = fileBuffers.get('environment_manifest');
    const propManifestBuf = fileBuffers.get('prop_manifest');

    if (!chefBuf || !kitchenBuf || !propsBuf || !clipEventsBuf || !envBuf || !propManifestBuf) {
      throw new Error(`AssetSet '${manifest.assetSetId}' is incomplete: missing required role file.`);
    }

    const clipEvents = decodeUtf8Json<ClipEventTable>(clipEventsBuf);
    const chefFileMeta = manifest.files.find((f) => f.role === 'chef_glb');
    if (
      clipEvents.assetSetId !== manifest.assetSetId ||
      (chefFileMeta && clipEvents.targetChefGlbSha256 !== chefFileMeta.sha256)
    ) {
      throw new Error(
        `ClipEventTable mismatch: clip-events.json targets (${clipEvents.assetSetId}, ${clipEvents.targetChefGlbSha256.slice(0, 12)}...) but loaded set is (${manifest.assetSetId}, ${chefFileMeta?.sha256.slice(0, 12)}...)`
      );
    }

    const [chefGltf, kitchenGltf, propsGltf] = await Promise.all([
      this.parseGlb(chefBuf),
      this.parseGlb(kitchenBuf),
      this.parseGlb(propsBuf)
    ]);

    this.validateChefGltf(chefGltf);

    this.trackSharedResources(chefGltf.scene);
    this.trackSharedResources(kitchenGltf.scene);
    this.trackSharedResources(propsGltf.scene);

    this.sharedContactShadowGeom = new THREE.CircleGeometry(0.33, 20);
    this.sharedContactShadowMat = new THREE.MeshBasicMaterial({
      color: '#3B332B',
      transparent: true,
      opacity: 0.34,
      depthWrite: false
    });
    this.sharedGeometries.add(this.sharedContactShadowGeom);
    this.sharedMaterials.add(this.sharedContactShadowMat);

    const parsedPropManifest = decodeUtf8Json<{ props: PropAnchorSpec[] }>(propManifestBuf);
    const propSpecs = new Map<string, PropAnchorSpec>();
    for (const p of parsedPropManifest.props) {
      propSpecs.set(p.propId, p);
    }

    const environmentLayout = decodeUtf8Json<Record<string, unknown>>(envBuf);

    this.chefTemplateScene = chefGltf.scene;
    this.loadedBundle = {
      manifest,
      clipEvents,
      environmentLayout,
      propSpecs,
      chefAnimations: chefGltf.animations,
      kitchenTemplate: kitchenGltf.scene,
      propsTemplate: propsGltf.scene
    };

    return this.loadedBundle;
  }

  public getLoadedBundle(): LoadedAssetBundle {
    if (!this.loadedBundle) {
      throw new Error('AssetStore: no asset set loaded yet.');
    }
    return this.loadedBundle;
  }

  public hasLoadedBundle(): boolean {
    return this.loadedBundle !== null;
  }

  public getChefTemplateScene(): THREE.Group | null {
    return this.chefTemplateScene;
  }

  public instantiateKitchen(): THREE.Group {
    const bundle = this.getLoadedBundle();
    const clone = bundle.kitchenTemplate.clone(true);
    clone.traverse((n) => {
      if ((n as THREE.Mesh).isMesh) {
        const m = n as THREE.Mesh;
        m.receiveShadow = true;
        if (m.name !== 'slab') {
          m.castShadow = true;
        }
      }
    });
    return clone;
  }

  public instantiatePropMesh(propMeshId: string): THREE.Object3D {
    const bundle = this.getLoadedBundle();
    const template = bundle.propsTemplate.getObjectByName(propMeshId);
    if (!template) {
      throw new Error(`AssetStore: prop mesh '${propMeshId}' not found in props.glb`);
    }
    // Object3D.clone() shares geometry/material with props.glb; callers dispose what they get
    // (Story16StageSceneBuilder.clearGroup on every held-item change / stage switch), so each
    // instance gets its own geometry + material copies and the template is never touched
    // (same approach as Story16StageSceneBuilder.cloneExternalTemplate). Material.clone() keeps
    // texture references: textures stay owned by the template and are not copied.
    // SkinnedMesh is also `isMesh`, so its geometry (incl. skin index/weight attributes) and
    // materials are copied too. Its `skeleton` stays shared with the template's bones: props are
    // never animated, and nothing disposes skeletons (clearGroup only disposes geometry/material),
    // so sharing is safe; a posed/animated skinned prop would need SkeletonUtils.clone instead.
    const clone = template.clone(true);
    clone.traverse((n) => {
      const mesh = n as THREE.Mesh;
      if (!mesh.isMesh) return;
      if (mesh.geometry) mesh.geometry = mesh.geometry.clone();
      if (Array.isArray(mesh.material)) {
        mesh.material = mesh.material.map((mat) => mat.clone());
      } else if (mesh.material) {
        mesh.material = mesh.material.clone();
      }
      mesh.castShadow = true;
      mesh.receiveShadow = true;
    });
    return clone;
  }

  public instantiateChef(actorId: string, variant: ChefColorVariant): ClonedChefInstance {
    if (!this.chefTemplateScene || !this.sharedContactShadowGeom || !this.sharedContactShadowMat) {
      throw new Error('AssetStore: cannot instantiate chef before loadSet().');
    }
    const existing = this.activeChefInstances.get(actorId);
    if (existing) {
      existing.disposeInstanceOnly();
      this.activeChefInstances.delete(actorId);
    }

    const inst = instantiateChefFromTemplate(
      this.chefTemplateScene,
      actorId,
      variant,
      this.sharedContactShadowGeom,
      this.sharedContactShadowMat
    );
    this.activeChefInstances.set(actorId, inst);
    return inst;
  }

  public releaseChef(actorId: string): void {
    const inst = this.activeChefInstances.get(actorId);
    if (!inst) return;
    inst.disposeInstanceOnly();
    this.activeChefInstances.delete(actorId);
  }

  public getActiveChefCount(): number {
    return this.activeChefInstances.size;
  }

  public getSharedResourceCounts(): {
    geometries: number;
    materials: number;
    textures: number;
    activeChefs: number;
  } {
    return {
      geometries: this.sharedGeometries.size,
      materials: this.sharedMaterials.size,
      textures: this.sharedTextures.size,
      activeChefs: this.activeChefInstances.size
    };
  }

  /**
   * Idempotent full resource disposal (safe when called 2+ times, Appendix E9, V12).
   */
  public dispose(): void {
    if (this.isDisposed) return;
    this.isDisposed = true;

    for (const inst of this.activeChefInstances.values()) {
      inst.disposeInstanceOnly();
    }
    this.activeChefInstances.clear();

    for (const tex of this.sharedTextures) {
      tex.dispose();
    }
    this.sharedTextures.clear();

    for (const mat of this.sharedMaterials) {
      mat.dispose();
    }
    this.sharedMaterials.clear();

    for (const geom of this.sharedGeometries) {
      geom.dispose();
    }
    this.sharedGeometries.clear();

    this.sharedContactShadowGeom = null;
    this.sharedContactShadowMat = null;
    this.chefTemplateScene = null;
    this.loadedBundle = null;
  }

  private async parseGlb(buffer: ArrayBuffer): Promise<GLTF> {
    const copy = buffer.slice(0);
    return await this.loader.parseAsync(copy, '');
  }

  private validateChefGltf(gltf: GLTF): void {
    const clipNames = new Set(gltf.animations.map((a) => a.name));
    for (const req of REQUIRED_CLIPS) {
      if (!clipNames.has(req)) {
        throw new Error(`Invalid chef.glb: missing required clip '${req}'`);
      }
    }

    for (const sockName of REQUIRED_SOCKETS) {
      const sock = gltf.scene.getObjectByName(sockName);
      if (!sock) {
        throw new Error(`Invalid chef.glb: missing required socket '${sockName}'`);
      }
      let cur: THREE.Object3D | null = sock;
      while (cur) {
        if (
          Math.abs(cur.scale.x - 1) > 1e-4 ||
          Math.abs(cur.scale.y - 1) > 1e-4 ||
          Math.abs(cur.scale.z - 1) > 1e-4
        ) {
          throw new Error(
            `Invalid chef.glb: non-unit scale [${cur.scale.toArray().join(',')}] on socket ancestor '${cur.name}'`
          );
        }
        cur = cur.parent;
      }
    }
  }

  private trackSharedResources(root: THREE.Object3D): void {
    root.traverse((node) => {
      if ((node as THREE.Mesh).isMesh) {
        const mesh = node as THREE.Mesh;
        if (mesh.geometry) {
          this.sharedGeometries.add(mesh.geometry);
        }
        const mats = Array.isArray(mesh.material) ? mesh.material : [mesh.material];
        for (const m of mats) {
          if (!m) continue;
          this.sharedMaterials.add(m);
          for (const val of Object.values(m)) {
            if (val && (val as THREE.Texture).isTexture) {
              this.sharedTextures.add(val as THREE.Texture);
            }
          }
        }
      }
    });
  }
}
