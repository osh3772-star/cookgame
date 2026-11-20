import * as THREE from 'three';
import type {
  QuatTuple,
  TrajectoryLaunchParams,
  Vec3Tuple
} from '../contracts-bridge';

interface ActiveArc {
  readonly propId: string;
  readonly object3d: THREE.Object3D;
  readonly restOffsetPos: THREE.Vector3;
  readonly startPos: THREE.Vector3;
  readonly targetSurfacePos: THREE.Vector3;
  readonly startQuat: THREE.Quaternion;
  readonly targetQuat: THREE.Quaternion;
  readonly yPeak: number;
  readonly dyUp: number;
  readonly dyDown: number;
  readonly sApex: number;
  readonly durationSec: number;
  elapsedSec: number;
}

export interface TrajectoryLandingResult {
  readonly propId: string;
  readonly landingSurfacePosition: Vec3Tuple;
  readonly landingQuaternion: QuatTuple;
}

/**
 * Deterministic closed-form parabolic arc system (Card T20, V06).
 * Continues flying independently even if the throwing chef cancels or starts moving after release.
 */
export class TrajectorySystem {
  private readonly activeArcs = new Map<string, ActiveArc>();

  public static evaluateParabolaPoint(
    startPos: Vec3Tuple,
    targetPos: Vec3Tuple,
    arcHeight: number,
    sNormalized: number
  ): Vec3Tuple {
    const s = Math.min(1, Math.max(0, sNormalized));
    const x = startPos[0] + (targetPos[0] - startPos[0]) * s;
    const z = startPos[2] + (targetPos[2] - startPos[2]) * s;

    const hArc = Math.max(0.15, arcHeight);
    const yPeak = Math.max(startPos[1], targetPos[1]) + hArc;
    const dyUp = Math.max(1e-5, yPeak - startPos[1]);
    const dyDown = Math.max(1e-5, yPeak - targetPos[1]);
    const sApex = Math.sqrt(dyUp) / (Math.sqrt(dyUp) + Math.sqrt(dyDown));

    let y: number;
    if (s <= sApex) {
      const ratio = (sApex - s) / Math.max(1e-5, sApex);
      y = yPeak - dyUp * ratio * ratio;
    } else {
      const ratio = (s - sApex) / Math.max(1e-5, 1 - sApex);
      y = yPeak - dyDown * ratio * ratio;
    }

    return [x, y, z];
  }

  public launch(
    params: TrajectoryLaunchParams,
    object3d: THREE.Object3D,
    restAnchorLocalPos: Vec3Tuple
  ): void {
    const hArc = Math.max(0.15, params.arcHeight);
    const y0 = params.startPosition[1];
    const y1 = params.targetPosition[1] - restAnchorLocalPos[1];
    const yPeak = Math.max(y0, y1) + hArc;
    const dyUp = Math.max(1e-5, yPeak - y0);
    const dyDown = Math.max(1e-5, yPeak - y1);
    const sApex = Math.sqrt(dyUp) / (Math.sqrt(dyUp) + Math.sqrt(dyDown));

    const arc: ActiveArc = {
      propId: params.propId,
      object3d,
      restOffsetPos: new THREE.Vector3(...restAnchorLocalPos),
      startPos: new THREE.Vector3(...params.startPosition),
      targetSurfacePos: new THREE.Vector3(...params.targetPosition),
      startQuat: new THREE.Quaternion(...params.startQuaternion),
      targetQuat: new THREE.Quaternion(...params.targetQuaternion),
      yPeak,
      dyUp,
      dyDown,
      sApex,
      durationSec: Math.max(0.05, params.durationSec),
      elapsedSec: 0
    };

    this.activeArcs.set(params.propId, arc);
    this.applyArcPose(arc, 0);

    if (params.initialElapsedSec && params.initialElapsedSec > 0) {
      this.advanceSingle(arc, params.initialElapsedSec);
    }
  }

  public isFlying(propId: string): boolean {
    return this.activeArcs.has(propId);
  }

  public update(dtSec: number): TrajectoryLandingResult[] {
    if (dtSec <= 0 || this.activeArcs.size === 0) return [];

    const landings: TrajectoryLandingResult[] = [];
    for (const [propId, arc] of this.activeArcs) {
      const landed = this.advanceSingle(arc, dtSec);
      if (landed) {
        this.activeArcs.delete(propId);
        landings.push({
          propId,
          landingSurfacePosition: [
            arc.targetSurfacePos.x,
            arc.targetSurfacePos.y,
            arc.targetSurfacePos.z
          ],
          landingQuaternion: [
            arc.targetQuat.x,
            arc.targetQuat.y,
            arc.targetQuat.z,
            arc.targetQuat.w
          ]
        });
      }
    }
    return landings;
  }

  public cancelFlightOnlyForReset(propId: string): void {
    this.activeArcs.delete(propId);
  }

  public reset(): void {
    this.activeArcs.clear();
  }

  private advanceSingle(arc: ActiveArc, dtSec: number): boolean {
    arc.elapsedSec += dtSec;
    const s = Math.min(1, Math.max(0, arc.elapsedSec / arc.durationSec));
    this.applyArcPose(arc, s);
    return arc.elapsedSec >= arc.durationSec - 1e-7;
  }

  private applyArcPose(arc: ActiveArc, s: number): void {
    const endRootY = arc.targetSurfacePos.y - arc.restOffsetPos.y;
    const pos = TrajectorySystem.evaluateParabolaPoint(
      [arc.startPos.x, arc.startPos.y, arc.startPos.z],
      [arc.targetSurfacePos.x, endRootY, arc.targetSurfacePos.z],
      arc.yPeak - Math.max(arc.startPos.y, endRootY),
      s
    );
    arc.object3d.position.set(pos[0], pos[1], pos[2]);
    arc.object3d.quaternion.slerpQuaternions(arc.startQuat, arc.targetQuat, s);
    // Spin visual polish around Y without altering landing orientation at s=1
    const spinAngle = Math.sin(s * Math.PI) * 0.65;
    if (spinAngle > 1e-4 && s < 1) {
      const spinQ = new THREE.Quaternion().setFromAxisAngle(
        new THREE.Vector3(0, 1, 0),
        spinAngle
      );
      arc.object3d.quaternion.multiply(spinQ);
    }
    arc.object3d.updateMatrixWorld(true);
  }
}
