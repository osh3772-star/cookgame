// tools/audio/validate-audio.mjs
// 도구 산출물을 검증하고 결과를 reports/asset_validation.json으로 기록한다.
// 실패 시 exit code 1, 성공 시 exit code 0과 PASS 출력.

import { readFileSync, writeFileSync, existsSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { fileURLToPath } from 'node:url';
import path from 'node:path';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const root = path.resolve(__dirname, '..', '..');

const specPath = path.join(root, 'ops', 'dispatch', '2026-11-22-audio', 'p0-sfx-spec.json');
const spec = JSON.parse(readFileSync(specPath, 'utf8').replace(/^\uFEFF/, ''));
const manifestPath = path.join(root, 'public', 'assets', 'audio', 'metadata', 'audio_manifest.json');
const manifest = JSON.parse(readFileSync(manifestPath, 'utf8').replace(/^\uFEFF/, ''));
const runtimeDir = path.join(root, 'public', 'assets', 'audio', 'runtime');

const results = [];
let allPass = true;

function check(name, ok, detail = '') {
  results.push({ name, pass: !!ok, detail });
  if (!ok) allPass = false;
}

function readWavSamples(buf) {
  if (buf.length < 44) throw new Error('파일 크기가 너무 작습니다');
  if (buf.toString('utf8', 0, 4) !== 'RIFF') throw new Error('RIFF 헤더 오류');
  if (buf.toString('utf8', 8, 12) !== 'WAVE') throw new Error('WAVE 헤더 오류');
  let offset = 12;
  let sampleRate = 0;
  let channels = 0;
  let bitsPerSample = 0;
  let dataOffset = -1;
  let dataSize = 0;
  while (offset + 8 <= buf.length) {
    const chunkId = buf.readUInt32LE(offset);
    const chunkSize = buf.readUInt32LE(offset + 4);
    const chunkStr = buf.toString('ascii', offset, offset + 4);
    if (chunkStr === 'fmt ') {
      sampleRate = buf.readUInt32LE(offset + 12);
      channels = buf.readUInt16LE(offset + 10);
      bitsPerSample = buf.readUInt16LE(offset + 22);
    } else if (chunkStr === 'data') {
      dataOffset = offset + 8;
      dataSize = chunkSize;
      break;
    }
    offset += 8 + chunkSize + (chunkSize % 2);
  }
  if (dataOffset < 0) throw new Error('data chunk 없음');
  const raw = buf.subarray(dataOffset, dataOffset + dataSize);
  const bps = bitsPerSample / 8;
  const n = Math.floor(raw.length / bps);
  const samples = new Float32Array(n);
  if (bitsPerSample === 16) {
    for (let i = 0; i < n; i++) samples[i] = raw.readInt16LE(i * 2) / 32768;
  } else if (bitsPerSample === 24) {
    for (let i = 0; i < n; i++) {
      const b = raw.readUInt8(i * 3);
      const b1 = raw.readUInt8(i * 3 + 1);
      const b2 = raw.readUInt8(i * 3 + 2);
      const s = (b2 << 16) | (b1 << 8) | b;
      samples[i] = (s < 0x800000 ? s : s - 0x1000000) / 8388608;
    }
  }
  return { sampleRate, channels, bitsPerSample, samples };
}

function peakDb(samples) {
  let m = 0;
  for (let i = 0; i < samples.length; i++) {
    const v = Math.abs(samples[i]);
    if (v > m) m = v;
  }
  return 20 * Math.log10(m);
}

// spec 파일 -> runtime 경로 조회 (매니페스트 URI 기준)
function findRuntime(file) {
  for (const cue of spec.cues) {
    const v = manifest.cues[cue.cueId]?.variants?.find((x) => x.variantId === file);
    if (v) return path.join(root, 'public', v.uri.replace(/^\/+/, ''));
  }
  return null;
}

// cueId -> 파일 목록 조회 (manifest)
function manifestFilesFor(cueId) {
  const c = manifest.cues[cueId];
  if (!c) return [];
  return c.variants || [];
}

// 1) spec의 모든 큐·파일이 존재하는지
const expectedFiles = [];
for (const cue of spec.cues) {
  for (const f of cue.files) expectedFiles.push({ cueId: cue.cueId, file: f.file, durationSec: f.durationSec, seed: f.seed, peakDbfs: f.peakDbfs, loop: !!f.loop });
}
const missing = [];
for (const ef of expectedFiles) {
  const full = findRuntime(ef.file);
  if (!full) missing.push(`${ef.cueId}/${ef.file}`);
}
check('1. spec의 모든 큐/파일 존재', missing.length === 0, `누락: ${missing.join(', ') || '없음'}`);

// 2) WAV 헤더 + 길이 검증
const fileChecks = [];
for (const ef of expectedFiles) {
  const full = findRuntime(ef.file);
  if (!full) {
    fileChecks.push({ cue: ef.cueId, file: ef.file, ok: false, detail: '파일 없음' });
    continue;
  }
  let ok = false;
  let detail = '';
  try {
    const buf = readFileSync(full);
    const w = readWavSamples(buf);
    const lenOk = Math.abs(w.samples.length / 48000 - ef.durationSec) / ef.durationSec <= 0.02;
    const headerOk = w.sampleRate === 48000 && w.channels === 1 && w.bitsPerSample === 16;
    const peak = peakDb(w.samples);
    const peakOk = Math.abs(peak - ef.peakDbfs) <= 2 && peak <= -3;
    const clipOk = w.samples.every((s) => Math.abs(s) < 1.0);
    ok = headerOk && lenOk && peakOk && clipOk;
    detail = `hdr=${headerOk},len=${lenOk},peak=${peak.toFixed(1)}dBFS(t${ef.peakDbfs})`;
  } catch (e) {
    detail = `오류: ${e.message}`;
  }
  fileChecks.push({ cue: ef.cueId, file: ef.file, ok, detail });
}
check('2. WAV 헤더/길이/피크 검증', fileChecks.every((c) => c.ok), JSON.stringify(fileChecks));

// 3) sha256 일치
const shaFail = [];
for (const cue of spec.cues) {
  for (const f of cue.files) {
    const full = findRuntime(f.file);
    if (!full) { shaFail.push(`${cue.cueId}/${f.file}:파일없음`); continue; }
    const buf = readFileSync(full);
    const sha = createHash('sha256').update(buf).digest('hex');
    const m = manifest.cues[cue.cueId]?.variants?.find((v) => v.variantId === f.file);
    if (!m || m.sha256 !== sha) shaFail.push(`${cue.cueId}/${f.file}:manifest=${m?.sha256},actual=${sha}`);
  }
}
check('3. sha256 일치', shaFail.length === 0, shaFail.length ? shaFail.join('; ') : '일치');

// 4) peak 목표 ±2dB, -3dBFS 초과 금지, 클리핑 0
const clipFail = [];
for (const ef of expectedFiles) {
  const full = findRuntime(ef.file);
  if (!full) continue;
  const buf = readFileSync(full);
  const w = readWavSamples(buf);
  const peak = peakDb(w.samples);
  if (Math.abs(peak - ef.peakDbfs) > 2 || peak > -3) clipFail.push(`${ef.cueId}/${ef.file}:peak=${peak.toFixed(1)}`);
}
check('4. 피크 제한(목표±2dB, -3dBFS)', clipFail.length === 0, clipFail.length ? clipFail.join('; ') : '통과');

// 5) 루프 경계 불연속 (첫/끝 샘플 차이 <= 0.02)
const loopCues = ['cook.boil', 'cook.fry', 'fire.loop', 'wash.water', 'tool.extinguisher_loop'];
const loopFail = [];
for (const cueId of loopCues) {
  const variant = manifest.cues[cueId]?.variants?.[0];
  if (!variant) { loopFail.push(`${cueId}:매니페스트없음`); continue; }
  const rel = variant.uri.replace(/^\/+/, '');
  const full = path.join(root, 'public', rel);
  if (!existsSync(full)) { loopFail.push(`${cueId}:파일없음`); continue; }
  const buf = readFileSync(full);
  const w = readWavSamples(buf);
  const first = w.samples[0];
  const last = w.samples[w.samples.length - 1];
  if (Math.abs(first - last) > 0.02) loopFail.push(`${cueId}:first=${first.toFixed(4)},last=${last.toFixed(4)}`);
}
check('5. 루프 경계 불연속 <= 0.02', loopFail.length === 0, loopFail.length ? loopFail.join('; ') : '통과');

// 6) 매니페스트 큐 수 == spec(55), 파일 수 == 96
const manifestCueCount = Object.keys(manifest.cues).length;
const manifestFileCount = Object.values(manifest.cues).reduce((acc, c) => acc + (c.variants?.length || 0), 0);
check('6. 매니페스트 큐 55개/파일 96개', manifestCueCount === 55 && manifestFileCount === 96, `cue=${manifestCueCount},file=${manifestFileCount}`);

// 결과 기록
const report = {
  schemaVersion: '1.0.0',
  validatedAt: new Date().toISOString(),
  generator: 'tools/audio/validate-audio.mjs',
  specMatches: {
    cueCount: spec.cues.length,
    fileCount: expectedFiles.length
  },
  manifestChecks: {
    cueCount: manifestCueCount,
    fileCount: manifestFileCount
  },
  results,
  summary: allPass ? 'PASS' : 'FAIL',
  failureCount: results.filter((r) => !r.pass).length
};
writeFileSync(path.join(root, 'public', 'assets', 'audio', 'reports', 'asset_validation.json'), JSON.stringify(report, null, 2) + '\n');

console.log(`[validate] summary: ${report.summary}, failures: ${report.failureCount}`);
process.exit(allPass ? 0 : 1);
