// tools/audio/validate-bgm.mjs
// Validation for the 4 loopable P0 BGM tracks. Checks existence, RIFF/WAVE 48kHz
// 16-bit mono header, sha256 vs bgm_manifest.json, peak <= -3 dBFS, zero clipping,
// and loop-seam <= 0.02. Writes public/assets/audio/reports/bgm_validation.json.
// Exits 0 on PASS, 1 on FAIL.

import { readFileSync, readdirSync, statSync, existsSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { createHash } from 'node:crypto';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const root = path.resolve(__dirname, '..', '..');
const musicDir = path.join(root, 'public', 'assets', 'audio', 'runtime', 'music');
const metadataDir = path.join(root, 'public', 'assets', 'audio', 'metadata');
const reportsDir = path.join(root, 'public', 'assets', 'audio', 'reports');
const manifestPath = path.join(metadataDir, 'bgm_manifest.json');
const reportPath = path.join(reportsDir, 'bgm_validation.json');

const SR = 48000;
const BIT_DEPTH = 16;
const CHANNELS = 1;

// ---------- WAV header parser ----------
// Returns header fields and the data buffer (Int16Array).
function parseWav(buffer) {
  if (buffer.length < 44) throw new Error('WAV too short for header');
  const riff = buffer.toString('ascii', 0, 4);
  const wave = buffer.toString('ascii', 8, 12);
  if (riff !== 'RIFF' || wave !== 'WAVE') throw new Error(`Bad RIFF/WAVE magic: ${riff} ${wave}`);
  const fmtChunkSize = buffer.readUInt32LE(16);
  if (fmtChunkSize !== 16) throw new Error(`Unexpected fmt chunk size: ${fmtChunkSize}`);
  const audioFormat = buffer.readUInt16LE(20);
  const channels = buffer.readUInt16LE(22);
  const sampleRate = buffer.readUInt32LE(24);
  const byteRate = buffer.readUInt32LE(28);
  const blockAlign = buffer.readUInt16LE(32);
  const bitsPerSample = buffer.readUInt16LE(34);
  if (audioFormat !== 1) throw new Error(`Not PCM: ${audioFormat}`);
  if (channels !== CHANNELS) throw new Error(`Channels mismatch: ${channels} != ${CHANNELS}`);
  if (sampleRate !== SR) throw new Error(`SampleRate mismatch: ${sampleRate} != ${SR}`);
  if (blockAlign !== CHANNELS * (BIT_DEPTH / 8)) throw new Error(`BlockAlign mismatch: ${blockAlign}`);
  if (bitsPerSample !== BIT_DEPTH) throw new Error(`BitsPerSample mismatch: ${bitsPerSample} != ${BIT_DEPTH}`);
  if (byteRate !== SR * CHANNELS * (BIT_DEPTH / 8)) throw new Error(`ByteRate mismatch`);
  const dataSize = buffer.readUInt32LE(40);
  if (dataSize <= 0 || dataSize > buffer.length - 44) throw new Error('Bad data size');
  const raw = new Int16Array(buffer.buffer, buffer.byteOffset + 44, dataSize / 2);
  const samples = new Float32Array(raw.length);
  for (let i = 0; i < raw.length; i++) {
    samples[i] = raw[i] / 32768;
  }
  return { sampleRate, channels, bitsPerSample, samples };
}

// ---------- helpers ----------
function sha256File(filePath) {
  const buf = readFileSync(filePath);
  return createHash('sha256').update(buf).digest('hex');
}

function peakDbfs(samples) {
  let m = 0;
  for (let i = 0; i < samples.length; i++) {
    const v = Math.abs(samples[i]);
    if (v > m) m = v;
  }
  return m <= 0 ? -Infinity : 20 * Math.log10(m);
}

function hasClipping(samples) {
  for (let i = 0; i < samples.length; i++) {
    if (Math.abs(samples[i]) > 1.0 + 1e-6) return true;
  }
  return false;
}

function loopSeam(samples) {
  const n = samples.length;
  // fade-out tail peak + fade-in head peak + end-step
  const tail = samples.slice(Math.max(0, n - 2400), n);
  const head = samples.slice(0, 240);
  let t = 0, h = 0;
  for (let i = 0; i < tail.length; i++) { if (Math.abs(tail[i]) > t) t = Math.abs(tail[i]); }
  for (let i = 0; i < head.length; i++) { if (Math.abs(head[i]) > h) h = Math.abs(head[i]); }
  const endStep = n >= 2 ? Math.abs(samples[n - 1] - samples[n - 2]) : 0;
  return Math.max(t, h, endStep);
}

// ---------- main ----------
const results = [];
let allPass = true;
let failHeader = false, failSha = false, failPeak = false, failClip = false, failSeam = false, failExist = false;

const manifest = JSON.parse(readFileSync(manifestPath, 'utf8'));

// 1. existence & gather expected variants
const wavFiles = readdirSync(musicDir).filter(f => f.endsWith('.wav')).sort();
const expectedVariants = [];
for (const cue of Object.values(manifest.cues)) {
  for (const v of cue.variants) {
    expectedVariants.push({ cueId: cue.cueId, variantId: v.variantId, variant: v });
  }
}

const details = [];
for (const { cueId, variantId, variant } of expectedVariants) {
  const exists = existsSync(path.join(musicDir, variantId + '.wav'));
  if (!exists) { allPass = false; failExist = true; results.push({ variantId, cueId, file: variantId + '.wav', exists: false, status: 'FAIL', note: 'missing' }); continue; }

  const wavBuf = readFileSync(path.join(musicDir, variantId + '.wav'));
  const hdr = parseWav(wavBuf);
  const headerValid = hdr.sampleRate === SR && hdr.channels === CHANNELS && hdr.bitsPerSample === BIT_DEPTH;
  if (!headerValid) { allPass = false; failHeader = true; }

  const actualSha = sha256File(path.join(musicDir, variantId + '.wav'));
  const shaMatch = actualSha === variant.sha256;
  if (!shaMatch) { allPass = false; failSha = true; }

  const peakDb = peakDbfs(hdr.samples);
  const peakOk = peakDb <= -3;
  if (!peakOk) { allPass = false; failPeak = true; }

  const clipping = hasClipping(hdr.samples);
  if (clipping) { allPass = false; failClip = true; }

  const seam = loopSeam(hdr.samples);
  const seamOk = seam <= 0.02;
  if (!seamOk) { allPass = false; failSeam = true; }

  results.push({
    variantId, cueId, file: variantId + ".wav", exists,
    status: 'PASS', note: '',
    sampleRate: hdr.sampleRate, channels: hdr.channels, bitDepth: hdr.bitsPerSample,
    sha256Match: shaMatch, sha256: actualSha, peakDbfs: parseFloat(peakDb.toFixed(2)), peakOk,
    clipping, clippingOk: !clipping, loopSeam: parseFloat(seam.toFixed(4)), seamOk
  });
}

const fileCount = wavFiles.length;
const expectedCount = expectedVariants.length;
const fileCountOk = fileCount === expectedCount;
if (!fileCountOk) allPass = false;

const totalSize = wavFiles.reduce((acc, f) => acc + statSync(path.join(musicDir, f)).size, 0);
const sizeOk = totalSize < 8 * 1024 * 1024;
if (!sizeOk) allPass = false;

// ---------- write report ----------
const report = {
  schemaVersion: '1.0.0',
  generatedAt: new Date().toISOString(),
  totalTracks: Object.values(manifest.cues).length,
  totalFiles: fileCount,
  manifestPath,
  expectedFileCount: expectedCount,
  fileCountOk,
  totalSizeBytes: totalSize,
  sizeOk: sizeOk,
  totalBytesUnder8Mb: sizeOk,
  pass: allPass,
  checks: {
    existence: failExist ? 'FAIL' : 'PASS',
    header: failHeader ? 'FAIL' : 'PASS',
    sha256: failSha ? 'FAIL' : 'PASS',
    peak: failPeak ? 'FAIL' : 'PASS',
    clipping: failClip ? 'FAIL' : 'PASS',
    loopSeam: failSeam ? 'FAIL' : 'PASS'
  },
  details: results
};

writeFileSync(reportPath, JSON.stringify(report, null, 2) + '\n');
console.log(JSON.stringify(report, null, 2));

process.exit(allPass ? 0 : 1);
