import * as THREE from 'three';

/**
 * Secondary spring-damped wobble strictly isolated to `hat_pivot` rotation (B8.3, E2).
 * Never mutates scale ([1, 1, 1] invariant preserved) and never overwrites bone tracks driven by clips.
 */
export class SecondaryMotion {
  private pitch = 0;
  private roll = 0;
  private pitchVel = 0;
  private rollVel = 0;
  private prevSpeed = 0;
  private prevYaw = 0;

  private readonly baseQuat: THREE.Quaternion;
  private readonly eulerScratch = new THREE.Euler(0, 0, 0, 'XYZ');
  private readonly offsetQuat = new THREE.Quaternion();

  constructor(private readonly hatPivot: THREE.Object3D | null) {
    this.baseQuat = hatPivot ? hatPivot.quaternion.clone() : new THREE.Quaternion();
  }

  public update(speedUnitsPerSec: number, yawRad: number, dtSec: number): void {
    if (!this.hatPivot || dtSec <= 0) return;

    const accel = (speedUnitsPerSec - this.prevSpeed) / Math.max(dtSec, 0.008);
    let yawDelta = yawRad - this.prevYaw;
    while (yawDelta > Math.PI) yawDelta -= Math.PI * 2;
    while (yawDelta < -Math.PI) yawDelta += Math.PI * 2;
    const yawRate = yawDelta / Math.max(dtSec, 0.008);

    this.prevSpeed = speedUnitsPerSec;
    this.prevYaw = yawRad;

    const targetPitch = THREE.MathUtils.clamp(-accel * 0.012 + speedUnitsPerSec * 0.025, -0.18, 0.18);
    const targetRoll = THREE.MathUtils.clamp(yawRate * 0.018, -0.18, 0.18);

    const stiffness = 95;
    const damping = 12;
    const clampedDt = Math.min(dtSec, 0.05);

    this.pitchVel += ((targetPitch - this.pitch) * stiffness - this.pitchVel * damping) * clampedDt;
    this.rollVel += ((targetRoll - this.roll) * stiffness - this.rollVel * damping) * clampedDt;
    this.pitch = THREE.MathUtils.clamp(this.pitch + this.pitchVel * clampedDt, -0.22, 0.22);
    this.roll = THREE.MathUtils.clamp(this.roll + this.rollVel * clampedDt, -0.22, 0.22);

    this.eulerScratch.set(this.pitch, 0, this.roll);
    this.offsetQuat.setFromEuler(this.eulerScratch);
    this.hatPivot.quaternion.copy(this.baseQuat).multiply(this.offsetQuat);
  }

  public reset(): void {
    this.pitch = 0;
    this.roll = 0;
    this.pitchVel = 0;
    this.rollVel = 0;
    this.prevSpeed = 0;
    if (this.hatPivot) {
      this.hatPivot.quaternion.copy(this.baseQuat);
    }
  }
}
