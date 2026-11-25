import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';

export type CameraPresetName = 'ortho_default' | 'persp_comparison_candidate';

export interface CameraRigViewportState {
  readonly widthPx: number;
  readonly heightPx: number;
  readonly isPortrait: boolean;
  readonly activePreset: CameraPresetName;
  readonly yawRad: number;
}

export interface CameraWorldBounds {
  readonly minX: number;
  readonly maxX: number;
  readonly minY: number;
  readonly maxY: number;
  readonly minZ: number;
  readonly maxZ: number;
}

/**
 * Fixed Overcooked! 2 front-on 3/4 OrthographicCamera (Pitch 53.5 deg, Yaw 0 deg) + low-FOV Perspective candidate
 * + responsive portrait/landscape safe framing so kitchens fill the screen cleanly without cropping (Cards T07, T26, V02).
 */
export class KitchenCameraRig {
  public readonly orthoCamera: THREE.OrthographicCamera;
  public readonly perspCamera: THREE.PerspectiveCamera;

  private activePreset: CameraPresetName = 'ortho_default';
  private orbitControls: OrbitControls | null = null;
  private debugOrbitEnabled = false;

  private readonly target = new THREE.Vector3(0, 0.35, 0);
  private readonly pitchDeg = 53.5;
  private readonly yawDeg = 0.0;
  private readonly orthoDistance = 18.0;
  private readonly perspDistance = 24.5;

  private readonly boundsMin = new THREE.Vector3(-5.45, -0.2, -4.45);
  private readonly boundsMax = new THREE.Vector3(5.45, 1.65, 4.45);

  private lastWidth = 1280;
  private lastHeight = 720;
  private trauma = 0;
  private shakePhase = 0;
  private readonly shakeTarget = new THREE.Vector3();

  /**
   * Portrait framing: share of the viewport height reserved at the bottom for the touch
   * pad. 0.26 is the built-in guess; the host overrides it with the pad's measured
   * height via setPortraitReservedBottomPx so the kitchen is never hidden behind the pad.
   */
  private portraitReservedBottomRatio = 0.26;

  constructor(domElement?: HTMLElement) {
    this.orthoCamera = new THREE.OrthographicCamera(-8, 8, 5, -5, 0.5, 50);
    this.perspCamera = new THREE.PerspectiveCamera(28, 16 / 9, 1.0, 65);

    this.applyFixedCameraTransforms();
    this.resize(1280, 720);

    if (domElement) {
      this.orbitControls = new OrbitControls(this.orthoCamera, domElement);
      this.orbitControls.target.copy(this.target);
      this.orbitControls.enabled = false;
    }
  }

  public getActiveCamera(): THREE.Camera {
    return this.activePreset === 'ortho_default' ? this.orthoCamera : this.perspCamera;
  }

  public getPresetName(): CameraPresetName {
    return this.activePreset;
  }

  public setPreset(preset: CameraPresetName): void {
    this.activePreset = preset;
    this.applyFixedCameraTransforms();
    this.resize(this.lastWidth, this.lastHeight);
    if (this.orbitControls) {
      this.orbitControls.object = this.getActiveCamera();
      this.orbitControls.target.copy(this.target);
      this.orbitControls.update();
    }
  }

  public setWorldBounds(bounds: CameraWorldBounds | null): void {
    if (
      bounds &&
      (!Number.isFinite(bounds.minX) ||
        !Number.isFinite(bounds.maxX) ||
        !Number.isFinite(bounds.minY) ||
        !Number.isFinite(bounds.maxY) ||
        !Number.isFinite(bounds.minZ) ||
        !Number.isFinite(bounds.maxZ) ||
        bounds.minX >= bounds.maxX ||
        bounds.minY >= bounds.maxY ||
        bounds.minZ >= bounds.maxZ)
    ) {
      return;
    }

    const minX = bounds?.minX ?? -5.45;
    const maxX = bounds?.maxX ?? 5.45;
    const minY = bounds?.minY ?? -0.2;
    const maxY = bounds?.maxY ?? 1.65;
    const minZ = bounds?.minZ ?? -4.45;
    const maxZ = bounds?.maxZ ?? 4.45;
    if (
      this.boundsMin.x === minX &&
      this.boundsMax.x === maxX &&
      this.boundsMin.y === minY &&
      this.boundsMax.y === maxY &&
      this.boundsMin.z === minZ &&
      this.boundsMax.z === maxZ
    ) {
      return;
    }
    this.boundsMin.set(minX, minY, minZ);
    this.boundsMax.set(maxX, maxY, maxZ);
    this.resize(this.lastWidth, this.lastHeight);
  }

  /**
   * Overrides the portrait bottom reservation with the touch pad's measured height
   * (CSS px, same space as the resize viewport). 0 / invalid restores the 26% default.
   */
  public setPortraitReservedBottomPx(px: number): void {
    const ratio =
      Number.isFinite(px) && px > 0 && this.lastHeight > 0
        ? THREE.MathUtils.clamp(px / this.lastHeight, 0.1, 0.5)
        : 0.26;
    if (Math.abs(ratio - this.portraitReservedBottomRatio) < 0.005) return;
    this.portraitReservedBottomRatio = ratio;
    this.resize(this.lastWidth, this.lastHeight);
  }

  public setDebugOrbitEnabled(enabled: boolean): void {
    this.debugOrbitEnabled = enabled;
    if (this.orbitControls) {
      this.orbitControls.object = this.getActiveCamera();
      this.orbitControls.enabled = enabled;
      if (!enabled) {
        this.applyFixedCameraTransforms();
        this.resize(this.lastWidth, this.lastHeight);
      }
    }
  }

  public isDebugOrbitEnabled(): boolean {
    return this.debugOrbitEnabled;
  }

  public getYawRad(): number {
    if (this.debugOrbitEnabled) {
      const cam = this.getActiveCamera();
      const dx = cam.position.x - this.target.x;
      const dz = cam.position.z - this.target.z;
      return Math.atan2(dx, dz);
    }
    return THREE.MathUtils.degToRad(this.yawDeg);
  }

  public addTrauma(amount: number): void {
    if (!Number.isFinite(amount) || amount <= 0) return;
    if (typeof window !== 'undefined' && window.matchMedia?.('(prefers-reduced-motion: reduce)').matches) {
      return;
    }
    this.trauma = Math.min(1, Math.max(0, this.trauma + amount));
    this.applyFixedCameraTransforms();
  }

  public getTrauma(): number {
    return this.trauma;
  }

  public update(dtSeconds = 1 / 60): void {
    if (this.debugOrbitEnabled && this.orbitControls) {
      this.orbitControls.update();
    }
    if (this.trauma > 0 && !this.debugOrbitEnabled) {
      const safeDt = Number.isFinite(dtSeconds) ? Math.min(0.1, Math.max(0, dtSeconds)) : 1 / 60;
      this.shakePhase += safeDt * 34;
      this.trauma = Math.max(0, this.trauma - safeDt * 2.6);
      this.applyFixedCameraTransforms();
    }
  }

  public resize(widthCssPx: number, heightCssPx: number): CameraRigViewportState {
    const w = Math.max(1, widthCssPx);
    const h = Math.max(1, heightCssPx);
    this.lastWidth = w;
    this.lastHeight = h;

    const aspect = w / h;
    const isPortrait = aspect < 0.98;

    // Project all 8 corners of kitchen bounding box into ortho & persp camera spaces
    this.orthoCamera.updateMatrixWorld(true);
    this.perspCamera.updateMatrixWorld(true);
    const invOrtho = this.orthoCamera.matrixWorldInverse;
    const invPersp = this.perspCamera.matrixWorldInverse;
    const corner = new THREE.Vector3();
    const pCorner = new THREE.Vector3();

    let minVx = Infinity;
    let maxVx = -Infinity;
    let minVy = Infinity;
    let maxVy = -Infinity;

    let maxPerspAbsSx = 0;
    let maxPerspSy = -Infinity;
    let minPerspSy = Infinity;

    for (const bx of [this.boundsMin.x, this.boundsMax.x]) {
      for (const by of [this.boundsMin.y, this.boundsMax.y]) {
        for (const bz of [this.boundsMin.z, this.boundsMax.z]) {
          corner.set(bx, by, bz).applyMatrix4(invOrtho);
          if (corner.x < minVx) minVx = corner.x;
          if (corner.x > maxVx) maxVx = corner.x;
          if (corner.y < minVy) minVy = corner.y;
          if (corner.y > maxVy) maxVy = corner.y;

          pCorner.set(bx, by, bz).applyMatrix4(invPersp);
          const depth = Math.max(0.5, -pCorner.z);
          const absSx = Math.abs(pCorner.x) / depth;
          const sy = pCorner.y / depth;
          if (absSx > maxPerspAbsSx) maxPerspAbsSx = absSx;
          if (sy > maxPerspSy) maxPerspSy = sy;
          if (sy < minPerspSy) minPerspSy = sy;
        }
      }
    }

    const spanX = (maxVx - minVx) * 1.05; // tight Overcooked framing with safe 5% breathing margin
    const spanY = (maxVy - minVy) * 1.07;

    if (!isPortrait) {
      let halfH = spanY * 0.5;
      let halfW = halfH * aspect;
      if (halfW * 2 < spanX) {
        halfW = spanX * 0.5;
        halfH = halfW / aspect;
      }
      const cx = (minVx + maxVx) * 0.5;
      const cy = (minVy + maxVy) * 0.5;
      this.orthoCamera.left = cx - halfW;
      this.orthoCamera.right = cx + halfW;
      this.orthoCamera.top = cy + halfH;
      this.orthoCamera.bottom = cy - halfH;
      this.orthoCamera.zoom = 1;
      this.orthoCamera.updateProjectionMatrix();

      this.perspCamera.aspect = aspect;
      const maxAbsSy = Math.max(Math.abs(maxPerspSy), Math.abs(minPerspSy));
      const tanHalfFov = Math.max(maxAbsSy * 1.12, (maxPerspAbsSx * 1.12) / aspect);
      const fovRad = 2 * Math.atan(tanHalfFov);
      this.perspCamera.fov = THREE.MathUtils.clamp(THREE.MathUtils.radToDeg(fovRad), 22, 72);
      this.perspCamera.clearViewOffset();
      this.perspCamera.updateProjectionMatrix();
    } else {
      // Portrait mode: reserve the bottom share for touch controls so the 10x8 kitchen
      // sits cleanly in the usable band above the pad (default 26% / top 74%).
      const usableRatio = 1 - this.portraitReservedBottomRatio;
      const usableAspect = w / (h * usableRatio);
      let usableHalfH = spanY * 0.5;
      let halfW = usableHalfH * usableAspect;
      if (halfW * 2 < spanX) {
        halfW = spanX * 0.5;
        usableHalfH = halfW / usableAspect;
      }
      const totalHalfH = usableHalfH / usableRatio;
      const cx = (minVx + maxVx) * 0.5;
      const cy = (minVy + maxVy) * 0.5;
      // Shift view downward so kitchen shifts upward into top 74% (NDC y in [-0.48, +1.0])
      const verticalShift = totalHalfH * (1 - usableRatio);

      this.orthoCamera.left = cx - halfW;
      this.orthoCamera.right = cx + halfW;
      this.orthoCamera.top = cy + totalHalfH - verticalShift;
      this.orthoCamera.bottom = cy - totalHalfH - verticalShift;
      this.orthoCamera.zoom = 1;
      this.orthoCamera.updateProjectionMatrix();

      this.perspCamera.aspect = aspect;
      const offsetRatio = this.portraitReservedBottomRatio / 2;
      const offsetPxY = Math.round(h * offsetRatio);
      const ndcShift = 2 * (offsetPxY / h);
      const tanHalfFov = Math.max(
        Math.max(0.05, maxPerspSy) / Math.max(0.2, 0.94 - ndcShift),
        Math.max(0.05, -minPerspSy) / (0.45 + ndcShift),
        (maxPerspAbsSx * 1.12) / aspect
      );
      const fovRad = 2 * Math.atan(tanHalfFov);
      this.perspCamera.fov = THREE.MathUtils.clamp(THREE.MathUtils.radToDeg(fovRad), 24, 78);
      this.perspCamera.setViewOffset(w, h, 0, offsetPxY, w, h);
      this.perspCamera.updateProjectionMatrix();
    }

    return {
      widthPx: w,
      heightPx: h,
      isPortrait,
      activePreset: this.activePreset,
      yawRad: this.getYawRad()
    };
  }

  public dispose(): void {
    if (this.orbitControls) {
      this.orbitControls.dispose();
      this.orbitControls = null;
    }
  }

  private applyFixedCameraTransforms(): void {
    const pitchRad = THREE.MathUtils.degToRad(this.pitchDeg);
    const yawRad = THREE.MathUtils.degToRad(this.yawDeg);

    const dirX = Math.cos(pitchRad) * Math.sin(yawRad);
    const dirY = Math.sin(pitchRad);
    const dirZ = Math.cos(pitchRad) * Math.cos(yawRad);

    const shake = this.trauma * this.trauma * 0.16;
    const ox = shake > 0 ? Math.sin(this.shakePhase * 1.7) * shake : 0;
    const oy = shake > 0 ? Math.cos(this.shakePhase * 2.3) * shake * 0.6 : 0;
    const oz = shake > 0 ? Math.sin(this.shakePhase * 1.3 + 1.1) * shake : 0;

    this.shakeTarget.set(
      this.target.x + ox * 0.35,
      this.target.y + oy * 0.35,
      this.target.z + oz * 0.35
    );

    this.orthoCamera.position.set(
      this.target.x + ox + dirX * this.orthoDistance,
      this.target.y + oy + dirY * this.orthoDistance,
      this.target.z + oz + dirZ * this.orthoDistance
    );
    this.orthoCamera.lookAt(this.shakeTarget);
    this.orthoCamera.updateMatrixWorld(true);

    this.perspCamera.position.set(
      this.target.x + ox + dirX * this.perspDistance,
      this.target.y + oy + dirY * this.perspDistance,
      this.target.z + oz + dirZ * this.perspDistance
    );
    this.perspCamera.lookAt(this.shakeTarget);
    this.perspCamera.updateMatrixWorld(true);
  }
}
