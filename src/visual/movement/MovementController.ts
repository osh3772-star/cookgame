export interface StaticBoxXZ {
  readonly id: string;
  readonly minX: number;
  readonly maxX: number;
  readonly minZ: number;
  readonly maxZ: number;
}

export interface MovementConfig {
  readonly moveSpeedUnitsPerSec: number;
  readonly carrySpeedUnitsPerSec: number;
  readonly turnSpeedRadPerSec: number;
  readonly chefRadius: number;
  readonly boundsMinXZ: readonly [number, number];
  readonly boundsMaxXZ: readonly [number, number];
  readonly obstacles: readonly StaticBoxXZ[];
}

export interface MovementBoundsXZ {
  readonly minX: number;
  readonly maxX: number;
  readonly minZ: number;
  readonly maxZ: number;
}

export interface ActorTransformXZ {
  x: number;
  z: number;
  yawRad: number;
  speedUnitsPerSec: number;
  isMoving: boolean;
}

/**
 * Camera-relative XZ planar movement & smooth circle-vs-AABB sliding collision (Card T10, V03).
 * Mutates ONLY ActorRoot planar coordinates (x, z) and yawRad (+Z local forward).
 */
export class MovementController {
  private static readonly MAX_SUBSTEP_DIST = 0.12;
  private boundsOverride: MovementBoundsXZ | null = null;

  constructor(private readonly config: MovementConfig) {}

  public setBoundsOverride(bounds: MovementBoundsXZ | null): void {
    if (
      !bounds ||
      !Number.isFinite(bounds.minX) ||
      !Number.isFinite(bounds.maxX) ||
      !Number.isFinite(bounds.minZ) ||
      !Number.isFinite(bounds.maxZ) ||
      bounds.minX >= bounds.maxX ||
      bounds.minZ >= bounds.maxZ
    ) {
      this.boundsOverride = null;
      return;
    }
    this.boundsOverride = {
      minX: bounds.minX,
      maxX: bounds.maxX,
      minZ: bounds.minZ,
      maxZ: bounds.maxZ
    };
  }

  /**
   * @param screenInputX -1 (left) .. +1 (right) on screen
   * @param screenInputY -1 (down) .. +1 (up/into kitchen) on screen
   * @param cameraYawRad Horizontal azimuth of camera position around target (e.g. 35 deg = 0.610865 rad)
   */
  public step(
    state: ActorTransformXZ,
    screenInputX: number,
    screenInputY: number,
    cameraYawRad: number,
    isCarrying: boolean,
    dtSec: number,
    speedMultiplier = 1,
    isWalkable?: (x: number, z: number) => boolean
  ): void {
    if (!Number.isFinite(dtSec) || dtSec <= 0) {
      state.speedUnitsPerSec = 0;
      state.isMoving = false;
      return;
    }

    const mag = Math.hypot(screenInputX, screenInputY);
    if (mag < 1e-3) {
      state.speedUnitsPerSec = 0;
      state.isMoving = false;
      return;
    }

    const nx = screenInputX / Math.max(1, mag);
    const ny = screenInputY / Math.max(1, mag);
    const clampedInputMag = Math.min(1, mag);

    // Camera looks from (+sin(yaw), +cos(yaw)) toward origin -> gaze forward on XZ is (-sin(yaw), -cos(yaw))
    const sinY = Math.sin(cameraYawRad);
    const cosY = Math.cos(cameraYawRad);
    const camForwardX = -sinY;
    const camForwardZ = -cosY;
    const camRightX = cosY;
    const camRightZ = -sinY;

    let worldDirX = camRightX * nx + camForwardX * ny;
    let worldDirZ = camRightZ * nx + camForwardZ * ny;
    const dirLen = Math.hypot(worldDirX, worldDirZ);
    if (dirLen > 1e-6) {
      worldDirX /= dirLen;
      worldDirZ /= dirLen;
    }

    // Target yaw (+Z forward -> atan2(dx, dz))
    const targetYaw = Math.atan2(worldDirX, worldDirZ);
    state.yawRad = MovementController.rotateTowardsAngle(
      state.yawRad,
      targetYaw,
      this.config.turnSpeedRadPerSec * dtSec
    );

    const maxSpeed = isCarrying
      ? this.config.carrySpeedUnitsPerSec
      : this.config.moveSpeedUnitsPerSec;
    const safeMultiplier = Number.isFinite(speedMultiplier)
      ? Math.max(1, Math.min(4, speedMultiplier))
      : 1;
    const desiredSpeed = maxSpeed * clampedInputMag * safeMultiplier;
    const totalDist = desiredSpeed * dtSec;

    const prevX = state.x;
    const prevZ = state.z;

    const steps = Math.max(1, Math.ceil(totalDist / MovementController.MAX_SUBSTEP_DIST));
    const stepDist = totalDist / steps;

    for (let i = 0; i < steps; i++) {
      const stepFromX = state.x;
      const stepFromZ = state.z;
      state.x += worldDirX * stepDist;
      state.z += worldDirZ * stepDist;
      this.resolveCollisions(state);
      // A fast move still visits every walkable substep: no dash across a water/air gap.
      if (isWalkable && !isWalkable(state.x, state.z)) {
        state.x = stepFromX;
        state.z = stepFromZ;
        break;
      }
    }

    const actualDist = Math.hypot(state.x - prevX, state.z - prevZ);
    state.speedUnitsPerSec = actualDist / dtSec;
    state.isMoving = clampedInputMag > 0.05;
  }

  public resolveCollisions(state: { x: number; z: number }): void {
    const r = this.config.chefRadius;
    const minX = this.boundsOverride?.minX ?? this.config.boundsMinXZ[0];
    const maxX = this.boundsOverride?.maxX ?? this.config.boundsMaxXZ[0];
    const minZ = this.boundsOverride?.minZ ?? this.config.boundsMinXZ[1];
    const maxZ = this.boundsOverride?.maxZ ?? this.config.boundsMaxXZ[1];

    // Resolve against static counter AABBs (2 passes for corner stability)
    for (let pass = 0; pass < 2; pass++) {
      for (const box of this.config.obstacles) {
        const closestX = Math.max(box.minX, Math.min(state.x, box.maxX));
        const closestZ = Math.max(box.minZ, Math.min(state.z, box.maxZ));
        const dx = state.x - closestX;
        const dz = state.z - closestZ;
        const distSq = dx * dx + dz * dz;

        if (distSq < r * r) {
          if (distSq > 1e-8) {
            const dist = Math.sqrt(distSq);
            const push = r - dist;
            state.x += (dx / dist) * push;
            state.z += (dz / dist) * push;
          } else {
            // Inside AABB fallback: push out along nearest face
            const penLeft = Math.abs(state.x - box.minX);
            const penRight = Math.abs(box.maxX - state.x);
            const penNorth = Math.abs(state.z - box.minZ);
            const penSouth = Math.abs(box.maxZ - state.z);
            const minPen = Math.min(penLeft, penRight, penNorth, penSouth);
            if (minPen === penLeft) state.x = box.minX - r;
            else if (minPen === penRight) state.x = box.maxX + r;
            else if (minPen === penNorth) state.z = box.minZ - r;
            else state.z = box.maxZ + r;
          }
        }
      }

      state.x = Math.max(minX, Math.min(state.x, maxX));
      state.z = Math.max(minZ, Math.min(state.z, maxZ));
    }
  }

  private static rotateTowardsAngle(current: number, target: number, maxStep: number): number {
    let diff = ((target - current + Math.PI) % (Math.PI * 2)) - Math.PI;
    if (diff < -Math.PI) diff += Math.PI * 2;
    if (Math.abs(diff) <= maxStep) return target;
    return current + Math.sign(diff) * maxStep;
  }
}
