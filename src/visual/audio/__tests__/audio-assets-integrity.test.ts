import fs from 'node:fs';
import path from 'node:path';
import { describe, expect, it } from 'vitest';

const ROOT = process.cwd();
const SPEC_PATH = path.join(ROOT, 'ops/dispatch/2026-11-22-audio/p0-sfx-spec.json');
const MANIFEST_PATH = path.join(ROOT, 'public/assets/audio/metadata/audio_manifest.json');
const PUBLIC_DIR = path.join(ROOT, 'public');
const LEDGER_PATH = path.join(ROOT, 'public/assets/audio/metadata/source_ledger.csv');
const GEN_LOG_PATH = path.join(ROOT, 'public/assets/audio/metadata/generation_log.jsonl');

interface AudioManifest {
  readonly cues: Record<string, {
    readonly variants: readonly {
      readonly uri: string;
    }[];
  }>;
}

interface P0Spec {
  readonly cues: readonly {
    readonly files: readonly unknown[];
  }[];
}

function parseWavHeader(buffer: Buffer, filePath: string) {
  if (buffer.length < 44) throw new Error(`File too short: ${filePath}`);
  const riff = buffer.toString('ascii', 0, 4);
  if (riff !== 'RIFF') throw new Error(`Not a RIFF file: ${filePath}`);
  const wave = buffer.toString('ascii', 8, 12);
  if (wave !== 'WAVE') throw new Error(`Not a WAVE file: ${filePath}`);
  const fmt = buffer.toString('ascii', 12, 16);
  if (fmt !== 'fmt ') throw new Error(`No fmt chunk: ${filePath}`);

  const audioFormat = buffer.readUInt16LE(20);
  if (audioFormat !== 1) throw new Error(`Not PCM format: ${filePath}`);

  const channels = buffer.readUInt16LE(22);
  const sampleRate = buffer.readUInt32LE(24);
  const bitDepth = buffer.readUInt16LE(34);

  // Find data chunk
  let offset = 12;
  let dataSize = 0;
  while (offset < buffer.length - 8) {
    const chunkId = buffer.toString('ascii', offset, offset + 4);
    const chunkSize = buffer.readUInt32LE(offset + 4);
    if (chunkId === 'data') {
      dataSize = chunkSize;
      break;
    }
    offset += 8 + chunkSize;
  }

  return { channels, sampleRate, bitDepth, dataSize };
}

describe('Audio Asset Integrity', () => {
  let spec: P0Spec;
  let manifest: AudioManifest;

  it('parses audio_manifest.json and p0-sfx-spec.json cleanly', () => {
    expect(fs.existsSync(SPEC_PATH)).toBe(true);
    expect(fs.existsSync(MANIFEST_PATH)).toBe(true);
    spec = JSON.parse(fs.readFileSync(SPEC_PATH, 'utf8'));
    manifest = JSON.parse(fs.readFileSync(MANIFEST_PATH, 'utf8'));
  });

  it('manifest matches 55 cues and 96 total variants from spec', () => {
    expect(Object.keys(manifest.cues).length).toBe(55);
    expect(spec.cues.length).toBe(55);

    let manifestVariantCount = 0;
    for (const cueId in manifest.cues) {
      manifestVariantCount += manifest.cues[cueId].variants.length;
    }

    let specVariantCount = 0;
    for (const cue of spec.cues) {
      specVariantCount += cue.files.length;
    }

    expect(manifestVariantCount).toBe(96);
    expect(specVariantCount).toBe(96);
  });

  it('every variant uri resolves to an existing WAV with valid RIFF/WAVE PCM header', () => {
    let checkedCount = 0;
    for (const cueId in manifest.cues) {
      for (const variant of manifest.cues[cueId].variants) {
        const filePath = path.join(PUBLIC_DIR, variant.uri);
        expect(fs.existsSync(filePath), `File missing: ${filePath}`).toBe(true);

        const buffer = fs.readFileSync(filePath);
        const header = parseWavHeader(buffer, filePath);

        expect(header.sampleRate).toBe(48000);
        expect(header.bitDepth).toBe(16);
        expect(header.channels).toBe(1);
        expect(header.dataSize).toBeGreaterThan(0);
        checkedCount++;
      }
    }
    expect(checkedCount).toBe(96);
  });

  it('source_ledger.csv has header + 96 data rows', () => {
    expect(fs.existsSync(LEDGER_PATH)).toBe(true);
    const content = fs.readFileSync(LEDGER_PATH, 'utf8');
    const lines = content.split('\n').map(l => l.trim()).filter(l => l.length > 0);
    // Header + 96 rows = 97 lines
    expect(lines.length).toBe(97);
  });

  it('generation_log.jsonl has 103 valid JSON lines (96 SFX variants + 7 Lyria BGM urgent)', () => {
    expect(fs.existsSync(GEN_LOG_PATH)).toBe(true);
    const content = fs.readFileSync(GEN_LOG_PATH, 'utf8');
    const lines = content.split('\n').map(l => l.trim()).filter(l => l.length > 0);
    // 96 SFX variant entries + 7 Lyria BGM urgent entries = 103 lines
    expect(lines.length).toBe(103);
    
    for (const line of lines) {
      expect(() => JSON.parse(line)).not.toThrow();
    }
  });
});
