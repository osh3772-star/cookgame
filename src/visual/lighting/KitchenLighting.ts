import * as THREE from 'three';
import type { QualityTier } from '../contracts-bridge';

/**
 * Applies Lead D's look.json lighting & NeutralToneMapping recipe (Card T21).
 * Uses 1 shadow-casting DirectionalLight + HemisphereLight fill so dark shoes/props never crush to black.
 */
export class KitchenLighting {
  public readonly group = new THREE.Group();
  public readonly hemiLight: THREE.HemisphereLight;
  public readonly keyLight: THREE.DirectionalLight;

  constructor() {
    this.group.name = 'KitchenLighting';

    this.hemiLight = new THREE.HemisphereLight('#EBF3FF', '#C7B299', 0.90);
    this.hemiLight.position.set(0, 12, 0);

    this.keyLight = new THREE.DirectionalLight('#FFF6E8', 1.85);
    this.keyLight.position.set(-6.5, 13.0, 5.5);
    this.keyLight.target.position.set(0, 0, 0);
    this.keyLight.castShadow = true;

    const cam = this.keyLight.shadow.camera;
    cam.left = -7.2;
    cam.right = 7.2;
    cam.top = 6.5;
    cam.bottom = -6.5;
    cam.near = 2.0;
    cam.far = 28.0;
    cam.updateProjectionMatrix();

    this.keyLight.shadow.mapSize.set(1024, 1024);
    this.keyLight.shadow.bias = -0.0004;
    this.keyLight.shadow.normalBias = 0.02;

    this.group.add(this.hemiLight, this.keyLight, this.keyLight.target);
  }

  public static configureRenderer(renderer: THREE.WebGLRenderer): void {
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.NeutralToneMapping;
    renderer.toneMappingExposure = 1.05;
    renderer.shadowMap.enabled = true;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    renderer.setClearColor('#EAE6DF', 1);
  }

  public applyQualityTier(tier: QualityTier): void {
    const mapSize = tier === 'high' ? 1024 : 512;
    if (this.keyLight.shadow.mapSize.x !== mapSize) {
      this.keyLight.shadow.mapSize.set(mapSize, mapSize);
      if (this.keyLight.shadow.map) {
        this.keyLight.shadow.map.dispose();
        this.keyLight.shadow.map = null;
      }
    }
  }

  public dispose(): void {
    if (this.keyLight.shadow.map) {
      this.keyLight.shadow.map.dispose();
      this.keyLight.shadow.map = null;
    }
  }
}
