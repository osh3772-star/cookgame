// Story 2-1 river raft visual. Owns the two rafts (prep/cook), loads the GLB via
// Story21RiverAsset. The fallback wooden shell is shown until the GLB loads; on
// load the shell meshes are removed and the GLB raft is mounted inside the same
// raft group (the group also carries the station holders mounted by the scene,
// so the group itself stays and keeps the runtime pose).
// RiverEnvironmentVisual is added to root. No new collision/equipment/game data.
//
// Contract:
//  new Story21RiverVisual(initialPrepPose:{x:number;z:number}, options?:{glbUrl?:string|null})
//  public root: THREE.Group
//  public prepRaftGroup: THREE.Group
//  public cookRaftGroup: THREE.Group
//  setPrepPose(pose:{x:number;z:number}):void
//  setFlowDistance(distance:number):void
//  getGlbLoadStatus(): 'loading'|'loaded'|'failed'|'disposed'
//  getGlbLoadError(): string|null
//  dispose():void
//
// Prep: 5.6x2.1, cook: 6.3x2.8, walkable deck at Y0.
// prepRaftGroup.position=(pose.x,0,pose.z), cookRaftGroup.position=(0,0,1.75).
// setFlowDistance delegates to RiverEnvironmentVisual.

import * as THREE from 'three';
import { loadStory21RiverAsset, Story21RiverAsset } from './Story21RiverAsset';
import { RiverEnvironmentVisual } from './RiverEnvironmentVisual';
import { loadOc2Glb25Asset, type LoadedOc2Glb25Asset } from './Oc2Glb25AssetLoader';

const PREP_W = 5.6;
const PREP_D = 2.1;
const COOK_W = 6.3;
const COOK_D = 2.8;

export class Story21RiverVisual {
  public readonly root: THREE.Group;
  public prepRaftGroup: THREE.Group;
  public cookRaftGroup: THREE.Group;

  private riverEnvironment: RiverEnvironmentVisual | null = null;
  private riverbankGroup: THREE.Group | null = null;
  private riverbankGlbAsset: LoadedOc2Glb25Asset | null = null;
  private riverbankGlbGroup: THREE.Group | null = null;
  private readonly ownedGeometries: THREE.BufferGeometry[] = [];
  private readonly ownedMaterials: THREE.Material[] = [];

  // True once the GLB rafts replaced the fallback shells. The fallback shell
  // meshes are disposed at that point, so dispose() must not touch them again.
  private glbMounted = false;

  private asset: Story21RiverAsset | null = null;
  private loadPromise: Promise<Story21RiverAsset> | null = null;
  private loadError: string | null = null;
  private disposed = false;

  // Flow distance stored for RiverEnvironmentVisual
  private flowDistance = 0;

  constructor(
    initialPrepPose: { x: number; z: number },
    options?: { glbUrl?: string | null }
  ) {
    this.root = new THREE.Group();
    this.root.name = 'Story21RiverVisual';

    // Create fallback wooden shells immediately
    this.prepRaftGroup = this._createFallbackRaft(PREP_W, PREP_D);
    this.cookRaftGroup = this._createFallbackRaft(COOK_W, COOK_D);

    // Join fallback groups into root
    this.root.add(this.prepRaftGroup);
    this.root.add(this.cookRaftGroup);

    // Place initial pose
    this.prepRaftGroup.position.set(initialPrepPose.x, 0, initialPrepPose.z);

    // Set cook position
    this.cookRaftGroup.position.set(0, 0, 1.75);

    // Add river environment to root
    this.riverEnvironment = new RiverEnvironmentVisual();
    this.root.add(this.riverEnvironment.root);

    // Enhance river water contrast and build distinct riverbank shorelines
    this._enhanceWaterContrast();
    this._createRiverbanks();
    void this._loadRiverbankGlb();

    // Load GLB if provided
    if (options?.glbUrl) {
      void this._loadGlb(options.glbUrl);
    }
  }

  public setPrepPose(pose: { x: number; z: number }): void {
    if (this.disposed) return;
    this.prepRaftGroup.position.set(pose.x, 0, pose.z);
  }

  public setFlowDistance(distance: number): void {
    if (this.disposed) return;
    this.flowDistance = distance;
    if (this.riverEnvironment) {
      this.riverEnvironment.setFlowDistance(this.flowDistance);
    }
  }

  public getGlbLoadStatus(): 'loading' | 'loaded' | 'failed' | 'disposed' {
    if (this.disposed) return 'disposed';
    if (this.asset) return 'loaded';
    if (this.loadError) return 'failed';
    return 'loading';
  }

  public getGlbLoadError(): string | null {
    return this.loadError;
  }

  public dispose(): void {
    if (this.disposed) return;
    this.disposed = true;

    // Remove root children first
    this.root.removeFromParent();
    this.root.clear();

    // Dispose river environment
    if (this.riverEnvironment) {
      this.riverEnvironment.dispose();
      this.riverEnvironment = null;
    }

    // Dispose riverbank decorations and owned geometry/materials
    if (this.riverbankGlbGroup) {
      this.riverbankGlbGroup.removeFromParent();
      this.riverbankGlbGroup.clear();
      this.riverbankGlbGroup = null;
    }
    if (this.riverbankGlbAsset) {
      this.riverbankGlbAsset.dispose();
      this.riverbankGlbAsset = null;
    }
    if (this.riverbankGroup) {
      this.riverbankGroup.removeFromParent();
      this.riverbankGroup = null;
    }
    for (const geo of this.ownedGeometries) geo.dispose();
    this.ownedGeometries.length = 0;
    for (const mat of this.ownedMaterials) mat.dispose();
    this.ownedMaterials.length = 0;

    // Dispose the fallback shells, but only while they are still mounted.
    // After the GLB replacement their meshes are already disposed, and the
    // raft groups then carry the GLB rafts plus the scene's station holders.
    if (!this.glbMounted) {
      this._removeFallbackShellMeshes(this.prepRaftGroup);
      this._removeFallbackShellMeshes(this.cookRaftGroup);
    }

    // Dispose asset
    if (this.asset) {
      this.asset.dispose();
      this.asset = null;
    }

    // Clear loading promise to allow retry
    if (this.loadPromise) {
      this.loadPromise = null;
    }
  }

  private _enhanceWaterContrast(): void {
    if (!this.riverEnvironment) return;
    this.riverEnvironment.root.traverse((node) => {
      const mesh = node as THREE.Mesh;
      if (mesh.isMesh && mesh.geometry?.type === 'PlaneGeometry') {
        const params = (mesh.geometry as THREE.PlaneGeometry).parameters;
        const isWideWaterSurface =
          (typeof params?.width === 'number' && params.width >= 10) ||
          /water|river/i.test(mesh.name);
        if (!isWideWaterSurface) return;
        const mat = mesh.material as THREE.MeshStandardMaterial;
        if (mat && mat.isMeshStandardMaterial) {
          // Make water opaque bright turquoise matching reference 2-1 while keeping lily pads intact.
          mat.transparent = false;
          mat.opacity = 1.0;
          mat.map = null;
          mat.color.setHex(0x1da8c8);
          mat.emissive.setHex(0x0a4f66);
          mat.emissiveIntensity = 0.35;
          mat.roughness = 0.22;
          mat.metalness = 0.05;
          mat.needsUpdate = true;
        }
      }
    });
  }

  private _createRiverbanks(): void {
    this.riverbankGroup = new THREE.Group();
    this.riverbankGroup.name = 'Story21Riverbanks';
    this.root.add(this.riverbankGroup);

    // Earthen embankment: 0x3d3024, roughness 0.88
    const bankGeo = this._trackGeo(new THREE.BoxGeometry(2.4, 0.5, 14.2));
    const bankMat = this._trackMat(
      new THREE.MeshStandardMaterial({
        color: 0x3d3024,
        roughness: 0.88,
        metalness: 0.05
      })
    );
    // Grass top cap: 0x385526, roughness 0.92
    const grassGeo = this._trackGeo(new THREE.BoxGeometry(2.35, 0.06, 14.15));
    const grassMat = this._trackMat(
      new THREE.MeshStandardMaterial({
        color: 0x385526,
        roughness: 0.92,
        metalness: 0
      })
    );
    // Foam rim at water-bank edge: 0xc4e5f2, roughness 0.3, opacity 0.75
    const foamGeo = this._trackGeo(new THREE.BoxGeometry(0.25, 0.02, 14.0));
    const foamMat = this._trackMat(
      new THREE.MeshStandardMaterial({
        color: 0xc4e5f2,
        roughness: 0.3,
        metalness: 0.1,
        transparent: true,
        opacity: 0.75
      })
    );

    // Left bank (west) at X = -7.2 (inner rim at X = -6.0, foam at X = -5.9)
    const leftBank = new THREE.Mesh(bankGeo, bankMat);
    leftBank.position.set(-7.2, -0.05, 0.8);
    const leftGrass = new THREE.Mesh(grassGeo, grassMat);
    leftGrass.position.set(-7.2, 0.22, 0.8);
    const leftFoam = new THREE.Mesh(foamGeo, foamMat);
    leftFoam.position.set(-5.9, -0.23, 0.8);
    this.riverbankGroup.add(leftBank, leftGrass, leftFoam);

    // Right bank (east) at X = +7.2 (inner rim at X = +6.0, foam at X = +5.9)
    const rightBank = new THREE.Mesh(bankGeo, bankMat);
    rightBank.position.set(7.2, -0.05, 0.8);
    const rightGrass = new THREE.Mesh(grassGeo, grassMat);
    rightGrass.position.set(7.2, 0.22, 0.8);
    const rightFoam = new THREE.Mesh(foamGeo, foamMat);
    rightFoam.position.set(5.9, -0.23, 0.8);
    this.riverbankGroup.add(rightBank, rightGrass, rightFoam);
  }

  private async _loadRiverbankGlb(): Promise<void> {
    const asset = await loadOc2Glb25Asset('s21-river-bank-layered-v01.glb');
    if (!asset) return;
    if (this.disposed) {
      asset.dispose();
      return;
    }
    this.riverbankGlbAsset = asset;
    const glbGroup = new THREE.Group();
    glbGroup.name = 'Story21RiverbanksGlb';
    // Module length is 2.632m along X; tile 6 segments along Z (total ~14.2m centered at z = 0.8).
    const tileCount = 6;
    const stepZ = 14.2 / tileCount;
    const startZ = 0.8 - 14.2 / 2 + stepZ / 2;
    for (const [sideX, yaw] of [
      [-7.2, Math.PI / 2],
      [7.2, -Math.PI / 2],
    ] as const) {
      for (let i = 0; i < tileCount; i += 1) {
        const inst = asset.create();
        if (!inst) continue;
        inst.position.set(sideX, -0.3, startZ + i * stepZ);
        inst.rotation.y = yaw;
        glbGroup.add(inst);
      }
    }
    // North shoreline embankment observed in compare-2-1 reference still.
    for (const bx of [-5.2, -2.6, 0, 2.6, 5.2] as const) {
      const inst = asset.create();
      if (!inst) continue;
      inst.position.set(bx, -0.22, -5.2);
      glbGroup.add(inst);
    }
    this.riverbankGlbGroup = glbGroup;
    this.root.add(glbGroup);
    if (this.riverbankGroup) {
      this.riverbankGroup.visible = false;
    }
  }

  private _trackGeo<T extends THREE.BufferGeometry>(geo: T): T {
    this.ownedGeometries.push(geo);
    return geo;
  }

  private _trackMat<T extends THREE.Material>(mat: T): T {
    this.ownedMaterials.push(mat);
    return mat;
  }

  private _createFallbackRaft(width: number, depth: number): THREE.Group {
    const group = new THREE.Group();
    group.name = 'FallbackRaft';
    group.position.set(0, 0, 0);

    // Align the hull top with the gameplay deck at local Y0.
    const hullMat = new THREE.MeshStandardMaterial({
      color: 0x8B5A2B,
      roughness: 0.8,
      metalness: 0.0,
    });
    const hullGeo = new THREE.BoxGeometry(width, 0.3, depth);
    const hull = new THREE.Mesh(hullGeo, hullMat);
    hull.position.y = -0.15;
    hull.castShadow = true;
    hull.receiveShadow = true;
    group.add(hull);

    // Bottom rail
    const railMat = new THREE.MeshStandardMaterial({
      color: 0x6B3A1F,
      roughness: 0.9,
      metalness: 0.0,
    });
    const railGeo = new THREE.BoxGeometry(width * 0.7, 0.08, depth * 0.7);
    const rail = new THREE.Mesh(railGeo, railMat);
    rail.position.y = -0.32;
    rail.castShadow = true;
    rail.receiveShadow = true;
    group.add(rail);

    // Small log strings (several thin cylinders)
    const logMat = new THREE.MeshStandardMaterial({
      color: 0x6B3A1F,
      roughness: 0.9,
      metalness: 0.0,
    });
    for (let i = 0; i < 6; i++) {
      const angle = (i / 6) * Math.PI * 2;
      const r = 0.3;
      const logGeo = new THREE.CylinderGeometry(0.04, 0.05, 0.6);
      const log = new THREE.Mesh(logGeo, logMat);
      log.position.set(Math.cos(angle) * r, -0.34, Math.sin(angle) * r);
      log.rotation.x = Math.PI / 2;
      log.castShadow = true;
      group.add(log);
    }

    return group;
  }

  private async _loadGlb(url: string): Promise<void> {
    if (this.disposed) {
      return;
    }

    this.loadPromise = this._loadGlbCore(url).finally(() => {
      this.loadPromise = null;
    });

    try {
      const asset = await this.loadPromise;
      if (this.disposed) {
        // Torn down while loading: the asset is no longer needed.
        asset.dispose();
        return;
      }
      this.asset = asset;
      this.loadError = null;

      // Replace the fallback wooden shells with the GLB rafts.
      this._replaceFallbackShellsWithGlb(asset);
    } catch (err) {
      if (this.disposed) return;
      this.loadError = err instanceof Error ? err.message : 'Unknown error';
      console.error('[Story21RiverVisual] GLB load failed:', err);
      // Keep fallback
    }
  }

  private async _loadGlbCore(url: string): Promise<Story21RiverAsset> {
    // Load only; the caller mounts the rafts via _replaceFallbackShellsWithGlb.
    return loadStory21RiverAsset(url);
  }

  /**
   * Replace the fallback wooden shells with the GLB rafts.
   *
   * The raft groups themselves stay: the scene mounts its station holders
   * under prepRaftGroup/cookRaftGroup, so removing the groups would detach
   * the stations. Only the fallback shell meshes are removed and disposed.
   * Each GLB raft is mounted at local (0,0,0) inside its group, so the group
   * keeps the runtime pose (setPrepPose keeps working) and the authored GLB
   * position is discarded on purpose. On load failure the caller keeps the
   * fallback (this is never reached then).
   */
  private _replaceFallbackShellsWithGlb(asset: Story21RiverAsset): void {
    this._removeFallbackShellMeshes(this.prepRaftGroup);
    this._removeFallbackShellMeshes(this.cookRaftGroup);

    asset.prepRaft.position.set(0, 0, 0);
    asset.cookRaft.position.set(0, 0, 0);
    this.prepRaftGroup.add(asset.prepRaft);
    this.cookRaftGroup.add(asset.cookRaft);

    // The groups no longer carry a fallback shell.
    this.prepRaftGroup.name = 'PrepRaft';
    this.cookRaftGroup.name = 'CookRaft';
    this.glbMounted = true;
  }

  /**
   * Remove and dispose the fallback shell meshes that are direct children of
   * the given raft group. Station holders are Groups, so they are left alone;
   * only direct Mesh children (hull, rail, logs from _createFallbackRaft)
   * are removed. Safe to call when no shell is present (no-op).
   */
  private _removeFallbackShellMeshes(group: THREE.Group): void {
    const geometries = new Set<THREE.BufferGeometry>();
    const materials = new Set<THREE.Material>();
    for (const child of [...group.children]) {
      const mesh = child as THREE.Mesh;
      if (!mesh.isMesh) continue;
      group.remove(child);
      if (mesh.geometry) geometries.add(mesh.geometry);
      const mats = Array.isArray(mesh.material) ? mesh.material : [mesh.material];
      for (const mat of mats) {
        if (mat) materials.add(mat);
      }
    }
    for (const geo of geometries) geo.dispose();
    for (const mat of materials) mat.dispose();
  }
}