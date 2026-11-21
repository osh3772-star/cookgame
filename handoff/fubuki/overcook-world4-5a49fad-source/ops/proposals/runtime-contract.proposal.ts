/**
 *PROVISIONAL PROPOSAL for `contracts/runtime-contract.ts`
 * Submitted by: Gemini (Antigravity) — Lead D & Lead W
 * Target Approver: O — Orchestrator (Card T03)
 *
 * NOTE: Per v0.3.md Section A5.4 & A7.3, only O writes to `contracts/`.
 * Once ratified by O, copy/promote this file to `contracts/runtime-contract.ts`.
 */

export type Vec3Tuple = readonly [number, number, number];
export type QuatTuple = readonly [number, number, number, number]; // [x, y, z, w]

export type ChefColorVariant = 'blue' | 'red' | 'yellow' | 'green';

export type ClipName =
  | 'idle'
  | 'walk'
  | 'carry_idle'
  | 'carry_walk'
  | 'pickup'
  | 'putdown'
  | 'chop'
  | 'throw';

export type SocketName = 'hand_r_socket' | 'carry_socket' | 'hat_pivot';
export type SurfaceAnchorName = 'counter_surface' | 'work_point';

export type ActionEventKind = 'grip' | 'release' | 'impact' | 'finish' | 'footstep';

export type PropVisualState = 'world' | 'held' | 'trajectory';

export type FxKind =
  | 'pot_steam'
  | 'walk_dust'
  | 'chop_chips'
  | 'throw_trail'
  | 'landing_impact';

export type QualityTier = 'high' | 'low';

export interface NormalizedClipEvent {
  readonly eventId: string;
  readonly kind: ActionEventKind;
  /** Normalized clip position in [0, 1]. 0 = clip start, 1 = clip end. */
  readonly normalizedTime: number;
  readonly socketTarget?: 'hand_r_socket' | 'carry_socket';
  readonly fxKind?: FxKind;
}

export interface ClipEventTable {
  readonly schemaVersion: '1.0';
  readonly assetSetId: string;
  readonly targetChefGlbSha256: string;
  readonly referenceStatus: 'MEASURED' | 'UNMEASURED' | 'PROVISIONAL';
  readonly clips: Readonly<Record<ClipName, {
    readonly loop: boolean;
    readonly durationSec: number;
    readonly events: readonly NormalizedClipEvent[];
  }>>;
}

export interface DispatchedActionEvent {
  readonly dedupeKey: string; // `${actorId}:${runId}:${cycle}:${eventId}`
  readonly actorId: string;
  readonly runId: number;
  readonly cycle: number;
  readonly clipName: ClipName;
  readonly event: NormalizedClipEvent;
  /** Exact evaluated world position of relevant socket/root at the event timestamp. */
  readonly worldPosition: Vec3Tuple;
  readonly worldQuaternion: QuatTuple;
  /** Remaining frame time (seconds) after the event timestamp within the current tick. */
  readonly remainingFrameSec: number;
}

export interface AssetFileEntry {
  readonly path: string;
  readonly sha256: string;
  readonly role: 'chef_glb' | 'kitchen_glb' | 'props_glb' | 'clip_events' | 'environment_manifest' | 'prop_manifest' | 'fx_presets' | 'look_config';
}

export interface AssetSetManifest {
  readonly assetSetId: string;
  readonly schemaVersion: '1.0';
  readonly isProxy: boolean;
  readonly rigSignature: string;
  readonly geometryHash: string;
  readonly socketSignature: string;
  readonly environmentSpecRev: string;
  readonly files: readonly AssetFileEntry[];
}

export interface PropAnchorSpec {
  readonly propId: string;
  readonly category: 'tool' | 'vessel' | 'ingredient_whole' | 'ingredient_chopped' | 'crate';
  readonly defaultSocket: 'hand_r_socket' | 'carry_socket';
  readonly gripAnchor: {
    readonly position: Vec3Tuple;
    readonly quaternion: QuatTuple;
  };
  readonly restAnchor: {
    readonly position: Vec3Tuple;
    readonly quaternion: QuatTuple;
  };
  /** Optional pairing for chop state swap without mesh slicing (B9.2). */
  readonly choppedVariantPropId?: string;
}

export interface TrajectoryLaunchParams {
  readonly propId: string;
  readonly startPosition: Vec3Tuple;
  readonly startQuaternion: QuatTuple;
  readonly targetPosition: Vec3Tuple;
  readonly targetQuaternion: QuatTuple;
  readonly arcHeight: number;
  readonly durationSec: number;
  /** Initial elapsed time carried over from sub-frame release evaluation. */
  readonly initialElapsedSec?: number;
}

/**
 * Cross-team boundary contract between W (`SceneHost`) and M (`src/visual/fx/`).
 * M owns the implementation inside `src/visual/fx/`; W invokes it exclusively via `IFxSystem`.
 */
export interface FxEmitRequest {
  readonly kind: FxKind;
  readonly worldPosition: Vec3Tuple;
  readonly worldDirection?: Vec3Tuple;
  readonly sourceId?: string; // e.g., actorId, propId, or stationId ('north_pot_01')
  readonly intensity?: number;
}

export interface FxDeterministicSnapshot {
  readonly timeSec: number;
  readonly seed: number;
  readonly emittedEvents: readonly (FxEmitRequest & { readonly emitTimeSec: number })[];
}

export interface IFxSystem {
  emit(request: FxEmitRequest): void;
  update(dtSec: number): void;
  setEnabled(enabled: boolean): void;
  setQualityTier(tier: QualityTier): void;
  /** Reconstructs exact particle/effect state for QA `PreviewController.seek(t)` without cumulative leaks. */
  reconstructForSeek(snapshot: FxDeterministicSnapshot): void;
  reset(): void;
  dispose(): void;
  getActiveParticleCount(): number;
}

export interface IAttachmentSystem {
  grip(actorId: string, propId: string, socket: 'hand_r_socket' | 'carry_socket'): void;
  releaseToWorld(propId: string, surfacePosition: Vec3Tuple, surfaceQuaternion: QuatTuple): void;
  releaseToTrajectory(params: TrajectoryLaunchParams): void;
  handleActionCancel(actorId: string, activeClip: ClipName, gripOccurred: boolean, releaseOccurred: boolean): void;
  getPropState(propId: string): PropVisualState;
  restoreSnapshot(snapshotId: string): void;
}

export interface IPreviewController {
  play(): void;
  pause(): void;
  setPlaybackRate(rate: 0.25 | 0.5 | 1.0): void;
  /** Deterministic state reconstruction: 0.8s -> 0.2s -> 0.8s must produce identical pose, props, and FX. */
  seek(timeSec: number): void;
  reset(): void;
}

export interface ISceneHost {
  start(): void;
  resize(widthCssPx: number, heightCssPx: number): void;
  setChefCount(count: 1 | 4): void;
  dispose(): void; // Must be idempotent (safe on repeated calls, V12)
}
