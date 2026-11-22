/**
 * Pure helpers for the kitchen audio runtime. Kept free of Web Audio and DOM so they can be
 * unit-tested in the node test environment (design doc 20.2, 20.3).
 */

import {
  AUDIO_CUE_PRIORITY,
  AUDIO_DEFAULT_PRIORITY,
  AUDIO_PITCH_LOCKED_CUES,
  type AudioPlayOptions
} from './audio-types';

export const MIN_GAIN = 0.0001;

export function dbToLinear(db: number): number {
  if (!Number.isFinite(db)) return 1;
  return 10 ** (db / 20);
}

export function linearToDb(value: number): number {
  if (!Number.isFinite(value) || value <= 0) return -Infinity;
  return 20 * Math.log10(value);
}

export function clamp(value: number, min: number, max: number): number {
  if (!Number.isFinite(value)) return min;
  return Math.max(min, Math.min(max, value));
}

/** FNV-1a over a string; stable across runs and platforms. */
export function hashString(value: string): number {
  let hash = 0x811c9dc5;
  for (let i = 0; i < value.length; i += 1) {
    hash ^= value.charCodeAt(i);
    hash = Math.imul(hash, 0x01000193);
  }
  return hash >>> 0;
}

/** 0..1 from a stable string. */
export function hashUnit(value: string): number {
  return hashString(value) / 0xffffffff;
}

export function priorityForCue(cueId: string): number {
  return AUDIO_CUE_PRIORITY[cueId] ?? AUDIO_DEFAULT_PRIORITY;
}

export function isPitchLockedCue(cueId: string): boolean {
  return AUDIO_PITCH_LOCKED_CUES.has(cueId);
}

/**
 * One-shots use a tiny rate variation to avoid machine-gun repetition. Pitched cues stay at 1.0.
 * The range is the design doc's `±0.5~1.5 semitone` starting point (about 0.971..1.029), narrowed
 * further so a repeated chop never sounds like a different tool.
 */
export function playbackRateForCue(cueId: string, seed: number, explicit?: number): number {
  if (explicit !== undefined && Number.isFinite(explicit)) {
    return clamp(explicit, 0.5, 2);
  }
  if (isPitchLockedCue(cueId)) return 1;
  const unit = hashUnit(`${cueId}:${seed}`);
  return 0.985 + unit * 0.03;
}

/** Dedup key for a confirmed event, or null when the caller did not supply an identity. */
export function dedupKeyFor(cueId: string, options: AudioPlayOptions): string | null {
  if (options.eventId) return `event:${options.eventId}|${cueId}`;
  if (options.correlationId) return `corr:${options.correlationId}|${cueId}`;
  return null;
}

/** Cooldown scope: per entity when an entity id exists, otherwise global. */
export function cooldownKeyFor(cueId: string, options: AudioPlayOptions): string {
  return `cd:${cueId}|${options.entityId ?? 'global'}`;
}

export function cooldownMsFor(cueId: string): number {
  if (cueId === 'player.step') return 90;
  if (cueId === 'player.dash') return 120;
  if (cueId.startsWith('ui.')) return 45;
  if (cueId === 'station.chop_crisp' || cueId === 'station.chop_wet' || cueId === 'station.chop_soft') {
    return 55;
  }
  if (cueId === 'station.chop_complete') return 120;
  if (cueId === 'wash.scrub') return 110;
  if (cueId === 'cook.warning') return 700;
  if (cueId === 'order.new' || cueId === 'order.expired') return 250;
  if (cueId === 'order.deliver_success' || cueId === 'order.deliver_reject') return 180;
  if (cueId.startsWith('ingredient.') || cueId.startsWith('plate.') || cueId.startsWith('container.')) {
    return 40;
  }
  return 60;
}

/**
 * Deterministic variant rotation. A cursor per cue guarantees that consecutive hits do not repeat
 * the same file, while the seed offset keeps two entities from always starting on the same sample.
 */
export function nextVariantIndex(
  cueId: string,
  variantCount: number,
  cursor: number,
  seed: number
): number {
  if (variantCount <= 1) return 0;
  const offset = hashString(`${cueId}:${seed}`) % variantCount;
  return (offset + cursor) % variantCount;
}

export interface DedupCache {
  readonly entries: Map<string, number>;
  readonly ttlMs: number;
  readonly maxEntries: number;
}

export function createDedupCache(ttlMs = 2500, maxEntries = 512): DedupCache {
  return { entries: new Map(), ttlMs, maxEntries };
}

/** Returns true when the key was already seen inside the TTL window. */
export function markDedup(cache: DedupCache, key: string, nowMs: number): boolean {
  const previous = cache.entries.get(key);
  if (previous !== undefined && nowMs - previous <= cache.ttlMs) {
    return true;
  }
  cache.entries.set(key, nowMs);
  if (cache.entries.size > cache.maxEntries) {
    const oldest = cache.entries.keys().next();
    if (!oldest.done) cache.entries.delete(oldest.value);
  }
  return false;
}

export interface VoiceCandidate {
  readonly priority: number;
  readonly startedAt: number;
}

/**
 * Picks the voice to steal when the SFX budget is full. Alerts may steal an equal-priority voice;
 * normal cues only steal a strictly lower one, matching design doc 20.2.
 */
export function pickVoiceToSteal(
  voices: readonly VoiceCandidate[],
  incomingPriority: number
): number | null {
  if (voices.length === 0) return null;
  let index = 0;
  for (let i = 1; i < voices.length; i += 1) {
    const a = voices[i];
    const b = voices[index];
    if (a.priority < b.priority || (a.priority === b.priority && a.startedAt < b.startedAt)) {
      index = i;
    }
  }
  const lowest = voices[index];
  const canSteal =
    lowest.priority < incomingPriority || (incomingPriority >= 80 && lowest.priority === incomingPriority);
  return canSteal ? index : null;
}

/** Linear intensity trim for machines: 0.65..1.0 so a low flame still reads as running. */
export function intensityGain(intensity01: number | undefined): number {
  if (intensity01 === undefined) return 1;
  return 0.65 + clamp(intensity01, 0, 1) * 0.35;
}

export function isValidManifestShape(value: unknown): value is {
  schemaVersion: string;
  sampleRate: number;
  bitDepth: number;
  channels: number;
  cues: Record<string, unknown>;
} {
  if (!value || typeof value !== 'object') return false;
  const record = value as Record<string, unknown>;
  if (typeof record.schemaVersion !== 'string') return false;
  if (typeof record.sampleRate !== 'number' || !Number.isFinite(record.sampleRate)) return false;
  if (typeof record.bitDepth !== 'number' || !Number.isFinite(record.bitDepth)) return false;
  if (typeof record.channels !== 'number' || !Number.isFinite(record.channels)) return false;
  if (!record.cues || typeof record.cues !== 'object' || Array.isArray(record.cues)) return false;
  return true;
}

/**
 * Maps a course preset id (Story 1-6, Kitchen34, or DLC) to its corresponding BGM cue id
 * per Overcooked2_Audio_Production_Design_KO.md Ch. 11 (MUS03-MUS10).
 */
export function resolveThemeBgmForCourse(courseId: string | null | undefined): string {
  const id = (courseId ?? '').toLowerCase();
  if (!id) return 'bgm.kitchen_base';
  if (id.includes('surf') || id.includes('beach') || id.includes('summer') || id.includes('blender')) {
    return 'bgm.beach';
  }
  if (id.includes('camp') || id.includes('grill')) {
    return 'bgm.camp';
  }
  if (id.includes('horde') || id.includes('hangry')) {
    return 'bgm.horde';
  }
  if (id.includes('carnival') || id.includes('hotdog')) {
    return 'bgm.carnival';
  }
  if (id.includes('winter') || id.includes('festive') || id.includes('snow')) {
    return 'bgm.winter';
  }
  if (
    id.includes('castle') ||
    id.includes('portal') ||
    id.includes('magic') ||
    id.includes('kevin') ||
    id.includes('temple')
  ) {
    return 'bgm.magic';
  }
  if (
    id.includes('raft') ||
    id.includes('river') ||
    id.includes('conveyor') ||
    id.includes('shuttle') ||
    id.includes('rotating')
  ) {
    return 'bgm.water';
  }
  return 'bgm.kitchen_base';
}

/** Deterministic multiplayer dedup eventId per design doc Ch. 18 (matchEpoch + eventSeq). */
export function multiplayerEventId(matchEpoch: number, eventSeq: number, cueId: string): string {
  return `mp:${matchEpoch}:${eventSeq}:${cueId}`;
}
