import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { describe, expect, it } from 'vitest';

const ROOT = process.cwd();
const PUBLIC_DIR = path.join(ROOT, 'public');
const META_DIR = path.join(ROOT, 'public/assets/audio/metadata');

const P0_MANIFEST_PATH = path.join(META_DIR, 'audio_manifest.json');
const EXT_MANIFEST_PATH = path.join(META_DIR, 'extended_audio_manifest.json');
const BGM_MANIFEST_PATH = path.join(META_DIR, 'bgm_manifest.json');
const BGM_THEMES_MANIFEST_PATH = path.join(META_DIR, 'bgm_themes_manifest.json');
const EXT_LEDGER_PATH = path.join(META_DIR, 'extended_source_ledger.csv');

interface ManifestVariant {
  readonly variantId: string;
  readonly uri: string;
  readonly sha256: string;
  readonly durationSec: number;
  readonly channels: number;
  readonly sampleRate: number;
}

interface ManifestCue {
  readonly cueId: string;
  readonly bus: string;
  readonly mode: string;
  readonly variants: readonly ManifestVariant[];
}

interface AudioManifestFile {
  readonly schemaVersion: string;
  readonly sampleRate: number;
  readonly bitDepth: number;
  readonly channels: number;
  readonly cues: Record<string, ManifestCue>;
}

function readJson<T>(filePath: string): T {
  return JSON.parse(fs.readFileSync(filePath, 'utf8')) as T;
}

function parseWavHeader(buffer: Buffer, filePath: string) {
  if (buffer.length < 44) throw new Error(`File too short: ${filePath}`);
  if (buffer.toString('ascii', 0, 4) !== 'RIFF') throw new Error(`Not a RIFF file: ${filePath}`);
  if (buffer.toString('ascii', 8, 12) !== 'WAVE') throw new Error(`Not a WAVE file: ${filePath}`);
  if (buffer.toString('ascii', 12, 16) !== 'fmt ') throw new Error(`No fmt chunk: ${filePath}`);

  const audioFormat = buffer.readUInt16LE(20);
  if (audioFormat !== 1) throw new Error(`Not PCM format: ${filePath}`);

  const channels = buffer.readUInt16LE(22);
  const sampleRate = buffer.readUInt32LE(24);
  const bitDepth = buffer.readUInt16LE(34);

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

describe('Extended Audio Asset Integrity (144 SFX + 11 BGM)', () => {
  it('combines audio_manifest.json (55) and extended_audio_manifest.json (89) into 144 unique SFX cues', () => {
    expect(fs.existsSync(P0_MANIFEST_PATH), 'audio_manifest.json 존재').toBe(true);
    expect(fs.existsSync(EXT_MANIFEST_PATH), 'extended_audio_manifest.json 존재').toBe(true);

    const p0 = readJson<AudioManifestFile>(P0_MANIFEST_PATH);
    const ext = readJson<AudioManifestFile>(EXT_MANIFEST_PATH);

    const p0Ids = Object.keys(p0.cues);
    const extIds = Object.keys(ext.cues);

    expect(p0Ids.length, 'P0 매니페스트 55개 큐').toBe(55);
    expect(extIds.length, '확장 매니페스트 89개 큐').toBe(89);

    const combined = new Set([...p0Ids, ...extIds]);
    expect(combined.size, 'P0 + 확장 합산 144개 고유 SFX 큐').toBe(144);
  });

  it('combines bgm_manifest.json (4) and bgm_themes_manifest.json (7) into all 11 BGM tracks', () => {
    expect(fs.existsSync(BGM_MANIFEST_PATH), 'bgm_manifest.json 존재').toBe(true);
    expect(fs.existsSync(BGM_THEMES_MANIFEST_PATH), 'bgm_themes_manifest.json 존재').toBe(true);

    const baseBgm = readJson<AudioManifestFile>(BGM_MANIFEST_PATH);
    const themeBgm = readJson<AudioManifestFile>(BGM_THEMES_MANIFEST_PATH);

    const baseIds = Object.keys(baseBgm.cues);
    const themeIds = Object.keys(themeBgm.cues);

    expect(baseIds.length, '기본 BGM 매니페스트 4트랙').toBe(4);
    expect(themeIds.length, '테마 BGM 매니페스트 7트랙').toBe(7);

    const allBgm = new Set([...baseIds, ...themeIds]);
    expect(allBgm.size, '총 11개 고유 BGM 트랙').toBe(11);

    const expectedTracks = [
      'bgm.menu',
      'bgm.worldmap',
      'bgm.kitchen_base',
      'bgm.kitchen_hurry',
      'bgm.magic',
      'bgm.water',
      'bgm.beach',
      'bgm.camp',
      'bgm.horde',
      'bgm.carnival',
      'bgm.winter'
    ];
    for (const trackId of expectedTracks) {
      expect(allBgm.has(trackId), `필수 BGM 트랙 포함: ${trackId}`).toBe(true);
    }
  });

  it('verifies every variant in extended_audio_manifest.json and bgm_themes_manifest.json has valid 48kHz 16-bit mono WAV and matching sha256', () => {
    const ext = readJson<AudioManifestFile>(EXT_MANIFEST_PATH);
    const themeBgm = readJson<AudioManifestFile>(BGM_THEMES_MANIFEST_PATH);

    const manifests: readonly { name: string; doc: AudioManifestFile }[] = [
      { name: 'extended_audio_manifest.json', doc: ext },
      { name: 'bgm_themes_manifest.json', doc: themeBgm }
    ];

    let totalChecked = 0;
    for (const { name, doc } of manifests) {
      for (const [cueId, cue] of Object.entries(doc.cues)) {
        expect(cue.variants.length, `${name}/${cueId} 변형 1개 이상`).toBeGreaterThan(0);
        for (const variant of cue.variants) {
          const relative = variant.uri.replace(/^\/+/, '');
          const filePath = path.join(PUBLIC_DIR, relative);
          expect(fs.existsSync(filePath), `WAV 파일 존재: ${relative}`).toBe(true);

          const buffer = fs.readFileSync(filePath);
          const header = parseWavHeader(buffer, filePath);
          expect(header.sampleRate, `${cueId} 샘플레이트 48kHz`).toBe(48000);
          expect(header.bitDepth, `${cueId} 비트 심도 16-bit`).toBe(16);
          expect(header.channels, `${cueId} 모노 채널`).toBe(1);
          expect(header.dataSize, `${cueId} 오디오 데이터 존재`).toBeGreaterThan(0);

          const actualSha = crypto.createHash('sha256').update(buffer).digest('hex');
          expect(actualSha, `${cueId}/${variant.variantId} sha256 일치`).toBe(variant.sha256);
          totalChecked += 1;
        }
      }
    }

    expect(totalChecked, '89개 확장 SFX + 7개 테마 BGM = 최소 96개 변형 검증').toBeGreaterThanOrEqual(96);
  });

  it('verifies extended_source_ledger.csv has header + 89 rows all marked freesound_cc0 and CC0 1.0', () => {
    expect(fs.existsSync(EXT_LEDGER_PATH), 'extended_source_ledger.csv 존재').toBe(true);
    const content = fs.readFileSync(EXT_LEDGER_PATH, 'utf8');
    const lines = content
      .split('\n')
      .map((l) => l.trim())
      .filter((l) => l.length > 0);

    expect(lines.length, '헤더 1행 + 데이터 89행 = 90행').toBe(90);

    const dataRows = lines.slice(1);
    for (let i = 0; i < dataRows.length; i += 1) {
      const row = dataRows[i];
      expect(row.includes('freesound_cc0'), `행 ${i + 1} freesound_cc0 표기`).toBe(true);
      expect(row.includes('CC0 1.0'), `행 ${i + 1} CC0 1.0 라이선스 표기`).toBe(true);
    }
  });
});
