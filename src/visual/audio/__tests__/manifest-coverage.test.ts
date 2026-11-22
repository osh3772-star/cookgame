/**
 * Contract test between the game code and the produced audio assets (design doc 20장 검증).
 *
 * Two questions, in order:
 *  1. Does the code only emit cue ids that the production spec knows about? (always checked)
 *  2. Once the assets exist: does every spec cue have a manifest entry whose files are on disk with
 *     the recorded sha256? (checked as soon as `audio_manifest.json` is present)
 *
 * The asset build runs in a separate work order (`ops/dispatch/2026-11-22-audio/`), so the second
 * half skips instead of failing while the WAVs are still being generated.
 */

import { createHash } from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { describe, expect, it } from 'vitest';

const ROOT = process.cwd();
const SPEC_PATH = path.join(ROOT, 'ops/dispatch/2026-11-22-audio/p0-sfx-spec.json');
const MANIFEST_PATH = path.join(ROOT, 'public/assets/audio/metadata/audio_manifest.json');

/** Files that decide what the game plays. */
const SOURCE_FILES = [
  'src/visual/story16/Story16StateEngine.ts',
  'src/visual/story16/Story16PlayableApp.ts',
  'src/visual/audio/KitchenAudioBus.ts'
];

/** Call sites whose first string literal is a cue id. */
const CALL_PATTERNS = [
  /playEvent\(\s*'([^']+)'/g,
  /startLoop\(\s*'([^']+)'/g,
  /stopLoop\(\s*'([^']+)'/g,
  /setMusic\(\s*'([^']+)'/g,
  /startPattern\(\s*'([^']+)'/g,
  /emitAudioCue\(\s*'([^']+)'/g,
  /emitAudioLoopStart\(\s*'([^']+)'/g,
  /playUiCue\(\s*'([^']+)'/g
];

/**
 * Cue ids the code already emits but that are outside the P0 palette. `player.switch` is P1 in the
 * design doc's event table, so it stays silent until the P1 batch is produced.
 */
const PENDING_PALETTE = new Set(['player.switch']);

interface SpecFile {
  readonly file: string;
  readonly recipe: string;
  readonly durationSec: number;
}

interface SpecCue {
  readonly cueId: string;
  readonly bus: string;
  readonly mode: string;
  readonly files: readonly SpecFile[];
}

interface SpecDoc {
  readonly sampleRate: number;
  readonly runtimeBitDepth: number;
  readonly masterBitDepth: number;
  readonly channels: number;
  readonly cues: readonly SpecCue[];
}

function readSpec(): SpecDoc {
  return JSON.parse(fs.readFileSync(SPEC_PATH, 'utf8')) as SpecDoc;
}

function emittedCueIds(): Map<string, Set<string>> {
  const found = new Map<string, Set<string>>();
  for (const relative of SOURCE_FILES) {
    const source = fs.readFileSync(path.join(ROOT, relative), 'utf8');
    for (const pattern of CALL_PATTERNS) {
      pattern.lastIndex = 0;
      for (const match of source.matchAll(pattern)) {
        const cueId = match[1];
        const files = found.get(cueId) ?? new Set<string>();
        files.add(path.basename(relative));
        found.set(cueId, files);
      }
    }
  }
  return found;
}

describe('audio production spec', () => {
  it('keeps the 55-cue P0 contract at 48 kHz mono', () => {
    const spec = readSpec();
    expect(spec.cues).toHaveLength(55);
    expect(spec.sampleRate).toBe(48000);
    expect(spec.channels).toBe(1);
    expect(spec.runtimeBitDepth).toBe(16);
    expect(spec.masterBitDepth).toBe(24);
    expect(new Set(spec.cues.map((cue) => cue.cueId)).size).toBe(55);
  });

  it('gives every cue at least one file and never reuses a file name', () => {
    const spec = readSpec();
    const fileNames = new Set<string>();
    for (const cue of spec.cues) {
      expect(cue.files.length, cue.cueId).toBeGreaterThan(0);
      for (const file of cue.files) {
        expect(file.durationSec, `${cue.cueId}/${file.file}`).toBeGreaterThan(0);
        expect(fileNames.has(file.file), `${cue.cueId}/${file.file} is duplicated`).toBe(false);
        fileNames.add(file.file);
      }
    }
  });
});

describe('code → spec cue coverage', () => {
  it('only emits cue ids the spec produces (or a documented pending one)', () => {
    const specIds = new Set(readSpec().cues.map((cue) => cue.cueId));
    const unknown: string[] = [];
    for (const [cueId, files] of emittedCueIds()) {
      if (specIds.has(cueId)) continue;
      if (cueId.startsWith('music.')) continue;
      if (PENDING_PALETTE.has(cueId)) continue;
      unknown.push(`${cueId} (${[...files].join(', ')})`);
    }
    expect(unknown, `cue ids with no asset in the P0 spec: ${unknown.join(' / ')}`).toEqual([]);
  });

  it('plays every P0 UI and core gameplay cue somewhere in the code', () => {
    // Broad literal scan: some cues are chosen by a ternary or returned from a helper, so the
    // call-site pattern above would miss them.
    const emitted = new Set<string>();
    for (const relative of SOURCE_FILES) {
      const source = fs.readFileSync(path.join(ROOT, relative), 'utf8');
      for (const match of source.matchAll(/'([a-z][a-z0-9_]*(?:\.[a-z][a-z0-9_]*)+)'/g)) {
        emitted.add(match[1]);
      }
    }
    // These are the cues a Story 1-6 round cannot finish without; a missing emission means silence.
    const required = [
      'ui.hover',
      'ui.click',
      'ui.confirm',
      'ui.back',
      'player.step',
      'player.dash',
      'ingredient.pickup',
      'ingredient.place',
      'ingredient.take_source',
      'station.chop_crisp',
      'station.chop_complete',
      'cook.boil',
      'cook.ready',
      'wash.start',
      'wash.scrub',
      'wash.complete',
      'trash.food',
      'order.new',
      'order.expired',
      'order.deliver_success',
      'order.deliver_reject',
      'round.go',
      'round.time_warning',
      'round.time_up',
      'result.star',
      'result.success',
      'result.failure'
    ];
    const missing = required.filter((cueId) => !emitted.has(cueId));
    expect(missing, `P0 cues with no emission point: ${missing.join(', ')}`).toEqual([]);
  });
});

const manifestExists = fs.existsSync(MANIFEST_PATH);

describe.skipIf(!manifestExists)('produced manifest', () => {
  interface ManifestVariant {
    readonly variantId: string;
    readonly uri: string;
    readonly sha256: string;
    readonly durationSec: number;
    readonly channels: number;
    readonly sampleRate: number;
  }
  interface Manifest {
    readonly schemaVersion: string;
    readonly sampleRate: number;
    readonly bitDepth: number;
    readonly channels: number;
    readonly cues: Record<string, { variants: readonly ManifestVariant[] }>;
  }

  const readManifest = (): Manifest =>
    JSON.parse(fs.readFileSync(MANIFEST_PATH, 'utf8')) as Manifest;

  it('declares 48 kHz mono at the runtime bit depth', () => {
    const manifest = readManifest();
    expect(manifest.sampleRate).toBe(48000);
    expect(manifest.channels).toBe(1);
    expect(manifest.bitDepth).toBe(16);
    expect(typeof manifest.schemaVersion).toBe('string');
  });

  it('covers every cue in the spec', () => {
    const manifest = readManifest();
    const missing = readSpec()
      .cues.map((cue) => cue.cueId)
      .filter((cueId) => !manifest.cues[cueId]?.variants?.length);
    expect(missing, `spec cues missing from the manifest: ${missing.join(', ')}`).toEqual([]);
  });

  it('points every variant at a file whose sha256 matches', () => {
    const manifest = readManifest();
    const problems: string[] = [];
    for (const [cueId, entry] of Object.entries(manifest.cues)) {
      for (const variant of entry.variants ?? []) {
        const relative = variant.uri.replace(/^\/+/, '');
        const full = path.join(ROOT, 'public', relative);
        if (!fs.existsSync(full)) {
          problems.push(`${cueId}/${variant.variantId}: missing ${relative}`);
          continue;
        }
        const actual = createHash('sha256').update(fs.readFileSync(full)).digest('hex');
        if (actual !== variant.sha256) {
          problems.push(`${cueId}/${variant.variantId}: sha256 mismatch`);
        }
        if (variant.sampleRate !== 48000 || variant.channels !== 1) {
          problems.push(`${cueId}/${variant.variantId}: ${variant.sampleRate} Hz / ${variant.channels} ch`);
        }
      }
    }
    expect(problems, problems.join('\n')).toEqual([]);
  });
});
