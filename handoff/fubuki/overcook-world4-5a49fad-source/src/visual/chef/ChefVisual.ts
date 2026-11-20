import * as THREE from 'three';
import type {
  ClipEventTable,
  ClipName,
  DispatchedActionEvent,
  SocketName
} from '../contracts-bridge';
import {
  ActionEventDispatcher,
  type ActiveRunEventState
} from '../timeline/ActionEventDispatcher';
import { SecondaryMotion } from './SecondaryMotion';

const LOCOMOTION_CLIPS: ReadonlySet<ClipName> = new Set([
  'idle',
  'walk',
  'carry_idle',
  'carry_walk'
]);

/**
 * Per-chef animation controller, runId tracker, socket accessor, and sub-frame event evaluator
 * (Cards T10, T11, B8.2, B8.3, E6, E7).
 */
export class ChefVisual {
  public readonly mixer: THREE.AnimationMixer;
  public readonly secondaryMotion: SecondaryMotion;

  private readonly actions = new Map<ClipName, THREE.AnimationAction>();
  private readonly sockets = new Map<SocketName, THREE.Object3D>();
  private readonly forwardGizmo: THREE.Object3D | null;

  private currentClip: ClipName = 'idle';
  private activeAction: THREE.AnimationAction | null = null;
  private activeRunId = 0;
  private runState: ActiveRunEventState | null = null;
  private gripOccurredInCurrentRun = false;
  private releaseOccurredInCurrentRun = false;

  private readonly posScratch = new THREE.Vector3();
  private readonly quatScratch = new THREE.Quaternion();

  constructor(
    public readonly actorId: string,
    public readonly actorRoot: THREE.Group,
    public readonly rigRoot: THREE.Object3D,
    clips: readonly THREE.AnimationClip[],
    private readonly eventTable: ClipEventTable,
    private readonly dispatcher: ActionEventDispatcher
  ) {
    this.mixer = new THREE.AnimationMixer(rigRoot);

    for (const clip of clips) {
      const name = clip.name as ClipName;
      const action = this.mixer.clipAction(clip);
      const meta = this.eventTable.clips[name];
      if (meta && !meta.loop) {
        action.setLoop(THREE.LoopOnce, 1);
        action.clampWhenFinished = true;
      } else {
        action.setLoop(THREE.LoopRepeat, Infinity);
        action.clampWhenFinished = false;
      }
      this.actions.set(name, action);
    }

    for (const sockName of ['hand_r_socket', 'carry_socket', 'hat_pivot'] as const) {
      const sock = rigRoot.getObjectByName(sockName);
      if (sock) {
        this.sockets.set(sockName, sock);
      }
    }

    this.forwardGizmo = rigRoot.getObjectByName('forward_arrow_gizmo') ?? null;
    if (this.forwardGizmo) {
      this.forwardGizmo.visible = false;
    }

    this.secondaryMotion = new SecondaryMotion(this.sockets.get('hat_pivot') ?? null);
    this.transitionTo('idle', 0);
  }

  public getCurrentClip(): ClipName {
    return this.currentClip;
  }

  public getActiveRunId(): number {
    return this.activeRunId;
  }

  public isPlayingOneShotAction(): boolean {
    return !LOCOMOTION_CLIPS.has(this.currentClip);
  }

  public hasGripOccurredInRun(): boolean {
    return this.gripOccurredInCurrentRun;
  }

  public hasReleaseOccurredInRun(): boolean {
    return this.releaseOccurredInCurrentRun;
  }

  public getSocket(name: SocketName): THREE.Object3D | undefined {
    return this.sockets.get(name);
  }

  public setForwardGizmoVisible(visible: boolean): void {
    if (this.forwardGizmo) {
      this.forwardGizmo.visible = visible;
    }
  }

  /**
   * Updates base locomotion (`idle`, `walk`, `carry_idle`, `carry_walk`) without interrupting
   * an active non-locomotion action unless `force` is set.
   */
  public setLocomotion(isMoving: boolean, isCarrying: boolean, moveSpeedRatio = 1.0, force = false): void {
    if (!force && !LOCOMOTION_CLIPS.has(this.currentClip) && this.currentClip !== 'chop') {
      return;
    }
    if (!force && this.currentClip === 'chop') {
      return;
    }

    const desired: ClipName = isCarrying
      ? isMoving
        ? 'carry_walk'
        : 'carry_idle'
      : isMoving
        ? 'walk'
        : 'idle';

    if (this.currentClip !== desired) {
      this.transitionTo(desired, 0.10);
    }

    if (this.activeAction && (desired === 'walk' || desired === 'carry_walk')) {
      this.activeAction.timeScale = THREE.MathUtils.clamp(moveSpeedRatio, 0.65, 1.35);
    } else if (this.activeAction) {
      this.activeAction.timeScale = 1.0;
    }
  }

  /**
   * Starts an interactive action (`pickup`, `putdown`, `chop`, `throw`, or explicit clip from DevPanel).
   */
  public playAction(clipName: ClipName, crossfadeSec = 0.08): number {
    return this.transitionTo(clipName, crossfadeSec);
  }

  /**
   * Cancels the current action run, invalidating any remaining unfired events of that runId
   * and returning cleanly to locomotion matching `isCarrying` & `isMoving` (E7).
   */
  public cancelAction(isMoving: boolean, isCarrying: boolean): {
    cancelledClip: ClipName;
    gripOccurred: boolean;
    releaseOccurred: boolean;
  } {
    const prevClip = this.currentClip;
    const gripOccurred = this.gripOccurredInCurrentRun;
    const releaseOccurred = this.releaseOccurredInCurrentRun;
    this.setLocomotion(isMoving, isCarrying, 1.0, true);
    return {
      cancelledClip: prevClip,
      gripOccurred,
      releaseOccurred
    };
  }

  /**
   * Advances mixer & evaluates any crossed normalized events at their EXACT sub-frame timestamps
   * so socket world positions match the exact contact/release pose even at low FPS (E6, V09).
   */
  public stepAndEvaluateEvents(
    scaledDtSec: number,
    onEventImmediate?: (ev: DispatchedActionEvent) => void
  ): DispatchedActionEvent[] {
    if (scaledDtSec <= 0 || !this.runState) {
      return [];
    }

    const timeScale = this.activeAction ? this.activeAction.timeScale : 1.0;
    const effectiveClipDt = scaledDtSec * timeScale;
    const cursorBefore = this.runState.runElapsedSec;

    const pending = this.dispatcher.collectCrossedEvents(this.runState, effectiveClipDt);
    if (pending.length === 0) {
      this.mixer.update(scaledDtSec);
      return [];
    }

    const dispatched: DispatchedActionEvent[] = [];
    let clipTimeCursor = cursorBefore;

    for (const item of pending) {
      const subClipDelta = Math.max(0, item.triggerRunTimeSec - clipTimeCursor);
      const subMixerDelta = timeScale > 1e-6 ? subClipDelta / timeScale : 0;
      if (subMixerDelta > 0) {
        this.mixer.update(subMixerDelta);
      }
      clipTimeCursor = item.triggerRunTimeSec;

      this.actorRoot.updateMatrixWorld(true);

      if (item.event.kind === 'grip') this.gripOccurredInCurrentRun = true;
      if (item.event.kind === 'release') this.releaseOccurredInCurrentRun = true;

      const targetSocketName: SocketName =
        item.event.socketTarget ??
        (item.clipName === 'chop' ? 'hand_r_socket' : 'carry_socket');
      const sockObj = this.sockets.get(targetSocketName) ?? this.actorRoot;
      sockObj.getWorldPosition(this.posScratch);
      sockObj.getWorldQuaternion(this.quatScratch);

      const remainingRealSec =
        timeScale > 1e-6 ? item.remainingFrameSec / timeScale : item.remainingFrameSec;

      const evObj: DispatchedActionEvent = {
        dedupeKey: item.dedupeKey,
        actorId: this.actorId,
        runId: item.runId,
        cycle: item.cycle,
        clipName: item.clipName,
        event: item.event,
        worldPosition: [this.posScratch.x, this.posScratch.y, this.posScratch.z],
        worldQuaternion: [
          this.quatScratch.x,
          this.quatScratch.y,
          this.quatScratch.z,
          this.quatScratch.w
        ],
        remainingFrameSec: remainingRealSec
      };

      dispatched.push(evObj);
      if (onEventImmediate) {
        onEventImmediate(evObj);
      }
    }

    const leftoverClipTime = Math.max(0, cursorBefore + effectiveClipDt - clipTimeCursor);
    const leftoverMixerSec = timeScale > 1e-6 ? leftoverClipTime / timeScale : 0;
    if (leftoverMixerSec > 0) {
      this.mixer.update(leftoverMixerSec);
    }

    return dispatched;
  }

  /**
   * Used exclusively by PreviewController.seek(t) for pure state reconstruction without side effects.
   */
  public setDeterministicPose(clipName: ClipName, localClipTimeSec: number): void {
    this.mixer.stopAllAction();
    const action = this.actions.get(clipName);
    if (!action) return;
    this.currentClip = clipName;
    this.activeAction = action;
    action.reset();
    action.setEffectiveWeight(1);
    action.setEffectiveTimeScale(1);
    action.play();
    const meta = this.eventTable.clips[clipName];
    const dur = meta?.durationSec ?? action.getClip().duration;
    const clampedT = meta?.loop
      ? ((localClipTimeSec % dur) + dur) % dur
      : Math.min(Math.max(0, localClipTimeSec), dur);
    this.mixer.setTime(clampedT);
    this.secondaryMotion.reset();
    this.actorRoot.updateMatrixWorld(true);
  }

  public dispose(): void {
    this.dispatcher.clearActorHistory(this.actorId);
    this.mixer.stopAllAction();
    this.mixer.uncacheRoot(this.rigRoot);
  }

  private transitionTo(clipName: ClipName, crossfadeSec: number): number {
    const nextAction = this.actions.get(clipName);
    if (!nextAction) {
      throw new Error(`ChefVisual(${this.actorId}): missing required clip '${clipName}'`);
    }

    this.activeRunId += 1;
    this.gripOccurredInCurrentRun = false;
    this.releaseOccurredInCurrentRun = false;

    const prevAction = this.activeAction;
    this.currentClip = clipName;
    this.activeAction = nextAction;

    nextAction.enabled = true;
    nextAction.reset();
    nextAction.setEffectiveTimeScale(1);
    nextAction.setEffectiveWeight(1);
    nextAction.play();

    if (prevAction && prevAction !== nextAction) {
      if (crossfadeSec > 0) {
        prevAction.crossFadeTo(nextAction, crossfadeSec, false);
      } else {
        prevAction.stop();
      }
    }

    const meta = this.eventTable.clips[clipName];
    this.runState = {
      actorId: this.actorId,
      runId: this.activeRunId,
      clipName,
      loop: meta?.loop ?? true,
      durationSec: meta?.durationSec ?? nextAction.getClip().duration,
      events: meta?.events ?? [],
      runElapsedSec: 0
    };

    return this.activeRunId;
  }
}
