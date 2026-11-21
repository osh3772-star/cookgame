// Story 2-1 river raft visual. Owns the two rafts (prep/cook), loads the GLB via
// Story21RiverAsset, keeps the fallback wooden shell until the GLB is loaded.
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
// Prep: 5.6x2.1, cook: 6.3x2.8, bottom at Y0.
// prepRaftGroup.position=(pose.x,0,pose.z), cookRaftGroup.position=(0,0,1.75).
// setFlowDistance delegates to RiverEnvironmentVisual.

import * as THREE from 'three';
import { loadStory21RiverAsset, Story21RiverAsset } from './Story21RiverAsset';
import { RiverEnvironmentVisual } from './RiverEnvironmentVisual';

const PREP_W = 5.6;
const PREP_D = 2.1;
const COOK_W = 6.3;
const COOK_D = 2.8;

export class Story21RiverVisual {
  public readonly root: THREE.Group;
  public prepRaftGroup: THREE.Group;
  public cookRaftGroup: THREE.Group;

  private readonly fallbackPrep: THREE.Group;
  private readonly fallbackCook: THREE.Group;
  private riverEnvironment: RiverEnvironmentVisual | null = null;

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
    this.prepRaftGroup = new THREE.Group();
    this.cookRaftGroup = new THREE.Group();
    this.fallbackPrep = this._createFallbackRaft(PREP_W, PREP_D);
    this.fallbackCook = this._createFallbackRaft(COOK_W, COOK_D);
    this.prepRaftGroup.add(this.fallbackPrep);
    this.cookRaftGroup.add(this.fallbackCook);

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

    // Detach only owned shell geometry; station children belong to the scene.
    for (const group of [this.fallbackPrep, this.fallbackCook]) {
      group.removeFromParent();
      const materials = new Set<THREE.Material>();
      group.traverse(obj => {
        if (!(obj instanceof THREE.Mesh)) return;
        obj.geometry.dispose();
        for (const material of Array.isArray(obj.material) ? obj.material : [obj.material]) {
          materials.add(material);
        }
      });
      for (const material of materials) material.dispose();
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

  private _createFallbackRaft(width: number, depth: number): THREE.Group {
    const group = new THREE.Group();
    group.name = 'FallbackRaft';
    group.position.set(0, 0, 0);

    // Main hull (colored wood)
    const hullMat = new THREE.MeshStandardMaterial({
      color: 0x8B5A2B,
      roughness: 0.8,
      metalness: 0.0,
    });
    const hullGeo = new THREE.BoxGeometry(width, 0.3, depth);
    const hull = new THREE.Mesh(hullGeo, hullMat);
    hull.position.y = 0.15;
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
    rail.position.y = 0.02;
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
      log.position.set(Math.cos(angle) * r, 0.06, Math.sin(angle) * r);
      log.rotation.x = Math.PI / 2;
      log.castShadow = true;
      group.add(log);
    }

    return group;
  }

  private async _loadGlb(url: string): Promise<void> {
    if (this.disposed || this.loadPromise) return;
    try {
      this.loadPromise = loadStory21RiverAsset(url);
      const asset = await this.loadPromise;
      if (this.disposed) {
        asset.dispose();
        return;
      }
      this.prepRaftGroup.add(asset.prepRaft);
      this.cookRaftGroup.add(asset.cookRaft);
      this.fallbackPrep.visible = false;
      this.fallbackCook.visible = false;
      this.asset = asset;
      this.loadError = null;
    } catch (err) {
      if (this.disposed) return;
      this.loadError = err instanceof Error && err.message ? err.message : 'Unknown error';
      console.error('[Story21RiverVisual] GLB load failed:', err);
    } finally {
      this.loadPromise = null;
    }
  }
}
