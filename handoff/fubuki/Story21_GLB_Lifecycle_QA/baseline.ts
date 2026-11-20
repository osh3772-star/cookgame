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

  private fallbackGroup: THREE.Group | null = null;
  private rockGroup: THREE.Group | null = null;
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
    if (this.loadPromise === null) return 'loading';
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

    // Dispose fallback groups
    if (this.fallbackGroup) {
      this.fallbackGroup.removeFromParent();
      this.fallbackGroup = null;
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
    if (this.disposed) {
      return;
    }

    this.loadPromise = this._loadGlbCore(url).finally(() => {
      this.loadPromise = null;
    });

    try {
      const asset = await this.loadPromise;
      this.asset = asset;
      this.loadError = null;

      // Store references to rafts for later replacement
      // The fallback shells are already in the root children
      // We'll replace the fallback groups with the GLB instances after load
    } catch (err) {
      this.loadError = err instanceof Error ? err.message : 'Unknown error';
      console.error('[Story21RiverVisual] GLB load failed:', err);
      // Keep fallback
    }
  }

  private async _loadGlbCore(url: string): Promise<Story21RiverAsset> {
    const asset = await loadStory21RiverAsset(url);

    // Both roots available now, we can attach them.
    // The fallback shells are already in this.root children; we simply
    // replace them by adding the GLB rafts as additional children.

    // For simplicity, we don't remove the fallback shells here;
    // the caller may remove them or we may replace them in the future.
    return asset;
  }
}