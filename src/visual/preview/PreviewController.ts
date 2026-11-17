import type {
  ClipName,
  FxEmitRequest,
  IFxSystem,
  IPreviewController,
  Vec3Tuple
} from '../contracts-bridge';
import { AttachmentSystem } from '../attachments/AttachmentSystem';
import { ChefVisual } from '../chef/ChefVisual';
import { TrajectorySystem } from '../trajectories/TrajectorySystem';

export interface DeterministicChefPoseFrame {
  readonly timeSec: number;
  readonly positionXZ: readonly [number, number];
  readonly yawRad: number;
  readonly clipName: ClipName;
  readonly clipStartSec: number;
}

export interface DeterministicScenarioEvent {
  readonly timeSec: number;
  readonly kind: 'grip' | 'release_world' | 'release_throw' | 'chop_impact';
  readonly actorId: string;
  readonly propId: string;
  readonly targetPos?: Vec3Tuple;
  readonly arcHeight?: number;
  readonly flightDurationSec?: number;
  readonly fx?: FxEmitRequest;
}

/**
 * Pure deterministic scenario playback & `seek(t)` state reconstructor (Card T27-W, Appendix E8, V09).
 * Guarantees `seek(0.8) -> seek(0.2) -> seek(0.8)` yields bit-identical pose, attachment, trajectory,
 * and FX state without cumulative event duplication.
 */
export class PreviewController implements IPreviewController {
  public static readonly DURATION_SEC = 10.0;
  public static readonly DEFAULT_SEED = 20261116;

  private active = false;
  private playing = false;
  private playbackRate: 0.25 | 0.5 | 1.0 = 1.0;
  private currentTimeSec = 0;

  private readonly keyframes: readonly DeterministicChefPoseFrame[] = [
    // 0.00..0.55: Walk up to tomato crate / prep counter where tomato_01 sits at (-2.5, 0.80, -0.5)
    { timeSec: 0.00, positionXZ: [-2.5, 1.5], yawRad: Math.PI, clipName: 'walk', clipStartSec: 0.00 },
    // 0.55..0.80: Pickup tomato_01 (`grip` at 0.55 + 0.108 = 0.658s -> at t=0.80s tomato is HELD!)
    { timeSec: 0.55, positionXZ: [-2.5, 0.44], yawRad: Math.PI, clipName: 'pickup', clipStartSec: 0.55 },
    // 0.80..1.75: Carry walk around island to north side of chop board (-1.5, -1.42)
    { timeSec: 0.80, positionXZ: [-2.5, 0.44], yawRad: 0.45, clipName: 'carry_walk', clipStartSec: 0.80 },
    { timeSec: 1.75, positionXZ: [-1.5, -1.42], yawRad: 0.0, clipName: 'putdown', clipStartSec: 1.75 },
    // 2.00..3.28: Chop 4 cycles on work_point (-1.5, 0.84, -0.42) -> swaps whole->chopped on 3rd impact!
    { timeSec: 2.00, positionXZ: [-1.5, -1.42], yawRad: 0.0, clipName: 'chop', clipStartSec: 2.00 },
    // 3.30..3.55: Pickup chopped tomato
    { timeSec: 3.30, positionXZ: [-1.5, -1.42], yawRad: 0.0, clipName: 'pickup', clipStartSec: 3.30 },
    // 3.55..4.55: Carry chopped tomato to center gap (0.0, -0.5) facing East (+X, yaw = PI/2)
    { timeSec: 3.55, positionXZ: [-1.5, -1.42], yawRad: 1.35, clipName: 'carry_walk', clipStartSec: 3.55 },
    // 4.55..4.85: Throw chopped tomato onto Right Counter Target (+1.5, 0.80, -0.5) (`V06` Counter Throw!)
    { timeSec: 4.55, positionXZ: [0.0, -0.5], yawRad: Math.PI / 2, clipName: 'throw', clipStartSec: 4.55 },
    // 4.85..5.80: Walk to staging lettuce_01 at (+2.5, 0.80, -3.5) stand point (+2.5, -2.55)
    { timeSec: 4.85, positionXZ: [0.0, -0.5], yawRad: 0.9, clipName: 'walk', clipStartSec: 4.85 },
    { timeSec: 5.80, positionXZ: [2.5, -2.55], yawRad: Math.PI, clipName: 'pickup', clipStartSec: 5.80 },
    // 6.05..7.10: Carry walk south to (+1.5, +0.6) facing South (yaw = 0)
    { timeSec: 6.05, positionXZ: [2.5, -2.55], yawRad: 0.0, clipName: 'carry_walk', clipStartSec: 6.05 },
    // 7.10..7.40: Throw lettuce_01 onto South Floor Target (+1.5, 0.00, +2.0) (`V06` Floor Throw!)
    { timeSec: 7.10, positionXZ: [1.5, 0.6], yawRad: 0.0, clipName: 'throw', clipStartSec: 7.10 },
    // 7.40..10.00: Idle breathe
    { timeSec: 7.40, positionXZ: [1.5, 0.6], yawRad: 0.0, clipName: 'idle', clipStartSec: 7.40 }
  ];

  private readonly events: readonly DeterministicScenarioEvent[] = [
    {
      timeSec: 0.658,
      kind: 'grip',
      actorId: 'chef_1',
      propId: 'tomato_01'
    },
    {
      timeSec: 1.858,
      kind: 'release_world',
      actorId: 'chef_1',
      propId: 'tomato_01',
      targetPos: [-1.5, 0.84, -0.42]
    },
    {
      timeSec: 2.176,
      kind: 'chop_impact',
      actorId: 'chef_1',
      propId: 'tomato_01',
      targetPos: [-1.5, 0.84, -0.42],
      fx: { kind: 'chop_chips', worldPosition: [-1.5, 0.84, -0.42] }
    },
    {
      timeSec: 2.496,
      kind: 'chop_impact',
      actorId: 'chef_1',
      propId: 'tomato_01',
      targetPos: [-1.5, 0.84, -0.42],
      fx: { kind: 'chop_chips', worldPosition: [-1.5, 0.84, -0.42] }
    },
    {
      timeSec: 2.816,
      kind: 'chop_impact',
      actorId: 'chef_1',
      propId: 'tomato_01',
      targetPos: [-1.5, 0.84, -0.42],
      fx: { kind: 'chop_chips', worldPosition: [-1.5, 0.84, -0.42] }
    },
    {
      timeSec: 3.136,
      kind: 'chop_impact',
      actorId: 'chef_1',
      propId: 'tomato_01',
      targetPos: [-1.5, 0.84, -0.42],
      fx: { kind: 'chop_chips', worldPosition: [-1.5, 0.84, -0.42] }
    },
    {
      timeSec: 3.408,
      kind: 'grip',
      actorId: 'chef_1',
      propId: 'tomato_01'
    },
    {
      timeSec: 4.70,
      kind: 'release_throw',
      actorId: 'chef_1',
      propId: 'tomato_01',
      targetPos: [1.5, 0.80, -0.5],
      arcHeight: 0.85,
      flightDurationSec: 0.36,
      fx: { kind: 'throw_trail', worldPosition: [0.35, 0.62, -0.5] }
    },
    {
      timeSec: 5.908,
      kind: 'grip',
      actorId: 'chef_1',
      propId: 'lettuce_01'
    },
    {
      timeSec: 7.25,
      kind: 'release_throw',
      actorId: 'chef_1',
      propId: 'lettuce_01',
      targetPos: [1.5, 0.0, 2.0],
      arcHeight: 0.90,
      flightDurationSec: 0.38,
      fx: { kind: 'throw_trail', worldPosition: [1.5, 0.60, 0.95] }
    }
  ];

  constructor(
    private readonly getPrimaryChef: () => ChefVisual | undefined,
    private readonly attachmentSystem: AttachmentSystem,
    private readonly trajectorySystem: TrajectorySystem,
    private readonly fxSystem: IFxSystem,
    private readonly baselineSnapshotId = 'initial_scene'
  ) {}

  public setActive(active: boolean): void {
    this.active = active;
    if (active) {
      this.seek(0);
    } else {
      this.playing = false;
      this.attachmentSystem.restoreSnapshot(this.baselineSnapshotId);
      this.fxSystem.reset();
    }
  }

  public isActive(): boolean {
    return this.active;
  }

  public isPlaying(): boolean {
    return this.playing;
  }

  public getCurrentTimeSec(): number {
    return this.currentTimeSec;
  }

  public play(): void {
    this.active = true;
    this.playing = true;
  }

  public pause(): void {
    this.playing = false;
  }

  public setPlaybackRate(rate: 0.25 | 0.5 | 1.0): void {
    this.playbackRate = rate;
  }

  public update(rawDtSec: number): void {
    if (!this.active || !this.playing || rawDtSec <= 0) return;
    const clampedDt = Math.min(rawDtSec, 0.10) * this.playbackRate;
    const nextT = (this.currentTimeSec + clampedDt) % PreviewController.DURATION_SEC;
    this.seek(nextT);
  }

  public reset(): void {
    this.playing = false;
    this.seek(0);
  }

  /**
   * Pure deterministic reconstruction at `timeSec` (0.8s -> 0.2s -> 0.8s bit-identical).
   */
  public seek(timeSec: number): void {
    const t = Math.max(0, Math.min(PreviewController.DURATION_SEC, timeSec));
    this.currentTimeSec = t;

    const chef = this.getPrimaryChef();
    if (!chef) return;

    // 1. Restore initial clean world snapshot
    this.attachmentSystem.restoreSnapshot(this.baselineSnapshotId);
    this.trajectorySystem.reset();

    // 2. Evaluate Chef transform & clip pose at `t`
    let activeIdx = 0;
    for (let i = 0; i < this.keyframes.length; i++) {
      if (this.keyframes[i].timeSec <= t + 1e-7) {
        activeIdx = i;
      } else {
        break;
      }
    }

    const kf = this.keyframes[activeIdx];
    const nextKf = this.keyframes[activeIdx + 1];

    let posX = kf.positionXZ[0];
    let posZ = kf.positionXZ[1];
    if (
      nextKf &&
      (kf.clipName === 'walk' || kf.clipName === 'carry_walk') &&
      nextKf.timeSec > kf.timeSec
    ) {
      const alpha = Math.min(1, Math.max(0, (t - kf.timeSec) / (nextKf.timeSec - kf.timeSec)));
      posX = kf.positionXZ[0] + (nextKf.positionXZ[0] - kf.positionXZ[0]) * alpha;
      posZ = kf.positionXZ[1] + (nextKf.positionXZ[1] - kf.positionXZ[1]) * alpha;
    }

    chef.actorRoot.position.set(posX, 0, posZ);
    chef.actorRoot.rotation.set(0, kf.yawRad, 0);
    // Keep knife visually attached to hand_r_socket during chop segment!
    if (kf.clipName === 'chop') {
      this.attachmentSystem.grip(chef.actorId, 'knife_01', 'hand_r_socket');
    }
    chef.setDeterministicPose(kf.clipName, Math.max(0, t - kf.clipStartSec));

    // 3. Deterministically replay discrete prop state transitions <= t
    const fxHistory: (FxEmitRequest & { emitTimeSec: number })[] = [];

    for (const ev of this.events) {
      if (ev.timeSec > t + 1e-7) break;

      if (ev.fx) {
        fxHistory.push({ ...ev.fx, emitTimeSec: ev.timeSec });
      }

      if (ev.kind === 'grip') {
        this.attachmentSystem.grip(ev.actorId, ev.propId, 'carry_socket');
      } else if (ev.kind === 'release_world' && ev.targetPos) {
        this.attachmentSystem.releaseToWorld(ev.propId, ev.targetPos, [0, 0, 0, 1]);
      } else if (ev.kind === 'chop_impact' && ev.targetPos) {
        this.attachmentSystem.applyChopImpactAt(ev.targetPos, 3);
      } else if (ev.kind === 'release_throw' && ev.targetPos) {
        const flightDur = ev.flightDurationSec ?? 0.36;
        const elapsedSinceLaunch = t - ev.timeSec;
        const startPos: Vec3Tuple = ev.fx ? ev.fx.worldPosition : [posX, 0.60, posZ];

        if (elapsedSinceLaunch >= flightDur - 1e-7) {
          this.attachmentSystem.releaseToWorld(ev.propId, ev.targetPos, [0, 0, 0, 1]);
          fxHistory.push({
            kind: 'landing_impact',
            worldPosition: ev.targetPos,
            emitTimeSec: ev.timeSec + flightDur
          });
        } else {
          this.attachmentSystem.releaseToTrajectory({
            propId: ev.propId,
            startPosition: startPos,
            startQuaternion: [0, 0, 0, 1],
            targetPosition: ev.targetPos,
            targetQuaternion: [0, 0, 0, 1],
            arcHeight: ev.arcHeight ?? 0.85,
            durationSec: flightDur,
            initialElapsedSec: elapsedSinceLaunch
          });
        }
      }
    }

    // 4. Deterministically reconstruct FX pool at `t`
    this.fxSystem.reconstructForSeek({
      timeSec: t,
      seed: PreviewController.DEFAULT_SEED,
      emittedEvents: fxHistory
    });
  }
}
