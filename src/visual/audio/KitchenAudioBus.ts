/**
 * Page-level Web Audio runtime for the kitchen game.
 *
 * Game code never names a file. It calls a stable event id such as `station.chop_crisp` and this
 * class resolves the cue manifest, picks a variant, enforces dedup/cooldowns, manages loops and
 * patterns, and keeps a bounded SFX voice budget. When the generated asset set is absent (fresh
 * checkout, fetch blocked, headless test), a small oscillator fallback keeps the five original
 * cues working.
 *
 * Design source: `Overcooked2_Audio_Production_Design_KO.md` chapters 16, 19 and 20.
 */

import {
  AUDIO_BUS_GAIN_DB,
  AUDIO_LEGACY_CUE_EVENT,
  type AudioBus,
  type AudioCueDescriptor,
  type AudioDiagnosticsSnapshot,
  type AudioManifest,
  type AudioPatternOptions,
  type AudioPlayOptions,
  type AudioVariantDescriptor
} from './audio-types';
import {
  MIN_GAIN,
  clamp,
  cooldownKeyFor,
  cooldownMsFor,
  createDedupCache,
  dbToLinear,
  dedupKeyFor,
  intensityGain,
  isValidManifestShape,
  markDedup,
  nextVariantIndex,
  pickVoiceToSteal,
  playbackRateForCue,
  priorityForCue
} from './audio-logic';

/** Legacy five-cue API kept for existing engine hooks and tests. */
export type KitchenAudioCue = 'pickup' | 'chop' | 'serve' | 'reject' | 'round_end';

const DEFAULT_VOLUME = 0.7;
const MAX_SFX_VOICES = 32;
const MAX_PATTERN_PULSES = 64;
const MANIFEST_URL = '/assets/audio/metadata/audio_manifest.json';
const EXTENDED_MANIFEST_URL = '/assets/audio/metadata/extended_audio_manifest.json';
const BGM_MANIFEST_URL = '/assets/audio/metadata/bgm_manifest.json';
const BGM_THEMES_MANIFEST_URL = '/assets/audio/metadata/bgm_themes_manifest.json';
const BGM_URGENT_MANIFEST_URL = '/assets/audio/metadata/bgm_urgent_manifest.json';
const MAX_PENDING_EVENTS = 8;
const PENDING_EVENT_TTL_MS = 2000;
const MUSIC_TRACK_ALIAS: Readonly<Record<string, string>> = {
  'music.kitchen.normal': 'bgm.kitchen_base',
  'music.kitchen.hurry': 'bgm.kitchen_hurry',
  'music.menu': 'bgm.menu',
  'music.worldmap': 'bgm.worldmap'
};
const PRELOAD_CUES = [
  'ui.hover',
  'ui.click',
  'ui.confirm',
  'ingredient.pickup',
  'plate.place',
  'station.chop_crisp'
] as const;

interface AudioContextConstructor {
  new (): AudioContext;
}

interface AudioContextGlobal {
  readonly AudioContext?: AudioContextConstructor;
  readonly webkitAudioContext?: AudioContextConstructor;
}

interface ActiveVoice {
  readonly source: AudioScheduledSourceNode;
  readonly gain: GainNode;
  readonly panner: StereoPannerNode | null;
  readonly cueId: string;
  readonly bus: AudioBus;
  readonly priority: number;
  readonly startedAt: number;
  stopped: boolean;
  cleaned: boolean;
}

interface LoopHandle {
  readonly loopKey: string;
  readonly cueId: string;
  readonly source: AudioBufferSourceNode;
  readonly gain: GainNode;
  readonly panner: StereoPannerNode | null;
  readonly generation: number;
  stopped: boolean;
}

interface PendingLoop {
  readonly cueId: string;
  readonly options: AudioPlayOptions;
}

/** One-shot fired before the context unlocked; replayed (briefly) once unlock completes. */
interface PendingEvent {
  readonly cueId: string;
  readonly options: AudioPlayOptions;
  readonly queuedAtMs: number;
}

interface PatternHandle {
  readonly patternKey: string;
  readonly cueId: string;
  readonly options: AudioPatternOptions;
  timer: ReturnType<typeof setTimeout> | null;
  pulses: number;
  stopped: boolean;
}

interface MusicHandle {
  readonly trackId: string;
  readonly source: AudioBufferSourceNode;
  readonly gain: GainNode;
}

interface NoteSpec {
  readonly frequency: number;
  readonly startOffset: number;
  readonly duration: number;
  readonly gain: number;
  readonly type: OscillatorType;
  readonly endFrequency?: number;
  readonly attack?: number;
}

const FALLBACK_SPECS: Readonly<Record<string, readonly NoteSpec[]>> = {
  'ui.hover': [{ frequency: 880, startOffset: 0, duration: 0.03, gain: 0.05, type: 'triangle', attack: 0.004 }],
  'ui.click': [
    { frequency: 520, startOffset: 0, duration: 0.05, gain: 0.09, type: 'triangle', attack: 0.004 },
    { frequency: 780, startOffset: 0.03, duration: 0.04, gain: 0.05, type: 'triangle', attack: 0.004 }
  ],
  'ui.confirm': [
    { frequency: 1046.5, startOffset: 0, duration: 0.12, gain: 0.06, type: 'sine', attack: 0.008 },
    { frequency: 1318.5, startOffset: 0.06, duration: 0.12, gain: 0.05, type: 'sine', attack: 0.008 }
  ],
  'ui.back': [
    { frequency: 1318.5, startOffset: 0, duration: 0.08, gain: 0.05, type: 'sine', attack: 0.006 },
    { frequency: 1046.5, startOffset: 0.05, duration: 0.09, gain: 0.045, type: 'sine', attack: 0.006 }
  ],
  'ui.invalid': [
    { frequency: 180, startOffset: 0, duration: 0.12, gain: 0.07, type: 'triangle', endFrequency: 140, attack: 0.006 },
    { frequency: 140, startOffset: 0.1, duration: 0.1, gain: 0.05, type: 'triangle', attack: 0.006 }
  ],
  'player.step': [
    { frequency: 110, startOffset: 0, duration: 0.07, gain: 0.08, type: 'triangle', endFrequency: 80, attack: 0.004 },
    { frequency: 1400, startOffset: 0, duration: 0.025, gain: 0.018, type: 'triangle', attack: 0.002 }
  ],
  'player.dash': [
    { frequency: 600, startOffset: 0, duration: 0.14, gain: 0.04, type: 'sine', endFrequency: 1200, attack: 0.01 }
  ],
  'ingredient.take_source': [
    { frequency: 220, startOffset: 0, duration: 0.06, gain: 0.06, type: 'triangle', attack: 0.004 },
    { frequency: 1800, startOffset: 0, duration: 0.05, gain: 0.022, type: 'triangle', attack: 0.003 }
  ],
  'ingredient.pickup': [
    { frequency: 220, startOffset: 0, duration: 0.06, gain: 0.07, type: 'triangle', attack: 0.004 },
    { frequency: 900, startOffset: 0.01, duration: 0.035, gain: 0.028, type: 'triangle', attack: 0.003 }
  ],
  'ingredient.place': [
    { frequency: 130, startOffset: 0, duration: 0.08, gain: 0.09, type: 'triangle', endFrequency: 90, attack: 0.004 },
    { frequency: 760, startOffset: 0.005, duration: 0.04, gain: 0.03, type: 'triangle', attack: 0.003 }
  ],
  'ingredient.throw': [
    { frequency: 700, startOffset: 0, duration: 0.12, gain: 0.035, type: 'sine', endFrequency: 1600, attack: 0.01 }
  ],
  'ingredient.catch': [
    { frequency: 160, startOffset: 0, duration: 0.06, gain: 0.07, type: 'triangle', attack: 0.004 }
  ],
  'ingredient.insert_dry': [
    { frequency: 300, startOffset: 0, duration: 0.2, gain: 0.035, type: 'triangle', attack: 0.01 },
    { frequency: 2600, startOffset: 0, duration: 0.16, gain: 0.025, type: 'triangle', attack: 0.01 }
  ],
  'ingredient.insert_wet': [
    { frequency: 400, startOffset: 0, duration: 0.18, gain: 0.05, type: 'sine', endFrequency: 120, attack: 0.006 },
    { frequency: 900, startOffset: 0.16, duration: 0.06, gain: 0.02, type: 'sine', endFrequency: 700, attack: 0.004 }
  ],
  'ingredient.combine': [
    { frequency: 180, startOffset: 0, duration: 0.12, gain: 0.05, type: 'triangle', endFrequency: 120, attack: 0.006 },
    { frequency: 2200, startOffset: 0.04, duration: 0.05, gain: 0.02, type: 'sine', attack: 0.003 }
  ],
  'ingredient.transfer_portion': [
    { frequency: 200, startOffset: 0, duration: 0.14, gain: 0.05, type: 'triangle', endFrequency: 130, attack: 0.006 },
    { frequency: 1800, startOffset: 0.1, duration: 0.06, gain: 0.02, type: 'sine', attack: 0.003 }
  ],
  'plate.pickup': [
    { frequency: 2200, startOffset: 0, duration: 0.06, gain: 0.05, type: 'sine', attack: 0.003 },
    { frequency: 3100, startOffset: 0, duration: 0.05, gain: 0.03, type: 'sine', attack: 0.003 }
  ],
  'plate.place': [
    { frequency: 1800, startOffset: 0, duration: 0.1, gain: 0.06, type: 'sine', attack: 0.003 },
    { frequency: 2700, startOffset: 0, duration: 0.09, gain: 0.04, type: 'sine', attack: 0.003 },
    { frequency: 120, startOffset: 0, duration: 0.08, gain: 0.05, type: 'triangle', attack: 0.003 }
  ],
  'plate.stack': [
    { frequency: 2100, startOffset: 0, duration: 0.07, gain: 0.045, type: 'sine', attack: 0.003 },
    { frequency: 2400, startOffset: 0.05, duration: 0.08, gain: 0.04, type: 'sine', attack: 0.003 }
  ],
  'plate.return': [
    { frequency: 1800, startOffset: 0, duration: 0.09, gain: 0.055, type: 'sine', attack: 0.003 },
    { frequency: 2600, startOffset: 0, duration: 0.08, gain: 0.035, type: 'sine', attack: 0.003 }
  ],
  'container.pickup': [
    { frequency: 1200, startOffset: 0, duration: 0.07, gain: 0.045, type: 'sine', attack: 0.003 }
  ],
  'container.place': [
    { frequency: 300, startOffset: 0, duration: 0.12, gain: 0.06, type: 'triangle', attack: 0.004 },
    { frequency: 1100, startOffset: 0, duration: 0.09, gain: 0.035, type: 'sine', attack: 0.003 }
  ],
  'station.chop_crisp': [
    { frequency: 150, startOffset: 0, duration: 0.06, gain: 0.1, type: 'triangle', endFrequency: 100, attack: 0.003 },
    { frequency: 1100, startOffset: 0, duration: 0.05, gain: 0.045, type: 'triangle', attack: 0.002 },
    { frequency: 2600, startOffset: 0, duration: 0.035, gain: 0.022, type: 'triangle', attack: 0.002 }
  ],
  'station.chop_wet': [
    { frequency: 150, startOffset: 0, duration: 0.06, gain: 0.09, type: 'triangle', endFrequency: 95, attack: 0.003 },
    { frequency: 700, startOffset: 0.01, duration: 0.07, gain: 0.03, type: 'sine', endFrequency: 400, attack: 0.004 }
  ],
  'station.chop_soft': [
    { frequency: 140, startOffset: 0, duration: 0.07, gain: 0.09, type: 'triangle', endFrequency: 90, attack: 0.003 }
  ],
  'station.chop_complete': [
    { frequency: 520, startOffset: 0, duration: 0.05, gain: 0.07, type: 'triangle', attack: 0.003 },
    { frequency: 760, startOffset: 0.05, duration: 0.08, gain: 0.05, type: 'triangle', endFrequency: 840, attack: 0.004 }
  ],
  'cook.ready': [
    { frequency: 1568, startOffset: 0, duration: 0.25, gain: 0.06, type: 'sine', attack: 0.004 },
    { frequency: 2093, startOffset: 0, duration: 0.2, gain: 0.035, type: 'sine', attack: 0.004 }
  ],
  'cook.warning': [{ frequency: 880, startOffset: 0, duration: 0.08, gain: 0.07, type: 'triangle', attack: 0.003 }],
  'cook.ruined': [
    { frequency: 180, startOffset: 0, duration: 0.2, gain: 0.08, type: 'triangle', endFrequency: 90, attack: 0.005 }
  ],
  'wash.scrub': [
    { frequency: 1200, startOffset: 0, duration: 0.12, gain: 0.03, type: 'triangle', attack: 0.006 },
    { frequency: 2400, startOffset: 0.02, duration: 0.08, gain: 0.02, type: 'triangle', attack: 0.006 }
  ],
  'wash.complete': [
    { frequency: 1046.5, startOffset: 0, duration: 0.12, gain: 0.05, type: 'sine', attack: 0.004 },
    { frequency: 1318.5, startOffset: 0.05, duration: 0.12, gain: 0.04, type: 'sine', attack: 0.004 }
  ],
  'trash.food': [
    { frequency: 120, startOffset: 0, duration: 0.15, gain: 0.07, type: 'triangle', endFrequency: 70, attack: 0.004 }
  ],
  'order.new': [
    { frequency: 880, startOffset: 0, duration: 0.06, gain: 0.05, type: 'triangle', attack: 0.003 },
    { frequency: 1320, startOffset: 0.05, duration: 0.06, gain: 0.04, type: 'triangle', attack: 0.003 }
  ],
  'order.expired': [
    { frequency: 440, startOffset: 0, duration: 0.12, gain: 0.07, type: 'triangle', endFrequency: 330, attack: 0.004 },
    { frequency: 330, startOffset: 0.12, duration: 0.15, gain: 0.05, type: 'triangle', endFrequency: 260, attack: 0.004 }
  ],
  'order.deliver_success': [
    { frequency: 523.25, startOffset: 0, duration: 0.1, gain: 0.05, type: 'sine', attack: 0.006 },
    { frequency: 659.25, startOffset: 0.08, duration: 0.1, gain: 0.05, type: 'sine', attack: 0.006 },
    { frequency: 783.99, startOffset: 0.16, duration: 0.16, gain: 0.045, type: 'sine', attack: 0.006 }
  ],
  'order.deliver_reject': [
    { frequency: 220, startOffset: 0, duration: 0.12, gain: 0.06, type: 'triangle', endFrequency: 165, attack: 0.005 },
    { frequency: 165, startOffset: 0.1, duration: 0.12, gain: 0.05, type: 'triangle', endFrequency: 120, attack: 0.005 }
  ],
  'round.countdown': [{ frequency: 660, startOffset: 0, duration: 0.08, gain: 0.06, type: 'sine', attack: 0.003 }],
  'round.go': [
    { frequency: 880, startOffset: 0, duration: 0.18, gain: 0.07, type: 'sine', attack: 0.004 },
    { frequency: 1320, startOffset: 0, duration: 0.12, gain: 0.035, type: 'sine', attack: 0.004 }
  ],
  'round.time_warning': [
    { frequency: 660, startOffset: 0, duration: 0.1, gain: 0.06, type: 'sine', attack: 0.003 },
    { frequency: 880, startOffset: 0.12, duration: 0.1, gain: 0.05, type: 'sine', attack: 0.003 }
  ],
  'round.time_up': [
    { frequency: 392, startOffset: 0, duration: 0.35, gain: 0.05, type: 'sine', attack: 0.01 },
    { frequency: 493.88, startOffset: 0.02, duration: 0.35, gain: 0.045, type: 'sine', attack: 0.01 },
    { frequency: 587.33, startOffset: 0.04, duration: 0.35, gain: 0.04, type: 'sine', attack: 0.01 }
  ],
  'result.star': [{ frequency: 1046.5, startOffset: 0, duration: 0.15, gain: 0.05, type: 'sine', attack: 0.004 }],
  'result.success': [
    { frequency: 523.25, startOffset: 0, duration: 0.18, gain: 0.05, type: 'sine', attack: 0.006 },
    { frequency: 659.25, startOffset: 0.1, duration: 0.18, gain: 0.05, type: 'sine', attack: 0.006 },
    { frequency: 783.99, startOffset: 0.2, duration: 0.18, gain: 0.05, type: 'sine', attack: 0.006 },
    { frequency: 1046.5, startOffset: 0.3, duration: 0.25, gain: 0.045, type: 'sine', attack: 0.006 }
  ],
  'result.failure': [
    { frequency: 392, startOffset: 0, duration: 0.25, gain: 0.05, type: 'sine', attack: 0.008 },
    { frequency: 330, startOffset: 0.12, duration: 0.25, gain: 0.045, type: 'sine', attack: 0.008 },
    { frequency: 262, startOffset: 0.24, duration: 0.3, gain: 0.04, type: 'sine', attack: 0.008 }
  ],
  'fire.ignite': [
    { frequency: 120, startOffset: 0, duration: 0.3, gain: 0.07, type: 'triangle', endFrequency: 60, attack: 0.01 }
  ],
  'fire.extinguished': [
    { frequency: 300, startOffset: 0, duration: 0.2, gain: 0.055, type: 'triangle', endFrequency: 80, attack: 0.006 }
  ],
  'tool.extinguisher_start': [
    { frequency: 500, startOffset: 0, duration: 0.08, gain: 0.04, type: 'triangle', attack: 0.003 },
    { frequency: 200, startOffset: 0.02, duration: 0.1, gain: 0.035, type: 'triangle', attack: 0.004 }
  ],
  'tool.extinguisher_stop': [
    { frequency: 300, startOffset: 0, duration: 0.15, gain: 0.045, type: 'triangle', endFrequency: 150, attack: 0.005 }
  ]
};

interface UrgentManifestVariant {
  readonly variantId: string;
  readonly uri: string;
  readonly sha256?: string;
  readonly durationSec: number;
  readonly channels: number;
  readonly sampleRate: number;
  readonly peakDbfs?: number;
  readonly loop?: boolean | { readonly startSec: number; readonly endSec: number } | null;
}

interface UrgentManifestCue {
  readonly cueId: string;
  readonly gainDb?: number;
  readonly variants: readonly UrgentManifestVariant[];
}

/**
 * Adapts bgm_urgent_manifest.json into manifest cue descriptors. That file deliberately uses its
 * own shape (a cue array and a boolean loop flag) because the urgent tracks are produced by a
 * separate Lyria step; the runtime normalises them into ordinary LOOP music cues here.
 */
function adaptUrgentManifest(raw: unknown): AudioCueDescriptor[] {
  if (!raw || typeof raw !== 'object') return [];
  const cues = (raw as { cues?: unknown }).cues;
  if (!Array.isArray(cues)) return [];
  const descriptors: AudioCueDescriptor[] = [];
  for (const entry of cues as UrgentManifestCue[]) {
    if (!entry || typeof entry.cueId !== 'string' || !Array.isArray(entry.variants)) continue;
    const variants: AudioVariantDescriptor[] = [];
    for (const variant of entry.variants) {
      if (!variant || typeof variant.uri !== 'string' || typeof variant.durationSec !== 'number') {
        continue;
      }
      const loop =
        variant.loop && typeof variant.loop === 'object'
          ? { startSec: variant.loop.startSec, endSec: variant.loop.endSec }
          : { startSec: 0, endSec: variant.durationSec };
      variants.push({
        variantId: variant.variantId,
        uri: variant.uri,
        sha256: variant.sha256,
        durationSec: variant.durationSec,
        channels: variant.channels,
        sampleRate: variant.sampleRate,
        peakDbfs: variant.peakDbfs,
        loop
      });
    }
    if (variants.length === 0) continue;
    descriptors.push({
      cueId: entry.cueId,
      bus: 'MUSIC',
      mode: 'LOOP',
      gainDb: typeof entry.gainDb === 'number' ? entry.gainDb : -10,
      variants
    });
  }
  return descriptors;
}

function getAudioContextConstructor(): AudioContextConstructor | null {
  const audioGlobal = globalThis as unknown as AudioContextGlobal;
  const Ctor = audioGlobal.AudioContext ?? audioGlobal.webkitAudioContext;
  return typeof Ctor === 'function' ? Ctor : null;
}

export class KitchenAudioBus {
  private context: AudioContext | null = null;
  private masterGain: GainNode | null = null;
  private busGains: Map<AudioBus, GainNode> | null = null;
  private unlockPromise: Promise<void> | null = null;
  private volume = DEFAULT_VOLUME;
  private muted = false;
  private pausedByGame = false;
  private disposed = false;
  private unlocked = false;

  private manifest: AudioManifest | null = null;
  private manifestState: AudioDiagnosticsSnapshot['manifest'] = 'idle';
  private manifestRequested = false;

  private readonly bufferCache = new Map<string, AudioBuffer>();
  private readonly bufferPromises = new Map<string, Promise<AudioBuffer | null>>();
  private readonly failedVariants = new Set<string>();
  private readonly activeVoices: ActiveVoice[] = [];
  private readonly loops = new Map<string, LoopHandle>();
  private readonly pendingLoops = new Map<string, PendingLoop>();
  private readonly patterns = new Map<string, PatternHandle>();
  private readonly variantCursors = new Map<string, number>();
  private readonly cooldowns = new Map<string, number>();
  private readonly dedup = createDedupCache(2500, 512);
  private music: MusicHandle | null = null;
  private musicGeneration = 0;
  private pendingMusic: { trackId: string; options: AudioPlayOptions & { fadeSec?: number } } | null = null;
  private readonly pendingEvents: PendingEvent[] = [];
  private readonly prewarmTrackIds = new Set<string>();
  private musicRequestedTrackId: string | null = null;
  private musicUrgent = false;

  private playedCount = 0;
  private skippedCount = 0;
  private dedupedCount = 0;
  private failedCount = 0;
  private lastError: string | null = null;

  public unlock(): Promise<void> {
    if (this.disposed) return Promise.resolve();
    if (this.unlockPromise) return this.unlockPromise;

    const AudioContextClass = getAudioContextConstructor();
    if (!AudioContextClass) return Promise.resolve();

    this.unlockPromise = this.prepareContext(AudioContextClass);
    return this.unlockPromise;
  }

  /**
   * Creates the context (still suspended) and decodes the given music track before the first
   * gesture, so the gesture that unlocks audio starts the track immediately instead of after a
   * fetch + decode round trip. Playback itself still waits for unlock().
   */
  public prewarmMusic(trackId: string): void {
    if (this.disposed) return;
    const resolvedId = MUSIC_TRACK_ALIAS[trackId] ?? trackId;
    this.prewarmTrackIds.add(resolvedId);
    if (!this.context) {
      const AudioContextClass = getAudioContextConstructor();
      if (!AudioContextClass) return;
      try {
        const context = new AudioContextClass();
        this.context = context;
        this.ensureGraph(context);
      } catch (error) {
        this.recordFailure('prewarmMusic', error);
        return;
      }
    }
    void this.loadManifest();
  }

  private queuePendingEvent(cueId: string, options: AudioPlayOptions): void {
    if (this.pendingEvents.length >= MAX_PENDING_EVENTS) this.pendingEvents.shift();
    this.pendingEvents.push({ cueId, options, queuedAtMs: Date.now() });
  }

  private flushPendingEvents(): void {
    if (this.pendingEvents.length === 0) return;
    const queued = this.pendingEvents.splice(0, this.pendingEvents.length);
    const nowMs = Date.now();
    for (const pending of queued) {
      if (nowMs - pending.queuedAtMs > PENDING_EVENT_TTL_MS) continue;
      this.playEvent(pending.cueId, pending.options);
    }
  }

  public setMuted(value: boolean): void {
    if (this.disposed) return;
    this.muted = value === true;
    this.applyMasterGain();
  }

  public isMuted(): boolean {
    return this.muted;
  }

  /**
   * Suspends the whole audio graph without tearing it down, so loops, patterns and the music bed
   * resume exactly where they stopped. Pausing is idempotent and never unlocks a context that was
   * never created.
   */
  public setPaused(value: boolean): void {
    if (this.disposed) return;
    const paused = value === true;
    if (this.pausedByGame === paused) return;
    this.pausedByGame = paused;

    const context = this.context;
    if (!context) return;
    if (paused) {
      if (context.state === 'running') void context.suspend().catch(() => undefined);
      return;
    }
    if (context.state === 'suspended' && this.unlocked) void context.resume().catch(() => undefined);
  }

  public isPaused(): boolean {
    return this.pausedByGame;
  }

  public setVolume(value: number): void {
    if (this.disposed) return;
    const numericValue = typeof value === 'number' ? value : Number.NaN;
    this.volume = Number.isNaN(numericValue) ? 0 : clamp(numericValue, 0, 1);
    this.applyMasterGain();
  }

  public setBusVolume(bus: AudioBus, value01: number): void {
    const context = this.context;
    const busGains = this.busGains;
    if (!context || !busGains) return;
    const gainNode = busGains.get(bus);
    if (!gainNode) return;
    const trim = dbToLinear(AUDIO_BUS_GAIN_DB[bus]) * clamp(value01, 0, 1);
    this.rampGain(gainNode.gain, trim, 0.03);
  }

  /** Legacy five-cue entry point. */
  public play(cue: KitchenAudioCue): boolean {
    const eventId = AUDIO_LEGACY_CUE_EVENT[cue];
    if (!eventId) return false;
    return this.playEvent(eventId);
  }

  /** Stable game event entry point. */
  public playEvent(cueId: string, options: AudioPlayOptions = {}): boolean {
    if (this.disposed) return false;
    if (!this.unlocked) {
      // The gesture that unlocks audio (title confirm, menu select) fires before the async
      // unlock resolves, so a hard drop here eats exactly the click the player must hear.
      // Queue the event instead; prepareContext flushes the queue the moment unlock lands.
      this.queuePendingEvent(cueId, options);
      return false;
    }
    if (this.muted || this.volume <= 0) return false;
    if (this.pausedByGame) return false;

    const context = this.context;
    const busGains = this.busGains;
    if (!context || !busGains) return false;
    if (context.state !== 'running') {
      if (context.state === 'suspended') {
        void context.resume().catch(() => undefined);
        this.queuePendingEvent(cueId, options);
      }
      return false;
    }

    const now = context.currentTime;
    if (!options.bypassDedup) {
      const key = dedupKeyFor(cueId, options);
      if (key && markDedup(this.dedup, key, now * 1000)) {
        this.dedupedCount += 1;
        return false;
      }
    }
    if (!options.bypassCooldown) {
      const cooldownKey = cooldownKeyFor(cueId, options);
      const previous = this.cooldowns.get(cooldownKey);
      const cooldownSec = cooldownMsFor(cueId) / 1000;
      if (previous !== undefined && now - previous < cooldownSec) {
        this.skippedCount += 1;
        return false;
      }
      this.cooldowns.set(cooldownKey, now);
      if (this.cooldowns.size > 512) {
        const oldest = this.cooldowns.keys().next();
        if (!oldest.done) this.cooldowns.delete(oldest.value);
      }
    }

    const cue = this.manifest?.cues[cueId];
    if (cue && cue.mode === 'ONE_SHOT' && cue.variants.length > 0) {
      const variant = this.pickVariant(cue, options);
      const buffer = this.bufferCache.get(variant.uri);
      if (buffer) {
        return this.playBuffer(cue, buffer, options);
      }
      void this.loadVariant(variant);
      // Give immediate feedback while the file decodes.
      if (this.playFallback(cueId, cue.bus, options)) return true;
      this.skippedCount += 1;
      return false;
    }

    return this.playFallback(cueId, cue?.bus ?? 'WORLD', options);
  }

  /**
   * Starts or updates a state loop. The same `loopKey` never creates a second source; a new cue on
   * the same key stops the previous one first. If the buffer is still loading, the loop starts as
   * soon as it decodes.
   */
  public startLoop(cueId: string, loopKey: string, options: AudioPlayOptions = {}): boolean {
    if (this.disposed || !this.unlocked || this.pausedByGame) return false;
    const context = this.context;
    const busGains = this.busGains;
    if (!context || !busGains) return false;

    const existing = this.loops.get(loopKey);
    if (existing) {
      if (existing.cueId === cueId) {
        this.updateLoop(loopKey, options);
        return true;
      }
      this.stopLoop(loopKey, 0.05);
    }

    const cue = this.manifest?.cues[cueId];
    if (!cue || cue.mode !== 'LOOP' || cue.variants.length === 0) return false;
    const variant = this.pickVariant(cue, options);
    const buffer = this.bufferCache.get(variant.uri);
    if (!buffer) {
      this.pendingLoops.set(loopKey, { cueId, options });
      void this.loadVariant(variant);
      return false;
    }

    const loop = variant.loop ?? { startSec: 0, endSec: buffer.duration };
    const loopStart = clamp(loop.startSec, 0, buffer.duration);
    const loopEnd = clamp(loop.endSec, loopStart + 0.01, buffer.duration);
    const span = loopEnd - loopStart;
    // Without a seed, playback starts at the buffer head: material before loopStart is an
    // intro (e.g. an engine start before a drive loop) that plays once before the loop
    // region takes over. A seed instead picks a phase inside the loop region.
    const offset = options.seed !== undefined ? loopStart + span * ((options.seed % 1000) / 1000) : 0;

    const source = context.createBufferSource();
    source.buffer = buffer;
    source.loop = true;
    source.loopStart = loopStart;
    source.loopEnd = loopEnd;
    source.playbackRate.value = 1;

    const gain = context.createGain();
    const target = dbToLinear(cue.gainDb + (options.gainDb ?? 0)) * intensityGain(options.intensity01);
    const panner = this.createPanner(options.pan);
    source.connect(gain);
    if (panner) {
      gain.connect(panner);
      panner.connect(busGains.get(cue.bus) ?? busGains.get('WORLD')!);
    } else {
      gain.connect(busGains.get(cue.bus) ?? busGains.get('WORLD')!);
    }

    const generation = (this.loopGeneration += 1);
    const when = context.currentTime + 0.02;
    gain.gain.setValueAtTime(MIN_GAIN, when);
    gain.gain.linearRampToValueAtTime(Math.max(MIN_GAIN, target), when + 0.08);

    const handle: LoopHandle = {
      loopKey,
      cueId,
      source,
      gain,
      panner,
      generation,
      stopped: false
    };
    this.loops.set(loopKey, handle);
    this.pendingLoops.delete(loopKey);

    source.onended = () => {
      if (handle.stopped) return;
      const current = this.loops.get(loopKey);
      if (current?.generation !== generation) return;
      this.loops.delete(loopKey);
      this.disconnectLoop(handle);
    };

    try {
      source.start(when, offset);
    } catch (error) {
      this.loops.delete(loopKey);
      this.disconnectLoop(handle);
      this.recordFailure('startLoop', error);
      return false;
    }
    return true;
  }

  public updateLoop(loopKey: string, options: AudioPlayOptions = {}): void {
    const handle = this.loops.get(loopKey);
    const cue = handle ? this.manifest?.cues[handle.cueId] : undefined;
    if (!handle || !cue) return;
    const target = dbToLinear(cue.gainDb + (options.gainDb ?? 0)) * intensityGain(options.intensity01);
    this.rampGain(handle.gain.gain, Math.max(MIN_GAIN, target), 0.08);
    if (handle.panner && options.pan !== undefined) {
      handle.panner.pan.setTargetAtTime(clamp(options.pan, -1, 1), this.context?.currentTime ?? 0, 0.05);
    }
  }

  public stopLoop(loopKey: string, fadeSec = 0.08): void {
    this.pendingLoops.delete(loopKey);
    const handle = this.loops.get(loopKey);
    if (!handle) return;
    this.loops.delete(loopKey);
    handle.stopped = true;
    const context = this.context;
    if (!context) {
      this.disconnectLoop(handle);
      return;
    }
    const now = context.currentTime;
    const fade = clamp(fadeSec, 0.01, 1);
    try {
      handle.gain.gain.cancelScheduledValues(now);
      handle.gain.gain.setValueAtTime(Math.max(handle.gain.gain.value, MIN_GAIN), now);
      handle.gain.gain.exponentialRampToValueAtTime(MIN_GAIN, now + fade);
      handle.source.stop(now + fade + 0.02);
    } catch {
      this.disconnectLoop(handle);
    }
  }

  public stopAllLoops(fadeSec = 0.08): void {
    for (const key of [...this.loops.keys()]) this.stopLoop(key, fadeSec);
    this.pendingLoops.clear();
  }

  /**
   * Repeating alert pattern (overcook warning, round countdown). The pattern is scheduled on the
   * audio clock; `maxPulses` is a safety stop, not the game's warning duration.
   */
  public startPattern(cueId: string, patternKey: string, options: AudioPatternOptions): boolean {
    if (this.disposed || this.pausedByGame) return false;
    if (!Number.isFinite(options.intervalSec) || options.intervalSec <= 0) return false;
    this.stopPattern(patternKey);
    const handle: PatternHandle = {
      patternKey,
      cueId,
      options,
      timer: null,
      pulses: 0,
      stopped: false
    };
    this.patterns.set(patternKey, handle);

    const maxPulses = Math.min(options.maxPulses ?? MAX_PATTERN_PULSES, MAX_PATTERN_PULSES);
    const fire = (): void => {
      if (handle.stopped || this.disposed) return;
      this.playEvent(cueId, { ...options, bypassDedup: true, bypassCooldown: true });
      handle.pulses += 1;
      if (handle.pulses >= maxPulses) {
        this.stopPattern(patternKey);
        return;
      }
      handle.timer = setTimeout(fire, Math.max(20, options.intervalSec * 1000));
    };

    const initialDelay = Math.max(0, options.initialDelaySec ?? 0);
    if (initialDelay <= 0) fire();
    else handle.timer = setTimeout(fire, initialDelay * 1000);
    return true;
  }

  public stopPattern(patternKey: string): void {
    const handle = this.patterns.get(patternKey);
    if (!handle) return;
    handle.stopped = true;
    if (handle.timer !== null) clearTimeout(handle.timer);
    handle.timer = null;
    this.patterns.delete(patternKey);
  }

  public stopAllPatterns(): void {
    for (const key of [...this.patterns.keys()]) this.stopPattern(key);
  }

  /**
   * Reconciles active loops against a state snapshot (design doc Ch. 18 reconnect / state sync).
   * Stops loops absent from `desired` and starts any missing loops without duplicating running ones.
   */
  public reconcileLoops(
    desired: ReadonlyMap<string, { readonly cueId: string; readonly entityId?: string }>
  ): void {
    if (this.disposed) return;
    for (const activeKey of [...this.loops.keys()]) {
      if (!desired.has(activeKey)) this.stopLoop(activeKey);
    }
    for (const [key, spec] of desired.entries()) {
      if (!this.loops.has(key)) {
        this.startLoop(spec.cueId, key, { entityId: spec.entityId });
      }
    }
  }

  /** Crossfades to a music cue. `null` fades the current track out. */
  public setMusic(trackId: string | null, options: AudioPlayOptions & { fadeSec?: number } = {}): boolean {
    if (this.disposed || !this.unlocked) return false;
    if (this.pausedByGame && trackId !== null) return false;
    const context = this.context;
    const busGains = this.busGains;
    if (!context || !busGains) return false;

    if (trackId === null) {
      this.pendingMusic = null;
      this.musicRequestedTrackId = null;
      this.musicUrgent = false;
      this.fadeOutMusic(options.fadeSec ?? 0.6);
      return true;
    }
    const resolvedId = MUSIC_TRACK_ALIAS[trackId] ?? trackId;
    this.musicRequestedTrackId = resolvedId;
    const effectiveId =
      this.musicUrgent && !resolvedId.endsWith('.urgent')
        ? this.urgentCounterpartId(resolvedId) ?? resolvedId
        : resolvedId;
    if (this.music?.trackId === effectiveId) return true;

    const cue = this.manifest?.cues[effectiveId] ?? this.manifest?.cues[trackId];
    if (!cue || cue.mode !== 'LOOP' || cue.variants.length === 0) {
      this.pendingMusic = { trackId: resolvedId, options };
      return false;
    }
    const variant = this.pickVariant(cue, options);
    const buffer = this.bufferCache.get(variant.uri);
    if (!buffer) {
      this.pendingMusic = { trackId: resolvedId, options };
      void this.loadVariant(variant);
      return false;
    }
    this.pendingMusic = null;

    const fade = clamp(options.fadeSec ?? 0.6, 0.05, 3);
    const now = context.currentTime;
    const loop = variant.loop ?? { startSec: 0, endSec: buffer.duration };
    const source = context.createBufferSource();
    source.buffer = buffer;
    source.loop = true;
    source.loopStart = clamp(loop.startSec, 0, buffer.duration);
    source.loopEnd = clamp(loop.endSec, source.loopStart + 0.01, buffer.duration);

    const gain = context.createGain();
    const target = dbToLinear(cue.gainDb + (options.gainDb ?? 0));
    gain.gain.setValueAtTime(MIN_GAIN, now);
    gain.gain.linearRampToValueAtTime(Math.max(MIN_GAIN, target), now + fade);
    source.connect(gain);
    gain.connect(busGains.get('MUSIC')!);

    const generation = (this.musicGeneration += 1);
    const handle: MusicHandle = { trackId: effectiveId, source, gain };
    const previous = this.music;
    this.music = handle;

    source.onended = () => {
      if (this.musicGeneration !== generation) return;
      if (this.music === handle) this.music = null;
      this.disconnectMusic(handle);
    };

    try {
      source.start(now);
    } catch (error) {
      this.music = previous;
      this.disconnectMusic(handle);
      this.recordFailure('setMusic', error);
      return false;
    }

    // Keep the switch counterpart decoded so a mid-round urgency change is a clean crossfade
    // instead of a fetch + decode stall.
    const switchTargetId =
      effectiveId === resolvedId ? this.urgentCounterpartId(resolvedId) : resolvedId;
    if (switchTargetId && switchTargetId !== effectiveId) {
      const counterpartVariant = this.manifest?.cues[switchTargetId]?.variants[0];
      if (counterpartVariant && !this.bufferCache.has(counterpartVariant.uri)) {
        void this.loadVariant(counterpartVariant);
      }
    }

    if (previous) {
      this.fadeOutMusicHandle(previous, fade);
    }
    return true;
  }

  private urgentCounterpartId(trackId: string): string | null {
    if (trackId.endsWith('.urgent')) return null;
    const candidate = `${trackId}.urgent`;
    return this.manifest?.cues[candidate] ? candidate : null;
  }

  /**
   * Latches the urgency state for the current music request. When the requested track has an
   * urgent counterpart (`<track>.urgent`, from bgm_urgent_manifest.json), playback crossfades to
   * it; clearing the flag crossfades back to the requested track. Tracks without a counterpart
   * (the base kitchen stage uses its dedicated hurry track instead) are left untouched.
   */
  public setMusicUrgent(urgent: boolean): boolean {
    if (this.disposed) return false;
    const next = urgent === true;
    if (this.musicUrgent === next) return true;
    this.musicUrgent = next;
    const base = this.musicRequestedTrackId;
    if (!base || !this.unlocked || this.pausedByGame) return true;
    return this.setMusic(base, { fadeSec: 0.6 });
  }

  /** Track id the game last asked for (before urgency mapping), or null when music is off. */
  public getRequestedMusicTrackId(): string | null {
    return this.musicRequestedTrackId;
  }

  /** Currently playing (post-urgency-mapping) music track id, for diagnostics and QA probes. */
  public getMusicTrackId(): string | null {
    return this.music?.trackId ?? null;
  }

  public preload(cueIds: readonly string[]): void {
    if (this.disposed || !this.manifest) return;
    for (const cueId of cueIds) {
      const cue = this.manifest.cues[cueId];
      const variant = cue?.variants[0];
      if (variant) void this.loadVariant(variant);
    }
  }

  public getDiagnostics(): AudioDiagnosticsSnapshot {
    return {
      manifest: this.manifestState,
      contextState: this.context?.state ?? 'none',
      unlocked: this.unlocked,
      muted: this.muted,
      activeVoices: this.activeVoices.length,
      activeLoops: this.loops.size,
      activePatterns: this.patterns.size,
      decodedBuffers: this.bufferCache.size,
      played: this.playedCount,
      skipped: this.skippedCount,
      deduped: this.dedupedCount,
      failed: this.failedCount,
      lastError: this.lastError
    };
  }

  public dispose(): void {
    if (this.disposed) return;
    this.disposed = true;
    this.unlocked = false;
    this.stopAllPatterns();
    this.stopAllLoops(0.01);
    this.fadeOutMusic(0.01);
    for (const voice of [...this.activeVoices]) this.retireVoice(voice, true);
    this.activeVoices.length = 0;
    this.bufferCache.clear();
    this.bufferPromises.clear();
    this.failedVariants.clear();
    this.pendingEvents.length = 0;
    this.prewarmTrackIds.clear();
    this.musicRequestedTrackId = null;
    this.musicUrgent = false;
    this.cooldowns.clear();
    this.dedup.entries.clear();
    this.manifest = null;
    this.manifestState = 'idle';
    this.releaseGraph();

    const context = this.context;
    this.context = null;
    this.unlockPromise = null;
    if (context) {
      try {
        const closing = context.close();
        if (closing && typeof closing.catch === 'function') void closing.catch(() => undefined);
      } catch {
        // Already closed.
      }
    }
  }

  private async prepareContext(AudioContextClass: AudioContextConstructor): Promise<void> {
    try {
      let context = this.context;
      if (context && context.state === 'closed') {
        this.releaseGraph();
        this.context = null;
        context = null;
      }
      if (!context) {
        context = new AudioContextClass();
        this.context = context;
      }
      if (this.disposed || this.context !== context) return;

      this.ensureGraph(context);

      if (context.state !== 'running') {
        await context.resume();
      }
      if (!this.disposed && this.context === context && context.state === 'running') {
        this.unlocked = true;
        void this.loadManifest();
        this.flushPendingEvents();
        // A gesture that arrives while the pause menu is up still has to unlock the graph, but the
        // kitchen must stay silent until play resumes.
        if (this.pausedByGame) void context.suspend().catch(() => undefined);
      }
    } catch (error) {
      this.unlocked = false;
      this.recordFailure('unlock', error);
    } finally {
      this.unlockPromise = null;
    }
  }

  private ensureGraph(context: AudioContext): void {
    if (this.masterGain && this.busGains) return;
    const masterGain = context.createGain();
    masterGain.gain.value = this.effectiveVolume();
    masterGain.connect(context.destination);
    this.masterGain = masterGain;

    const buses = new Map<AudioBus, GainNode>();
    for (const bus of Object.keys(AUDIO_BUS_GAIN_DB) as AudioBus[]) {
      const node = context.createGain();
      node.gain.value = dbToLinear(AUDIO_BUS_GAIN_DB[bus]);
      node.connect(masterGain);
      buses.set(bus, node);
    }
    this.busGains = buses;
  }

  private applyMasterGain(): void {
    const masterGain = this.masterGain;
    if (!masterGain || !this.context) return;
    this.rampGain(masterGain.gain, this.effectiveVolume(), 0.02);
  }

  private effectiveVolume(): number {
    return this.muted ? 0 : this.volume;
  }

  private rampGain(param: AudioParam, target: number, seconds: number): void {
    const context = this.context;
    if (!context) return;
    const now = context.currentTime;
    try {
      param.cancelScheduledValues(now);
      param.setValueAtTime(param.value, now);
      if (target <= 0) param.setTargetAtTime(0, now, Math.max(0.005, seconds / 3));
      else param.setTargetAtTime(target, now, Math.max(0.005, seconds / 3));
    } catch {
      try {
        param.value = target;
      } catch {
        // Detached node.
      }
    }
  }

  private async loadManifest(): Promise<void> {
    if (this.manifestRequested || this.disposed) return;
    this.manifestRequested = true;
    if (typeof fetch !== 'function') {
      this.manifestState = 'missing';
      return;
    }
    this.manifestState = 'loading';
    try {
      const response = await fetch(MANIFEST_URL, { cache: 'no-cache' });
      if (!response.ok) {
        this.manifestState = 'missing';
        return;
      }
      const raw: unknown = await response.json();
      if (!isValidManifestShape(raw)) {
        this.manifestState = 'missing';
        this.lastError = 'manifest shape invalid';
        return;
      }
      this.manifest = raw as unknown as AudioManifest;
      // Merge optional extended (P1/P2/DLC) + BGM + Theme BGM manifests (best-effort).
      const optionalUrls = [EXTENDED_MANIFEST_URL, BGM_MANIFEST_URL, BGM_THEMES_MANIFEST_URL];
      const mergedCues: Record<string, AudioCueDescriptor> = { ...this.manifest.cues };
      let hasBgm = false;
      for (const optUrl of optionalUrls) {
        try {
          const optRes = await fetch(optUrl, { cache: 'no-cache' });
          if (!optRes.ok) continue;
          const optRaw: unknown = await optRes.json();
          if (isValidManifestShape(optRaw)) {
            const optManifest = optRaw as unknown as AudioManifest;
            Object.assign(mergedCues, optManifest.cues);
            if (optUrl === BGM_MANIFEST_URL) hasBgm = true;
          }
        } catch {
          // Optional manifest unavailable (e.g. unit test mock).
        }
      }
      // Merge the Lyria urgent BGM variants (best-effort). That file uses its own shape, so it
      // goes through the adapter instead of the shape validator.
      try {
        const urgentRes = await fetch(BGM_URGENT_MANIFEST_URL, { cache: 'no-cache' });
        if (urgentRes.ok) {
          const urgentRaw: unknown = await urgentRes.json();
          for (const descriptor of adaptUrgentManifest(urgentRaw)) {
            mergedCues[descriptor.cueId] = descriptor;
          }
        }
      } catch {
        // Urgent variants are optional; the normal themes keep working without them.
      }
      this.manifest = { ...this.manifest, cues: mergedCues };
      if (hasBgm) {
        this.preload(['bgm.kitchen_base', 'bgm.kitchen_hurry']);
      }
      this.manifestState = 'ready';
      this.preload(PRELOAD_CUES);
      for (const trackId of this.prewarmTrackIds) this.preload([trackId]);
      if (this.pendingMusic && !this.disposed && this.unlocked && !this.pausedByGame) {
        const req = this.pendingMusic;
        this.setMusic(req.trackId, req.options);
      }
    } catch (error) {
      this.manifestState = 'missing';
      this.recordFailure('loadManifest', error);
    }
  }

  private pickVariant(cue: AudioCueDescriptor, options: AudioPlayOptions): AudioVariantDescriptor {
    const count = cue.variants.length;
    const cursor = this.variantCursors.get(cue.cueId) ?? 0;
    this.variantCursors.set(cue.cueId, cursor + 1);
    const seed = options.seed ?? 0;
    const index = nextVariantIndex(cue.cueId, count, cursor, seed);
    return cue.variants[index];
  }

  private async loadVariant(variant: AudioVariantDescriptor): Promise<AudioBuffer | null> {
    const cached = this.bufferCache.get(variant.uri);
    if (cached) return cached;
    const pending = this.bufferPromises.get(variant.uri);
    if (pending) return pending;
    if (this.failedVariants.has(variant.uri)) return null;

    const context = this.context;
    if (!context || typeof fetch !== 'function') return null;

    const promise = (async (): Promise<AudioBuffer | null> => {
      try {
        const response = await fetch(variant.uri);
        if (!response.ok) throw new Error(`HTTP ${response.status}`);
        const bytes = await response.arrayBuffer();
        const buffer = await context.decodeAudioData(bytes);
        this.bufferCache.set(variant.uri, buffer);
        this.startPendingLoops(variant.uri);
        if (this.pendingMusic && !this.disposed && this.unlocked && !this.pausedByGame) {
          const req = this.pendingMusic;
          this.setMusic(req.trackId, req.options);
        }
        return buffer;
      } catch (error) {
        this.failedVariants.add(variant.uri);
        this.recordFailure(`decode:${variant.variantId}`, error);
        return null;
      } finally {
        this.bufferPromises.delete(variant.uri);
      }
    })();

    this.bufferPromises.set(variant.uri, promise);
    return promise;
  }

  private startPendingLoops(uri: string): void {
    if (this.pendingLoops.size === 0) return;
    for (const [loopKey, pending] of [...this.pendingLoops]) {
      const cue = this.manifest?.cues[pending.cueId];
      if (!cue?.variants.some((candidate) => candidate.uri === uri)) continue;
      this.pendingLoops.delete(loopKey);
      this.startLoop(pending.cueId, loopKey, pending.options);
    }
  }

  private playBuffer(
    cue: AudioCueDescriptor,
    buffer: AudioBuffer,
    options: AudioPlayOptions
  ): boolean {
    const context = this.context;
    const busGains = this.busGains;
    if (!context || !busGains) return false;
    const priority = options.priority ?? priorityForCue(cue.cueId);
    if (!this.ensureVoiceCapacity(priority)) {
      this.skippedCount += 1;
      return false;
    }

    const seed = options.seed ?? 0;
    const rate = playbackRateForCue(cue.cueId, seed, options.playbackRate);
    const source = context.createBufferSource();
    source.buffer = buffer;
    source.playbackRate.value = rate;

    const gain = context.createGain();
    const target = dbToLinear(cue.gainDb + (options.gainDb ?? 0)) * intensityGain(options.intensity01);
    const when = context.currentTime + 0.005;
    const fadeIn = clamp(options.fadeInSec ?? 0.004, 0.001, 0.1);
    gain.gain.setValueAtTime(MIN_GAIN, when);
    gain.gain.linearRampToValueAtTime(Math.max(MIN_GAIN, target), when + fadeIn);

    const panner = this.createPanner(options.pan);
    const busGain = busGains.get(cue.bus) ?? busGains.get('WORLD')!;
    source.connect(gain);
    if (panner) {
      gain.connect(panner);
      panner.connect(busGain);
    } else {
      gain.connect(busGain);
    }

    const voice: ActiveVoice = {
      source,
      gain,
      panner,
      cueId: cue.cueId,
      bus: cue.bus,
      priority,
      startedAt: when,
      stopped: false,
      cleaned: false
    };
    source.onended = () => this.retireVoice(voice, false);
    this.activeVoices.push(voice);
    this.playedCount += 1;

    try {
      source.start(when);
      source.stop(when + buffer.duration / rate + 0.05);
      return true;
    } catch (error) {
      this.retireVoice(voice, true);
      this.recordFailure('playBuffer', error);
      return false;
    }
  }

  private playFallback(cueId: string, bus: AudioBus, options: AudioPlayOptions): boolean {
    const context = this.context;
    const busGains = this.busGains;
    const notes = FALLBACK_SPECS[cueId];
    if (!context || !busGains || !notes || notes.length === 0) return false;
    const priority = options.priority ?? priorityForCue(cueId);
    if (!this.ensureVoiceCapacity(priority)) {
      this.skippedCount += 1;
      return false;
    }

    const busGain = busGains.get(bus) ?? busGains.get('WORLD')!;
    const when = context.currentTime + 0.005;
    const rate = playbackRateForCue(cueId, options.seed ?? 0, options.playbackRate);
    const cueGain = dbToLinear(options.gainDb ?? 0) * intensityGain(options.intensity01);
    const panner = this.createPanner(options.pan);
    if (panner) {
      panner.connect(busGain);
    }

    let scheduled = 0;
    for (const note of notes) {
      const start = when + note.startOffset / rate;
      const duration = Math.max(0.01, note.duration / rate);
      const source = context.createOscillator();
      const gain = context.createGain();
      source.type = note.type;
      source.frequency.setValueAtTime(note.frequency, start);
      if (note.endFrequency !== undefined) {
        source.frequency.exponentialRampToValueAtTime(note.endFrequency, start + duration);
      }
      const attack = Math.min(note.attack ?? 0.006, duration * 0.25);
      const peak = Math.max(MIN_GAIN, note.gain * cueGain);
      gain.gain.setValueAtTime(MIN_GAIN, start);
      gain.gain.linearRampToValueAtTime(peak, start + attack);
      gain.gain.exponentialRampToValueAtTime(MIN_GAIN, start + duration);
      source.connect(gain);
      if (panner) gain.connect(panner);
      else gain.connect(busGain);

      const voice: ActiveVoice = {
        source,
        gain,
        panner: null,
        cueId,
        bus,
        priority,
        startedAt: start,
        stopped: false,
        cleaned: false
      };
      source.onended = () => this.retireVoice(voice, false);
      this.activeVoices.push(voice);
      try {
        source.start(start);
        source.stop(start + duration + 0.02);
        scheduled += 1;
      } catch (error) {
        this.retireVoice(voice, true);
        this.recordFailure('playFallback', error);
      }
    }
    if (panner && scheduled === 0) {
      try {
        panner.disconnect();
      } catch {
        // Detached.
      }
    }
    if (scheduled > 0) {
      this.playedCount += 1;
      return true;
    }
    return false;
  }

  private ensureVoiceCapacity(incomingPriority: number): boolean {
    if (this.activeVoices.length < MAX_SFX_VOICES) return true;
    const index = pickVoiceToSteal(
      this.activeVoices.map((voice) => ({ priority: voice.priority, startedAt: voice.startedAt })),
      incomingPriority
    );
    if (index === null) return false;
    const victim = this.activeVoices[index];
    this.stealVoice(victim);
    return true;
  }

  private stealVoice(voice: ActiveVoice): void {
    const index = this.activeVoices.indexOf(voice);
    if (index >= 0) this.activeVoices.splice(index, 1);
    if (voice.cleaned) return;
    const context = this.context;
    if (!context) {
      this.retireVoice(voice, true);
      return;
    }
    const now = context.currentTime;
    try {
      voice.gain.gain.cancelScheduledValues(now);
      voice.gain.gain.setValueAtTime(Math.max(voice.gain.gain.value, MIN_GAIN), now);
      voice.gain.gain.exponentialRampToValueAtTime(MIN_GAIN, now + 0.015);
      voice.source.stop(now + 0.025);
      voice.source.onended = () => this.retireVoice(voice, false);
    } catch {
      this.retireVoice(voice, true);
    }
  }

  private retireVoice(voice: ActiveVoice, stopSource: boolean): void {
    const index = this.activeVoices.indexOf(voice);
    if (index >= 0) this.activeVoices.splice(index, 1);
    if (voice.cleaned) return;
    voice.cleaned = true;
    try {
      voice.source.onended = null;
    } catch {
      // Detached.
    }
    if (stopSource && !voice.stopped) {
      voice.stopped = true;
      try {
        voice.source.stop();
      } catch {
        // Already stopped.
      }
    }
    try {
      voice.source.disconnect();
    } catch {
      // Detached.
    }
    try {
      voice.gain.disconnect();
    } catch {
      // Detached.
    }
    if (voice.panner) {
      try {
        voice.panner.disconnect();
      } catch {
        // Detached.
      }
    }
  }

  private createPanner(pan: number | undefined): StereoPannerNode | null {
    const context = this.context;
    if (!context || pan === undefined || !Number.isFinite(pan) || Math.abs(pan) < 0.01) return null;
    if (typeof context.createStereoPanner !== 'function') return null;
    try {
      const panner = context.createStereoPanner();
      panner.pan.value = clamp(pan, -1, 1);
      return panner;
    } catch {
      return null;
    }
  }

  private fadeOutMusic(fadeSec: number): void {
    const handle = this.music;
    if (!handle) return;
    this.music = null;
    this.fadeOutMusicHandle(handle, fadeSec);
  }

  private fadeOutMusicHandle(handle: MusicHandle, fadeSec: number): void {
    const context = this.context;
    if (!context) {
      this.disconnectMusic(handle);
      return;
    }
    const now = context.currentTime;
    const fade = clamp(fadeSec, 0.01, 3);
    try {
      handle.gain.gain.cancelScheduledValues(now);
      handle.gain.gain.setValueAtTime(Math.max(handle.gain.gain.value, MIN_GAIN), now);
      handle.gain.gain.exponentialRampToValueAtTime(MIN_GAIN, now + fade);
      handle.source.stop(now + fade + 0.02);
      handle.source.onended = () => this.disconnectMusic(handle);
    } catch {
      this.disconnectMusic(handle);
    }
  }

  private disconnectMusic(handle: MusicHandle): void {
    try {
      handle.source.onended = null;
    } catch {
      // Detached.
    }
    try {
      handle.source.disconnect();
    } catch {
      // Detached.
    }
    try {
      handle.gain.disconnect();
    } catch {
      // Detached.
    }
  }

  private disconnectLoop(handle: LoopHandle): void {
    try {
      handle.source.onended = null;
    } catch {
      // Detached.
    }
    try {
      handle.source.disconnect();
    } catch {
      // Detached.
    }
    try {
      handle.gain.disconnect();
    } catch {
      // Detached.
    }
    if (handle.panner) {
      try {
        handle.panner.disconnect();
      } catch {
        // Detached.
      }
    }
  }

  private releaseGraph(): void {
    for (const node of this.busGains?.values() ?? []) {
      try {
        node.disconnect();
      } catch {
        // Detached.
      }
    }
    this.busGains = null;
    if (this.masterGain) {
      try {
        this.masterGain.disconnect();
      } catch {
        // Detached.
      }
      this.masterGain = null;
    }
  }

  private recordFailure(scope: string, error: unknown): void {
    this.failedCount += 1;
    const message = error instanceof Error ? error.message : String(error);
    this.lastError = `${scope}: ${message}`;
  }

  private loopGeneration = 0;
}
