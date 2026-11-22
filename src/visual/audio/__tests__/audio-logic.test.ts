import { describe, expect, it } from 'vitest';
import {
  clamp,
  cooldownKeyFor,
  cooldownMsFor,
  createDedupCache,
  dbToLinear,
  dedupKeyFor,
  hashString,
  hashUnit,
  intensityGain,
  isPitchLockedCue,
  isValidManifestShape,
  linearToDb,
  markDedup,
  nextVariantIndex,
  pickVoiceToSteal,
  playbackRateForCue,
  priorityForCue
} from '../audio-logic';

describe('audio-logic: gain conversion', () => {
  it('treats 0 dB as unity and -6 dB as about half amplitude', () => {
    expect(dbToLinear(0)).toBe(1);
    expect(dbToLinear(-6)).toBeCloseTo(0.501187, 5);
    expect(dbToLinear(6)).toBeCloseTo(1.995262, 5);
  });

  it('returns 1 for a non-finite dB value instead of NaN', () => {
    expect(dbToLinear(Number.POSITIVE_INFINITY)).toBe(1);
    expect(dbToLinear(Number.NaN)).toBe(1);
  });

  it('round-trips linear to dB', () => {
    expect(linearToDb(1)).toBeCloseTo(0, 10);
    expect(linearToDb(0.5)).toBeCloseTo(-6.0206, 3);
    expect(linearToDb(dbToLinear(-12))).toBeCloseTo(-12, 10);
  });

  it('maps zero and negative linear gain to -Infinity', () => {
    expect(linearToDb(0)).toBe(Number.NEGATIVE_INFINITY);
    expect(linearToDb(-0.5)).toBe(Number.NEGATIVE_INFINITY);
    expect(linearToDb(Number.NaN)).toBe(Number.NEGATIVE_INFINITY);
  });
});

describe('audio-logic: clamp', () => {
  it('clamps to the closed range', () => {
    expect(clamp(-1, 0, 1)).toBe(0);
    expect(clamp(2, 0, 1)).toBe(1);
    expect(clamp(0.25, 0, 1)).toBe(0.25);
  });

  it('falls back to min for NaN', () => {
    expect(clamp(Number.NaN, 0.3, 1)).toBe(0.3);
  });
});

describe('audio-logic: hashing', () => {
  it('matches the FNV-1a 32-bit reference values', () => {
    expect(hashString('a')).toBe(0xe40c292c);
    expect(hashString('foobar')).toBe(0xbf9cf968);
  });

  it('is deterministic and unsigned', () => {
    const first = hashString('station.chop_crisp:7');
    const second = hashString('station.chop_crisp:7');
    expect(first).toBe(second);
    expect(first).toBeGreaterThanOrEqual(0);
    expect(first).toBeLessThanOrEqual(0xffffffff);
  });

  it('keeps hashUnit inside [0, 1)', () => {
    for (const seed of ['a', 'b', 'pot:1', 'order.new:42', '']) {
      const unit = hashUnit(seed);
      expect(unit).toBeGreaterThanOrEqual(0);
      expect(unit).toBeLessThan(1);
    }
  });

  it('gives different units for different strings', () => {
    expect(hashUnit('pot:1')).not.toBe(hashUnit('pot:2'));
  });
});

describe('audio-logic: cue metadata', () => {
  it('reads priority from the table and falls back to 50', () => {
    expect(priorityForCue('round.time_up')).toBe(100);
    expect(priorityForCue('player.step')).toBe(25);
    expect(priorityForCue('unknown.cue')).toBe(50);
  });

  it('marks the designed pitch-locked cues', () => {
    for (const cueId of ['ui.confirm', 'cook.ready', 'round.time_up', 'result.star']) {
      expect(isPitchLockedCue(cueId)).toBe(true);
    }
    expect(isPitchLockedCue('station.chop_crisp')).toBe(false);
    expect(isPitchLockedCue('player.step')).toBe(false);
  });
});

describe('audio-logic: playback rate', () => {
  it('never varies a pitch-locked cue', () => {
    for (let seed = 0; seed < 20; seed += 1) {
      expect(playbackRateForCue('cook.ready', seed)).toBe(1);
      expect(playbackRateForCue('round.go', seed)).toBe(1);
    }
  });

  it('varies a normal cue inside ±1.5% and is stable per seed', () => {
    for (let seed = 0; seed < 50; seed += 1) {
      const rate = playbackRateForCue('station.chop_crisp', seed);
      expect(rate).toBeGreaterThanOrEqual(0.985);
      expect(rate).toBeLessThanOrEqual(1.015);
      expect(playbackRateForCue('station.chop_crisp', seed)).toBe(rate);
    }
  });

  it('honours an explicit rate and clamps it', () => {
    expect(playbackRateForCue('station.chop_crisp', 3, 1.2)).toBe(1.2);
    expect(playbackRateForCue('station.chop_crisp', 3, 0.1)).toBe(0.5);
    expect(playbackRateForCue('station.chop_crisp', 3, 5)).toBe(2);
  });

  it('ignores a non-finite explicit rate', () => {
    const rate = playbackRateForCue('station.chop_crisp', 3, Number.NaN);
    expect(rate).toBeGreaterThanOrEqual(0.985);
    expect(rate).toBeLessThanOrEqual(1.015);
  });
});

describe('audio-logic: dedup and cooldown keys', () => {
  it('prefers the confirmed event id', () => {
    expect(dedupKeyFor('ingredient.pickup', { eventId: 's16:12' })).toBe('event:s16:12|ingredient.pickup');
  });

  it('falls back to the correlation id', () => {
    expect(dedupKeyFor('ingredient.pickup', { correlationId: 'c-9' })).toBe('corr:c-9|ingredient.pickup');
  });

  it('returns null when the caller gave no identity', () => {
    expect(dedupKeyFor('ingredient.pickup', { entityId: 'pot:1' })).toBeNull();
    expect(dedupKeyFor('ingredient.pickup', {})).toBeNull();
  });

  it('scopes the cooldown per entity, else globally', () => {
    expect(cooldownKeyFor('player.step', { entityId: 'chef_a' })).toBe('cd:player.step|chef_a');
    expect(cooldownKeyFor('player.step', {})).toBe('cd:player.step|global');
  });
});

describe('audio-logic: cooldown windows', () => {
  it('matches the designed windows', () => {
    expect(cooldownMsFor('player.step')).toBe(90);
    expect(cooldownMsFor('player.dash')).toBe(120);
    expect(cooldownMsFor('ui.click')).toBe(45);
    expect(cooldownMsFor('ui.hover')).toBe(45);
    expect(cooldownMsFor('station.chop_crisp')).toBe(55);
    expect(cooldownMsFor('station.chop_wet')).toBe(55);
    expect(cooldownMsFor('station.chop_soft')).toBe(55);
    expect(cooldownMsFor('station.chop_complete')).toBe(120);
    expect(cooldownMsFor('wash.scrub')).toBe(110);
    expect(cooldownMsFor('cook.warning')).toBe(700);
    expect(cooldownMsFor('order.new')).toBe(250);
    expect(cooldownMsFor('order.expired')).toBe(250);
    expect(cooldownMsFor('order.deliver_success')).toBe(180);
    expect(cooldownMsFor('order.deliver_reject')).toBe(180);
    expect(cooldownMsFor('ingredient.place')).toBe(40);
    expect(cooldownMsFor('plate.pickup')).toBe(40);
    expect(cooldownMsFor('container.pickup')).toBe(40);
  });

  it('falls back to the 60 ms default for unlisted cues', () => {
    expect(cooldownMsFor('cook.boil')).toBe(60);
    expect(cooldownMsFor('mystery.cue')).toBe(60);
  });
});

describe('audio-logic: variant rotation', () => {
  it('always uses the only variant when there is one', () => {
    expect(nextVariantIndex('ui.click', 1, 0, 0)).toBe(0);
    expect(nextVariantIndex('ui.click', 1, 7, 3)).toBe(0);
  });

  it('cycles every variant without repeating inside one full turn', () => {
    const seen = new Set<number>();
    for (let cursor = 0; cursor < 4; cursor += 1) {
      seen.add(nextVariantIndex('station.chop_crisp', 4, cursor, 11));
    }
    expect(seen.size).toBe(4);
    expect([...seen].every((index) => index >= 0 && index < 4)).toBe(true);
  });

  it('wraps and stays deterministic', () => {
    expect(nextVariantIndex('ui.click', 3, 4, 2)).toBe(nextVariantIndex('ui.click', 3, 1, 2));
    expect(nextVariantIndex('ui.click', 3, 1, 2)).toBe(nextVariantIndex('ui.click', 3, 1, 2));
  });

  it('starts different seeds on different offsets for a 4-variant cue', () => {
    const offsets = new Set<number>();
    for (let seed = 0; seed < 16; seed += 1) {
      offsets.add(nextVariantIndex('station.chop_crisp', 4, 0, seed));
    }
    expect(offsets.size).toBeGreaterThan(1);
  });
});

describe('audio-logic: dedup cache', () => {
  it('suppresses a repeat inside the TTL and allows it after', () => {
    const cache = createDedupCache(2500, 512);
    expect(markDedup(cache, 'event:a|cue', 0)).toBe(false);
    expect(markDedup(cache, 'event:a|cue', 1000)).toBe(true);
    expect(markDedup(cache, 'event:a|cue', 3000)).toBe(false);
  });

  it('treats the TTL boundary as still deduped', () => {
    const cache = createDedupCache(100, 8);
    expect(markDedup(cache, 'k', 0)).toBe(false);
    expect(markDedup(cache, 'k', 100)).toBe(true);
    expect(markDedup(cache, 'k', 101)).toBe(false);
  });

  it('keeps unrelated keys independent', () => {
    const cache = createDedupCache(2500, 512);
    expect(markDedup(cache, 'event:a|cue', 0)).toBe(false);
    expect(markDedup(cache, 'event:b|cue', 0)).toBe(false);
  });

  it('evicts the oldest entry past the size cap', () => {
    const cache = createDedupCache(2500, 2);
    markDedup(cache, 'a', 0);
    markDedup(cache, 'b', 1);
    markDedup(cache, 'c', 2);
    expect(cache.entries.size).toBe(2);
    expect(cache.entries.has('a')).toBe(false);
    expect(cache.entries.has('b')).toBe(true);
    expect(cache.entries.has('c')).toBe(true);
  });
});

describe('audio-logic: voice stealing', () => {
  it('does nothing when no voice is playing', () => {
    expect(pickVoiceToSteal([], 50)).toBeNull();
  });

  it('steals a strictly lower priority voice', () => {
    expect(pickVoiceToSteal([{ priority: 30, startedAt: 5 }], 50)).toBe(0);
  });

  it('refuses an equal priority voice for a normal cue', () => {
    expect(
      pickVoiceToSteal(
        [
          { priority: 50, startedAt: 0 },
          { priority: 50, startedAt: 1 }
        ],
        50
      )
    ).toBeNull();
  });

  it('lets an alert (>= 80) steal an equal priority voice', () => {
    expect(
      pickVoiceToSteal(
        [
          { priority: 80, startedAt: 9 },
          { priority: 80, startedAt: 3 }
        ],
        80
      )
    ).toBe(1);
  });

  it('picks the lowest priority, breaking ties by the oldest start', () => {
    const voices = [
      { priority: 60, startedAt: 0 },
      { priority: 20, startedAt: 8 },
      { priority: 20, startedAt: 2 }
    ];
    expect(pickVoiceToSteal(voices, 50)).toBe(2);
  });
});

describe('audio-logic: intensity trim', () => {
  it('returns full gain when intensity is omitted', () => {
    expect(intensityGain(undefined)).toBe(1);
  });

  it('maps 0..1 onto 0.65..1.0', () => {
    expect(intensityGain(0)).toBeCloseTo(0.65, 10);
    expect(intensityGain(0.5)).toBeCloseTo(0.825, 10);
    expect(intensityGain(1)).toBe(1);
  });

  it('clamps out-of-range intensity', () => {
    expect(intensityGain(-3)).toBeCloseTo(0.65, 10);
    expect(intensityGain(4)).toBe(1);
  });
});

describe('audio-logic: manifest shape', () => {
  const valid = {
    schemaVersion: '1.0.0',
    sampleRate: 48000,
    bitDepth: 16,
    channels: 1,
    cues: { 'ui.click': { cueId: 'ui.click' } }
  };

  it('accepts a well-formed manifest', () => {
    expect(isValidManifestShape(valid)).toBe(true);
  });

  it('rejects missing or malformed headers', () => {
    expect(isValidManifestShape(null)).toBe(false);
    expect(isValidManifestShape(undefined)).toBe(false);
    expect(isValidManifestShape('manifest')).toBe(false);
    expect(isValidManifestShape({ ...valid, schemaVersion: 1 })).toBe(false);
    expect(isValidManifestShape({ ...valid, sampleRate: '48000' })).toBe(false);
    expect(isValidManifestShape({ ...valid, bitDepth: Number.NaN })).toBe(false);
    expect(isValidManifestShape({ ...valid, channels: undefined })).toBe(false);
  });

  it('rejects a cues field that is not a plain object', () => {
    expect(isValidManifestShape({ ...valid, cues: undefined })).toBe(false);
    expect(isValidManifestShape({ ...valid, cues: null })).toBe(false);
    expect(isValidManifestShape({ ...valid, cues: [] })).toBe(false);
    expect(isValidManifestShape({ ...valid, cues: 'ui.click' })).toBe(false);
  });

  it('accepts an empty cues object (shape only, content is validated elsewhere)', () => {
    expect(isValidManifestShape({ ...valid, cues: {} })).toBe(true);
  });
});
