// tools/audio/build-audio.mjs
// p0-sfx-spec.json을 읽고 masters/runtime/metadata/reports를 생성한다.
// Node 내장 모듈만 사용(네트워크/다운로드 없음). 모든 소리는 시드 PRNG로 합성.

import { readFileSync, writeFileSync, mkdirSync, existsSync, readdirSync, statSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import path from 'node:path';
import * as dsp from './dsp.mjs';
import * as recipes from './recipes.mjs';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const root = path.resolve(__dirname, '..', '..');

const specPath = path.join(root, 'ops', 'dispatch', '2026-11-22-audio', 'p0-sfx-spec.json');
const spec = JSON.parse(readFileSync(specPath, 'utf8').replace(/^\uFEFF/, ''));
const SR = spec.sampleRate; // 48000
const RUNTIME_BIT_DEPTH = spec.runtimeBitDepth; // 16
const MASTER_BIT_DEPTH = spec.masterBitDepth; // 24
const CHANNELS = spec.channels; // 1

const publicDir = path.join(root, 'public', 'assets', 'audio');
const masterDir = path.join(publicDir, 'masters');
const runtimeDir = path.join(publicDir, 'runtime');
const metadataDir = path.join(publicDir, 'metadata');
const reportsDir = path.join(publicDir, 'reports');

const RUNTIME_SUBDIRS = ['ui', 'foley', 'kitchen', 'alerts'];

// ---------- 디렉터리 생성 ----------
function ensureDir(dir) {
  if (!existsSync(dir)) mkdirSync(dir, { recursive: true });
}
for (const d of [masterDir, runtimeDir, metadataDir, reportsDir, ...RUNTIME_SUBDIRS.map((s) => path.join(runtimeDir, s))]) {
  ensureDir(d);
}

// ---------- 경로/메타데이터 헬퍼 ----------
function dirFor(fileName) {
  const prefixToDir = [
    ['ui_', 'ui'],
    ['player_', 'foley'],
    ['ingredient_', 'foley'],
    ['trash_', 'foley'],
    ['plate_', 'foley'],
    ['container_', 'foley'],
    ['chop_', 'kitchen'],
    ['cook_', 'kitchen'],
    ['wash_', 'kitchen'],
    ['fire_', 'alerts'],
    ['extinguisher_', 'alerts'],
    ['order_', 'alerts'],
    ['round_', 'alerts'],
    ['result_', 'alerts'],
    ['deliver_', 'alerts']
  ];
  for (const [prefix, dir] of prefixToDir) {
    if (fileName.startsWith(prefix)) return dir;
  }
  return 'foley';
}

function targetAmplitude(peakDb) {
  return Math.pow(10, peakDb / 20);
}

function ensureExactLength(samples, n) {
  if (samples.length === n) return samples;
  if (samples.length < n) {
    const p = new Float32Array(n);
    p.set(samples);
    return p;
  }
  return samples.subarray(0, n);
}

// ---------- 실행 ----------
const cues = {};
const generationLog = [];
let totalBytes = 0;
let failures = [];
const generatedFiles = []; // { variantId, file, cueId, uri, cueIdLabel, seed, peakDbfs, recipe, dirLabel }

for (const cue of spec.cues) {
  const cueId = cue.cueId;
  const mode = cue.mode;
  const bus = cue.bus;
  const gainDb = cue.gainDb;
  const variants = [];
  for (const file of cue.files) {
    const { file: fileName, recipe, durationSec, seed, peakDbfs, loop } = file;
    const dirName = dirFor(fileName);
    const dir = path.join(runtimeDir, dirName);
    const relPath = path.posix.join('runtime', dirName, `${fileName}.wav`);
    const uri = `/assets/audio/${relPath}`;
    const durationSamples = Math.max(1, Math.round(durationSec * SR));
    let samples = recipes[recipe](SR, durationSec, seed);
    samples = ensureExactLength(samples, durationSamples);

    // 루프: 200ms 크로스페이드 베이크 (시작/끝 파형 정오음)
    let loopInfo = null;
    if (mode === 'LOOP') {
      dsp.bakeLoop(samples, SR);
      loopInfo = { startSec: 0, endSec: durationSec };
    }

    // peakDbfs 목표 정규화
    const target = targetAmplitude(peakDbfs);
    dsp.scaleToPeak(samples, target);

    // 마스터(24-bit) + 런타임(16-bit)
    const masterBuf = dsp.writeWav(samples, { sampleRate: SR, bitDepth: MASTER_BIT_DEPTH, channels: CHANNELS });
    const runtimeBuf = dsp.writeWav(samples, { sampleRate: SR, bitDepth: RUNTIME_BIT_DEPTH, channels: CHANNELS });
    const masterPath = path.join(masterDir, `${fileName}.wav`);
    const runtimePath = path.join(runtimeDir, dirName, `${fileName}.wav`);
    writeFileSync(masterPath, masterBuf);
    writeFileSync(runtimePath, runtimeBuf);

    const masterSha = dsp.sha256(masterBuf);
    const runtimeSha = dsp.sha256(runtimeBuf);
    const fileSize = runtimeBuf.length;

    totalBytes += fileSize;

    const variant = {
      variantId: fileName,
      uri,
      sha256: runtimeSha,
      durationSec: durationSec.toFixed(3),
      channels: CHANNELS,
      sampleRate: SR,
      peakDbfs: parseFloat(peakDbfs.toFixed(1)),
      loop: loopInfo
    };
    if (!cues[cueId]) cues[cueId] = { cueId, bus, mode, gainDb, variants: [] };
    cues[cueId].variants.push(variant);

    generationLog.push({
      jobId: `${cueId}-${fileName}`,
      status: 'GENERATED',
      audioEventId: cueId,
      productionCardId: 'R01',
      file: fileName,
      recipe,
      seed,
      sampleRate: SR,
      durationSec: durationSec.toFixed(3),
      peakDbfs: parseFloat(peakDbfs.toFixed(1)),
      sourceSha256: runtimeSha,
      masterSha256: masterSha,
      generatedAt: new Date().toISOString()
    });

    generatedFiles.push({ variantId: fileName, cueId, recipe, seed, peakDbfs, fileSize, dirLabel: path.basename(dir), durationSec: durationSec.toFixed(3) });
  }
}

// ---------- 매니페스트 ----------
const manifest = {
  schemaVersion: '1.0.0',
  generatedAt: new Date().toISOString(),
  generator: 'tools/audio/build-audio.mjs',
  sampleRate: SR,
  bitDepth: RUNTIME_BIT_DEPTH,
  channels: CHANNELS,
  cues
};

const manifestPath = path.join(metadataDir, 'audio_manifest.json');
writeFileSync(manifestPath, JSON.stringify(manifest, null, 2) + '\n');

// ---------- 소스 원장 (CSV) ----------
const csvRows = ['asset_id,role,source_type,author,source_url,checked_at,license,original_sha256,edit_history'];
for (const gf of generatedFiles) {
  const row = [
    `P0-${gf.variantId}`,
    gf.cueId,
    'synthesized',
    'Orca audio pipeline',
    '',
    '2026-11-22',
    'original',
    '',
    `recipe=${gf.recipe}; seed=${gf.seed}; peak=${gf.peakDbfs}dBFS`
  ];
  csvRows.push(row.join(','));
}
writeFileSync(path.join(metadataDir, 'source_ledger.csv'), csvRows.join('\n') + '\n');

// ---------- 생성 로그 (JSONL) ----------
writeFileSync(path.join(metadataDir, 'generation_log.jsonl'), generationLog.map((l) => JSON.stringify(l)).join('\n') + '\n');

// ---------- 인벤토리 보고서 ----------
const cueSummary = {};
for (const gf of generatedFiles) {
  if (!cueSummary[gf.cueId]) cueSummary[gf.cueId] = { count: 0, dur: 0, peak: gf.peakDbfs, bytes: 0 };
  cueSummary[gf.cueId].count += 1;
  cueSummary[gf.cueId].dur += Number(gf.durationSec);
  cueSummary[gf.cueId].peak = Math.max(cueSummary[gf.cueId].peak, gf.peakDbfs);
  cueSummary[gf.cueId].bytes += gf.fileSize;
}
const totalSize = computedTotalSize(generatedFiles);
const invLines = [];
invLines.push('# P0 효과음 인벤토리');
invLines.push(`총 큐 수: ${Object.keys(cues).length}`);
invLines.push(`총 파일 수: ${generatedFiles.length}`);
invLines.push(`총 용량: ${(totalSize / 1024 / 1024).toFixed(2)} MB`);
invLines.push(`실패: 0 건`);
invLines.push('');
invLines.push('| cueId | bus | mode | files | 총길이(초) | peak(dBFS) | 용량(MB) |');
invLines.push('|---|---|---|---|---|---|---|');
for (const cueId of Object.keys(cues).sort()) {
  const s = cueSummary[cueId];
  invLines.push(`| ${cueId} | ${cues[cueId].bus} | ${cues[cueId].mode} | ${s.count} | ${s.dur.toFixed(2)} | ${s.peak.toFixed(1)} | ${(s.bytes / 1024 / 1024).toFixed(2)} |`);
}
writeFileSync(path.join(reportsDir, 'audio_inventory.md'), invLines.join('\n') + '\n');

console.log(`[build-audio] generated files: ${generatedFiles.length}`);
console.log(`[build-audio] total bytes: ${totalSize} (${(totalSize / 1024 / 1024).toFixed(2)} MB)`);
console.log(`[build-audio] cues: ${Object.keys(cues).length}, manifests: ${Object.keys(cues).length}`);

function computedTotalSize(files) {
  return files.reduce((acc, f) => acc + f.fileSize, 0);
}
