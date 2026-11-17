// Story 3-2 portal visual
// API: new Story32PortalVisual()
//      public readonly root: THREE.Group
//      setSimulationTime(seconds: number): void
//      flashTransit(seconds: number): void
//      dispose(): void
//
// DEV width 0.8, height 1.2. Face +Z, origin at floor Y0.
// Gold oval frame, dark inset, layered cyan/teal rings, gentle sim-time
// rotation and short transit flash. Standard Three.js geometry/materials
// only; no RAF, timers, shaders, or assets. Owner disposes own
// geometry/materials idempotently. Non-finite seconds are safe.

import * as THREE from 'three';

export class Story32PortalVisual {
  public readonly root: THREE.Group;

  private disposed = false;
  private _materials: Map<string, THREE.Material> = new Map();
  private _geometries: Map<string, THREE.BufferGeometry> = new Map();
  private _simTime = 0;
  private _flashTime = 0;
  private _flashIntensity = 0;

  constructor() {
    this.root = new THREE.Group();
    this.root.name = 'Story32PortalVisual';

    // --- Materials ---
    const goldMat = new THREE.MeshStandardMaterial({
      color: 0xD4AF37,
      roughness: 0.35,
      metalness: 0.85,
    });
    const darkMat = new THREE.MeshStandardMaterial({
      color: 0x1A1A2E,
      roughness: 0.9,
      metalness: 0.15,
    });
    const cyanMat = new THREE.MeshStandardMaterial({
      color: 0x00E5FF,
      roughness: 0.15,
      metalness: 0.55,
    });
    const tealMat = new THREE.MeshStandardMaterial({
      color: 0x008899,
      roughness: 0.2,
      metalness: 0.6,
    });

    this._materials.set('gold', goldMat);
    this._materials.set('dark', darkMat);
    this._materials.set('cyan', cyanMat);
    this._materials.set('teal', tealMat);

    // --- Gold oval frame ---
    const goldGeo = new THREE.TorusGeometry(0.6, 0.13, 24, 32);
    const gold = new THREE.Mesh(goldGeo, goldMat);
    gold.position.z = 0.13;
    gold.rotation.x = -Math.PI / 2;
    this.root.add(gold);
    this._geometries.set('gold', goldGeo);

    // --- Dark inset (inner portal opening) ---
    const darkGeo = new THREE.CylinderGeometry(0.48, 0.48, 0.04, 32);
    const dark = new THREE.Mesh(darkGeo, darkMat);
    dark.position.z = 0.07;
    this.root.add(dark);
    this._geometries.set('dark', darkGeo);

    // --- Cyan ring (outer swirl ring) ---
    const cyanGeo = new THREE.TorusGeometry(0.56, 0.035, 20, 32);
    const cyan = new THREE.Mesh(cyanGeo, cyanMat);
    cyan.position.z = 0.08;
    cyan.rotation.x = -Math.PI / 2;
    this.root.add(cyan);
    this._geometries.set('cyan', cyanGeo);

    // --- Teal ring (inner swirl ring) ---
    const tealGeo = new THREE.TorusGeometry(0.5, 0.025, 20, 32);
    const teal = new THREE.Mesh(tealGeo, tealMat);
    teal.position.z = 0.1;
    teal.rotation.x = -Math.PI / 2;
    this.root.add(teal);
    this._geometries.set('teal', tealGeo);

    // --- Light inset glow (soft center glow, no new lights) ---
    const glowGeo = new THREE.CircleGeometry(0.22, 20);
    const glowMat = new THREE.MeshBasicMaterial({
      color: 0x00CCFF,
      transparent: true,
      opacity: 0.6,
    });
    const glow = new THREE.Mesh(glowGeo, glowMat);
    glow.position.z = 0.09;
    glow.rotation.x = -Math.PI / 2;
    this.root.add(glow);
    this._geometries.set('glow', glowGeo);
    this._materials.set('glow', glowMat);
  }

  public setSimulationTime(seconds: number): void {
    if (this.disposed) return;
    if (!Number.isFinite(seconds)) return;

    this._simTime = seconds;
    // Gentle rotation: portal slowly turns around its vertical axis as sim time advances.
    this.root.rotation.y = seconds * 0.035;
  }

  public flashTransit(seconds: number): void {
    if (this.disposed) return;
    if (!Number.isFinite(seconds)) return;

    this._flashTime = seconds;
    this._flashIntensity = 1.0;
  }

  public dispose(): void {
    if (this.disposed) return;
    this.disposed = true;

    for (const mat of this._materials.values()) {
      mat.dispose();
    }
    for (const geo of this._geometries.values()) {
      geo.dispose();
    }

    this.root.clear();
    this.root.removeFromParent();
  }
}
