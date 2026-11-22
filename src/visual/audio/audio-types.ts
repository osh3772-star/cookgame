/**
 * Stable audio contract shared by the game code, the cue manifest and the Web Audio runtime.
 *
 * The design source is `Overcooked2_Audio_Production_Design_KO.md` chapters 16, 19 and 20.
 * Game code calls a stable `audioEventId`; the runtime chooses files, buses, voices and loops.
 */

export type AudioBus =
  | 'UI'
  | 'WORLD'
  | 'MACHINES'
  | 'ALERT'
  | 'AMBIENCE'
  | 'MUSIC'
  | 'VOICE';

export type AudioCueMode = 'ONE_SHOT' | 'LOOP';

export interface AudioLoopBounds {
  readonly startSec: number;
  readonly endSec: number;
}

export interface AudioVariantDescriptor {
  readonly variantId: string;
  readonly uri: string;
  readonly sha256?: string;
  readonly durationSec: number;
  readonly channels: number;
  readonly sampleRate: number;
  readonly peakDbfs?: number;
  readonly loop: AudioLoopBounds | null;
}

export interface AudioCueDescriptor {
  readonly cueId: string;
  readonly bus: AudioBus;
  readonly mode: AudioCueMode;
  readonly gainDb: number;
  readonly variants: readonly AudioVariantDescriptor[];
}

export interface AudioManifest {
  readonly schemaVersion: string;
  readonly generatedAt?: string;
  readonly generator?: string;
  readonly sampleRate: number;
  readonly bitDepth: number;
  readonly channels: number;
  readonly cues: Readonly<Record<string, AudioCueDescriptor>>;
}

export interface AudioPlayOptions {
  /** Unique id of the confirmed game event. Replays of the same event are skipped. */
  readonly eventId?: string;
  /** Groups a predicted sound with its confirmed result (design doc 18.2). */
  readonly correlationId?: string;
  /** Entity that owns the sound (pot, board, plate...). Used for loop keys and cooldowns. */
  readonly entityId?: string;
  readonly actorId?: string;
  readonly gainDb?: number;
  readonly playbackRate?: number;
  /** -1..+1 screen-space pan. UI and alerts stay centred. */
  readonly pan?: number;
  /** 0..1 load factor for machines. Never changes the pitch. */
  readonly intensity01?: number;
  readonly priority?: number;
  readonly seed?: number;
  readonly fadeInSec?: number;
  readonly bypassDedup?: boolean;
  readonly bypassCooldown?: boolean;
}

export interface AudioPatternOptions extends AudioPlayOptions {
  /** Seconds between pattern pulses. */
  readonly intervalSec: number;
  readonly initialDelaySec?: number;
  /** Hard stop after N pulses; omit for a state-driven pattern. */
  readonly maxPulses?: number;
}

export interface AudioDiagnosticsSnapshot {
  readonly manifest: 'idle' | 'loading' | 'ready' | 'missing';
  readonly contextState: string;
  readonly unlocked: boolean;
  readonly muted: boolean;
  readonly activeVoices: number;
  readonly activeLoops: number;
  readonly activePatterns: number;
  readonly decodedBuffers: number;
  readonly played: number;
  readonly skipped: number;
  readonly deduped: number;
  readonly failed: number;
  readonly lastError: string | null;
}

export interface AudioBusMix {
  readonly UI: number;
  readonly WORLD: number;
  readonly MACHINES: number;
  readonly ALERT: number;
  readonly AMBIENCE: number;
  readonly MUSIC: number;
  readonly VOICE: number;
}

/**
 * Initial relative bus trim in dB. These are starting points from design doc 19.2, not a
 * broadcast loudness standard. Cue gains in the manifest are applied on top of these.
 */
export const AUDIO_BUS_GAIN_DB: AudioBusMix = {
  UI: -2,
  WORLD: 0,
  MACHINES: -6,
  ALERT: 1,
  AMBIENCE: -18,
  MUSIC: -8,
  VOICE: -4
};

/** Playback priority from design doc 20.2 (0..100). Production order P0/P1/P2 is separate. */
export const AUDIO_CUE_PRIORITY: Readonly<Record<string, number>> = {
  'round.time_up': 100,
  'round.go': 95,
  'cook.warning': 90,
  'order.expired': 90,
  'fire.ignite': 88,
  'order.deliver_success': 80,
  'order.deliver_reject': 80,
  'result.success': 80,
  'result.failure': 80,
  'result.star': 75,
  'round.time_warning': 85,
  'round.countdown': 70,
  'cook.ready': 70,
  'ui.confirm': 60,
  'ui.invalid': 60,
  'ui.click': 60,
  'ui.back': 60,
  'ui.hover': 55,
  'station.chop_crisp': 50,
  'station.chop_wet': 50,
  'station.chop_soft': 50,
  'station.chop_complete': 52,
  'ingredient.pickup': 45,
  'ingredient.place': 45,
  'plate.place': 45,
  'plate.pickup': 45,
  'player.step': 25,
  'player.dash': 40
};

export const AUDIO_DEFAULT_PRIORITY = 50;

/** Cues whose pitch is part of their meaning; they never receive a random playback rate. */
export const AUDIO_PITCH_LOCKED_CUES: ReadonlySet<string> = new Set([
  'ui.confirm',
  'ui.back',
  'ui.invalid',
  'cook.ready',
  'cook.warning',
  'order.deliver_success',
  'order.deliver_reject',
  'order.expired',
  'round.countdown',
  'round.go',
  'round.time_warning',
  'round.time_up',
  'result.star',
  'result.success',
  'result.failure'
]);

export const AUDIO_LEGACY_CUE_EVENT: Readonly<Record<string, string>> = {
  pickup: 'ingredient.pickup',
  chop: 'station.chop_complete',
  serve: 'order.deliver_success',
  reject: 'order.deliver_reject',
  round_end: 'round.time_up'
};
