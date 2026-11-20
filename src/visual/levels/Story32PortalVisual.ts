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
  private readonly _materials: Map<string, THREE.Material> = new Map();
  private readonly _geometries: Map<string, THREE.BufferGeometry> = new Map();

  private readonly outerSwirlRing: THREE.Mesh;
  private readonly innerSwirlRing: THREE.Mesh;
  private readonly vortexDisc: THREE.Mesh;
  private readonly vortexMaterial: THREE.MeshStandardMaterial;
  private readonly outerRingMaterial: THREE.MeshStandardMaterial;
  private readonly goldFrameMaterial: THREE.MeshStandardMaterial;

  private flashUntilSec = -1;

  constructor() {
    this.root = new THREE.Group();
    this.root.name = 'Story32PortalVisual';

    // --- Materials ---
    const goldMat = new THREE.MeshStandardMaterial({
      color: 0xd4af37,
      roughness: 0.35,
      metalness: 0.82
    });
    this.goldFrameMaterial = goldMat;

    const darkMat = new THREE.MeshBasicMaterial({
      color: 0x050c18
    });

    const outerRingMat = new THREE.MeshStandardMaterial({
      color: 0x00e5ff,
      emissive: 0x0088aa,
      emissiveIntensity: 0.72,
      roughness: 0.2,
      metalness: 0.4
    });
    this.outerRingMaterial = outerRingMat;

    const tealMat = new THREE.MeshStandardMaterial({
      color: 0x008899,
      emissive: 0x005566,
      emissiveIntensity: 0.65,
      roughness: 0.25,
      metalness: 0.4
    });

    const vortexMat = new THREE.MeshStandardMaterial({
      color: 0x06b6d4,
      emissive: 0x0891b2,
      emissiveIntensity: 0.82,
      roughness: 0.22,
      metalness: 0.15,
      transparent: true,
      opacity: 0.88,
      side: THREE.DoubleSide,
      depthWrite: false
    });
    this.vortexMaterial = vortexMat;

    this._materials.set('gold', goldMat);
    this._materials.set('dark', darkMat);
    this._materials.set('outerRing', outerRingMat);
    this._materials.set('teal', tealMat);
    this._materials.set('vortex', vortexMat);

    // --- Upright Structure (Aperture center at Y = 0.58, base at Y = 0, facing +Z) ---
    const centerY = 0.58;

    // Plinth base at floor
    const baseGeo = new THREE.BoxGeometry(0.82, 0.08, 0.16);
    const baseMesh = new THREE.Mesh(baseGeo, goldMat);
    baseMesh.position.set(0, 0.04, 0.04);
    this.root.add(baseMesh);
    this._geometries.set('base', baseGeo);

    // Left and right gold pillars
    const pillarGeo = new THREE.BoxGeometry(0.08, 0.88, 0.12);
    const leftPillar = new THREE.Mesh(pillarGeo, goldMat);
    leftPillar.position.set(-0.36, 0.48, 0.04);
    const rightPillar = new THREE.Mesh(pillarGeo, goldMat);
    rightPillar.position.set(0.36, 0.48, 0.04);
    this.root.add(leftPillar, rightPillar);
    this._geometries.set('pillar', pillarGeo);

    // Top gold arch lintel
    const lintelGeo = new THREE.BoxGeometry(0.8, 0.1, 0.14);
    const lintelMesh = new THREE.Mesh(lintelGeo, goldMat);
    lintelMesh.position.set(0, 0.96, 0.04);
    this.root.add(lintelMesh);
    this._geometries.set('lintel', lintelGeo);

    // Gold oval arch torus standing upright in XY plane
    const goldArchGeo = new THREE.TorusGeometry(0.38, 0.045, 16, 24);
    const goldArch = new THREE.Mesh(goldArchGeo, goldMat);
    goldArch.position.set(0, centerY, 0.06);
    this.root.add(goldArch);
    this._geometries.set('goldArch', goldArchGeo);

    // Dark depth backing (inside the arch)
    const darkGeo = new THREE.CircleGeometry(0.34, 24);
    const darkMesh = new THREE.Mesh(darkGeo, darkMat);
    darkMesh.position.set(0, centerY, 0.01);
    this.root.add(darkMesh);
    this._geometries.set('dark', darkGeo);

    // Luminous swirling vortex disc
    const vortexGeo = new THREE.CircleGeometry(0.32, 32);
    this.vortexDisc = new THREE.Mesh(vortexGeo, vortexMat);
    this.vortexDisc.position.set(0, centerY, 0.03);
    this.root.add(this.vortexDisc);
    this._geometries.set('vortex', vortexGeo);

    // Outer cyan swirl ring (rotates clockwise)
    const outerRingGeo = new THREE.TorusGeometry(0.32, 0.02, 16, 32);
    this.outerSwirlRing = new THREE.Mesh(outerRingGeo, outerRingMat);
    this.outerSwirlRing.position.set(0, centerY, 0.04);
    this.root.add(this.outerSwirlRing);
    this._geometries.set('outerRing', outerRingGeo);

    // Inner teal swirl ring (rotates counter-clockwise)
    const innerRingGeo = new THREE.TorusGeometry(0.21, 0.016, 16, 24);
    this.innerSwirlRing = new THREE.Mesh(innerRingGeo, tealMat);
    this.innerSwirlRing.position.set(0, centerY, 0.05);
    this.root.add(this.innerSwirlRing);
    this._geometries.set('innerRing', innerRingGeo);
  }

  public setSimulationTime(seconds: number): void {
    if (this.disposed) return;
    if (!Number.isFinite(seconds)) return;

    // Rotate internal swirl rings in opposite directions
    this.outerSwirlRing.rotation.z = -seconds * 1.1;
    this.innerSwirlRing.rotation.z = seconds * 1.6;

    // Gentle pulsing magic glow
    const baseGlow = 0.78 + 0.14 * Math.sin(seconds * 3.2);

    // Handle transit flash with strict upper bound of 1.20 to prevent whiteout
    const flashRemain = this.flashUntilSec - seconds;
    const flashBoost = flashRemain > 0 && flashRemain <= 0.45 ? 0.38 * (flashRemain / 0.45) : 0;

    const totalEmissive = Math.min(1.2, Math.max(0.4, baseGlow + flashBoost));
    this.vortexMaterial.emissiveIntensity = totalEmissive;
    this.outerRingMaterial.emissiveIntensity = totalEmissive * 0.9;

    if (flashBoost > 0) {
      this.goldFrameMaterial.emissive = new THREE.Color(0xd4af37);
      this.goldFrameMaterial.emissiveIntensity = 0.25 * (flashRemain / 0.45);
    } else {
      this.goldFrameMaterial.emissiveIntensity = 0;
    }
  }

  public flashTransit(seconds: number): void {
    if (this.disposed) return;
    if (!Number.isFinite(seconds)) return;
    this.flashUntilSec = seconds + 0.45;
  }

  public dispose(): void {
    if (this.disposed) return;
    this.disposed = true;

    for (const mat of this._materials.values()) {
      mat.dispose();
    }
    this._materials.clear();

    for (const geo of this._geometries.values()) {
      geo.dispose();
    }
    this._geometries.clear();

    this.root.clear();
    this.root.removeFromParent();
  }
}
