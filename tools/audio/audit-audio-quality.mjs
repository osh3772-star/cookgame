// tools/audio/audit-audio-quality.mjs
// Quality audit for every runtime WAV referenced by the four audio manifests
// (audio_manifest.json, extended_audio_manifest.json, bgm_manifest.json,
// bgm_themes_manifest.json). Computes header metadata, sample metrics and
// flags anomalies (peak > -3 dBFS, RMS < -45 dBFS, |DC| > 0.01, clipping,
// loop seam > 0.02 for LOOP mode). Writes the JSON + Markdown reports into
// public/assets/audio/reports/. Zero external dependencies (Node ESM only).
//
// Usage: node tools/audio/audit-audio-quality.mjs
// Exit code: 0 when every audited file passes the anomaly flags, 1 otherwise.

import { readFileSync, writeFileSync, existsSync, statSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { createHash } from 'node:crypto';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const root = path.resolve(__dirname, '..', '..');
const metadataDir = path.join(root, 'public', 'assets', 'audio', 'metadata');
const reportsDir = path.join(root, 'public', 'assets', 'audio', 'reports');
const manifests = {
  audio:  path.join(metadataDir, 'audio_manifest.json'),
  extended: path.join(metadataDir, 'extended_audio_manifest.json'),
  bgm:    path.join(metadataDir, 'bgm_manifest.json'),
  themes: path.join(metadataDir, 'bgm_themes_manifest.json'),
};
const reportJson = path.join(reportsDir, 'audio_quality_audit.json');
const reportMd = path.join(reportsDir, 'audio_quality_audit.md');

// ---------------------------------------------------------------------------
// WAV header parser + sample metrics
// ---------------------------------------------------------------------------
function parseWav(buffer) {
  if (buffer.length < 44) throw new Error(`WAV too short for header: ${buffer.length}`);
  const riff = buffer.toString('ascii', 0, 4);
  const wave = buffer.toString('ascii', 8, 12);
  if (riff !== 'RIFF' || wave !== 'WAVE') {
    throw new Error(`Bad RIFF/WAVE magic: ${riff} ${wave}`);
  }
  const fmtChunkSize = buffer.readUInt32LE(16);
  if (fmtChunkSize !== 16) throw new Error(`Unexpected fmt chunk size: ${fmtChunkSize}`);
  const audioFormat = buffer.readUInt16LE(20);
  const channels = buffer.readUInt16LE(22);
  const sampleRate = buffer.readUInt32LE(24);
  const byteRate = buffer.readUInt32LE(28);
  const blockAlign = buffer.readUInt16LE(32);
  const bitsPerSample = buffer.readUInt16LE(34);
  if (audioFormat !== 1) throw new Error(`Not PCM: ${audioFormat}`);
  if (channels <= 0 || channels > 8) throw new Error(`Invalid channels: ${channels}`);
  if (sampleRate <= 0) throw new Error(`Invalid sampleRate: ${sampleRate}`);
  if (bitsPerSample !== 8 && bitsPerSample !== 16 && bitsPerSample !== 24 && bitsPerSample !== 32) {
    throw new Error(`Unsupported bitDepth: ${bitsPerSample}`);
  }
  const dataSize = buffer.readUInt32LE(40);
  if (dataSize <= 0 || dataSize > buffer.length - 44) {
    throw new Error(`Bad data size: ${dataSize}`);
  }
  const n = dataSize / 2; // PCM is always 16-bit here
  if (n * 2 !== dataSize) throw new Error('dataSize not a multiple of 2');
  const raw = new Int16Array(buffer.buffer, buffer.byteOffset + 44, n);
  const samples = new Float32Array(n);
  let maxAbs = 0;
  let sum = 0;
  let sumSq = 0;
  let clipped = 0;
  for (let i = 0; i < n; i++) {
    const v = raw[i] / 32768;
    samples[i] = v;
    const a = Math.abs(v);
    if (a > maxAbs) maxAbs = a;
    sum += v;
    sumSq += v * v;
    if (a >= 1.0 - 1e-6) clipped++;
  }
  const peakDbfs = maxAbs <= 1e-9 ? -96 : 20 * Math.log10(maxAbs);
  const rmsDbfs = sumSq <= 0 ? -96 : 20 * Math.log10(Math.sqrt(sumSq / n));
  const dcOffset = sum / n;
  return { sampleRate, channels, bitsPerSample, peakDbfs, rmsDbfs, dcOffset, clippedSamples: clipped };
}

// Loop seam = absolute amplitude jump at the loop boundary. For a LOOP cue with
// startSec/endSec this is |sample[endIdx-1] - sample[startIdx]| (normalised to
// [-1, 1]), the click/pop indicator at the point where playback wraps.
function loopSeam(samples, startSec, endSec, sampleRate) {
  const n = samples.length;
  if (n < 2) return 0;
  const startIdx = Math.max(0, Math.floor(startSec * sampleRate));
  const endIdx = Math.min(n, Math.floor(endSec * sampleRate));
  const a = samples[Math.max(0, endIdx - 1)];
  const b = samples[Math.min(n - 1, startIdx)];
  return Math.abs(a - b);
}

// ---------------------------------------------------------------------------
// Helpers
// ---------------------------------------------------------------------------
function sha256File(filePath) {
  const buf = readFileSync(filePath);
  return createHash('sha256').update(buf).digest('hex');
}

// Collect every variant referenced by a manifest.
function collectVariants(manifestPath, groupLabel) {
  const manifest = JSON.parse(readFileSync(manifestPath, 'utf8'));
  const entries = [];
  for (const cue of Object.values(manifest.cues)) {
    const mode = cue.mode;
    for (const v of cue.variants) {
      entries.push({
        source: path.basename(manifestPath),
        groupLabel,
        cueId: cue.cueId,
        variantId: v.variantId,
        uri: v.uri,
        mode,
        loop: cue.loop,
        sha256: v.sha256,
      });
    }
  }
  return entries;
}

// ---------------------------------------------------------------------------
// Main audit
// ---------------------------------------------------------------------------
const totalFiles = [];
const allDetails = [];
const allAnomalies = [];
const groupStats = {};
let totalBytes = 0;

for (const [groupLabel, manifestPath] of Object.entries(manifests)) {
  const variants = collectVariants(manifestPath, groupLabel);
  const group = { groupLabel, manifestPath, fileCount: variants.length, files: [] };
  groupStats[groupLabel] = { groupLabel, fileCount: variants.length, totalBytes: 0, anomalies: 0 };
  for (const v of variants) {
    const diskPath = path.join(root, 'public', v.uri.replace(/^\//, ''));
    const entry = {
      source: v.source,
      groupLabel,
      cueId: v.cueId,
      variantId: v.variantId,
      file: v.uri,
      exists: existsSync(diskPath),
      status: 'FAIL',
      note: v.exists ? '' : 'missing file',
      mode: v.mode,
      sampleRate: null,
      channels: null,
      bitDepth: null,
      durationSec: null,
      fileSizeBytes: 0,
      sha256: v.sha256,
      peakDbfs: null,
      rmsDbfs: null,
      dcOffset: null,
      clippedSamples: null,
      loopSeam: null,
      anomalies: [],
    };
    if (!entry.exists) {
      allDetails.push(entry);
      totalFiles.push(entry);
      groupStats[groupLabel].totalBytes += 0;
      groupStats[groupLabel].anomalies++;
      allAnomalies.push({ source: v.source, cueId: v.cueId, variantId: v.variantId, anomaly: 'missing file', severity: 'error' });
      continue;
    }
    const fileSize = statSync(diskPath).size;
    totalBytes += fileSize;
    groupStats[groupLabel].totalBytes += fileSize;
    try {
      const buf = readFileSync(diskPath);
      const hdr = parseWav(buf);
      entry.sampleRate = hdr.sampleRate;
      entry.channels = hdr.channels;
      entry.bitDepth = hdr.bitsPerSample;
      entry.durationSec = hdr.bitsPerSample === 16 ? fileSize / (2 * hdr.sampleRate * hdr.channels) : null;
      entry.fileSizeBytes = fileSize;
      entry.peakDbfs = hdr.peakDbfs;
      entry.rmsDbfs = hdr.rmsDbfs;
      entry.dcOffset = hdr.dcOffset;
      entry.clippedSamples = hdr.clippedSamples;
      if (v.mode === 'LOOP' && entry.loop && entry.loop.startSec != null) {
        entry.loopSeam = loopSeam(hdr.samples, entry.loop.startSec, entry.loop.endSec, entry.sampleRate);
      }
      // --- anomaly flags ---
      if (hdr.peakDbfs > -3) {
        entry.anomalies.push('peakDbfs > -3');
        allAnomalies.push({ source: v.source, cueId: v.cueId, variantId: v.variantId, anomaly: `peakDbfs ${hdr.peakDbfs.toFixed(1)}dBFS > -3`, severity: 'warning' });
      }
      if (hdr.rmsDbfs < -45) {
        entry.anomalies.push('rmsDbfs < -45');
        allAnomalies.push({ source: v.source, cueId: v.cueId, variantId: v.variantId, anomaly: `rmsDbfs ${hdr.rmsDbfs.toFixed(1)}dBFS < -45`, severity: 'warning' });
      }
      if (Math.abs(hdr.dcOffset) > 0.01) {
        entry.anomalies.push('|dcOffset| > 0.01');
        allAnomalies.push({ source: v.source, cueId: v.cueId, variantId: v.variantId, anomaly: `dcOffset ${hdr.dcOffset.toFixed(4)} > 0.01`, severity: 'warning' });
      }
      if (hdr.clippedSamples > 0) {
        entry.anomalies.push(`clippedSamples=${hdr.clippedSamples}`);
        allAnomalies.push({ source: v.source, cueId: v.cueId, variantId: v.variantId, anomaly: `clippedSamples=${hdr.clippedSamples}`, severity: 'error' });
      }
      if (v.mode === 'LOOP' && entry.loopSeam != null && entry.loopSeam > 0.02) {
        entry.anomalies.push('loopSeam > 0.02');
        allAnomalies.push({ source: v.source, cueId: v.cueId, variantId: v.variantId, anomaly: `loopSeam ${entry.loopSeam.toFixed(4)} > 0.02`, severity: 'warning' });
      }
      entry.status = entry.anomalies.length === 0 ? 'PASS' : 'FAIL';
      groupStats[groupLabel].anomalies += entry.anomalies.length;
    } catch (err) {
      entry.note = `analysis error: ${err.message}`;
      entry.status = 'FAIL';
      groupStats[groupLabel].anomalies++;
      allDetails.push(entry);
      totalFiles.push(entry);
      allAnomalies.push({ source: v.source, cueId: v.cueId, variantId: v.variantId, anomaly: `analysis error: ${err.message}`, severity: 'error' });
      continue;
    }
    allDetails.push(entry);
    totalFiles.push(entry);
  }
}

const totalAnomalyCount = allAnomalies.filter(a => a.severity !== 'error').length;
const totalErrorCount = allAnomalies.filter(a => a.severity === 'error').length;
const totalMb = totalBytes / (1024 * 1024);
const pass = allAnomalies.length === 0 && totalFiles.length > 0;

const report = {
  schemaVersion: '1.0.0',
  generatedAt: new Date().toISOString(),
  generator: 'tools/audio/audit-audio-quality.mjs',
  root,
  sources: {
    audio: manifests.audio,
    extended: manifests.extended,
    bgm: manifests.bgm,
    themes: manifests.themes,
  },
  summary: {
    totalFiles: totalFiles.length,
    totalBytes,
    totalMb: parseFloat(totalMb.toFixed(2)),
    anomalyCount: totalAnomalyCount,
    errorCount: totalErrorCount,
    pass,
  },
  groups: Object.values(groupStats).map(g => ({
    ...g,
    anomalyCount: allAnomalies.filter(a => a.source === g.groupLabel).filter(x => x.severity !== 'error').length,
  })),
  details: allDetails,
  anomalies: allAnomalies,
};

writeFileSync(reportJson, JSON.stringify(report, null, 2) + '\n', 'utf8');

// ---------------------------------------------------------------------------
// Markdown report
// ---------------------------------------------------------------------------
const lines = [];
lines.push('# Audio Quality Audit Report');
lines.push(`- generatedAt: ${report.generatedAt}`);
lines.push(`- generator: ${report.generator}`);
lines.push(`- total files audited: ${report.summary.totalFiles}`);
lines.push(`- total bytes: ${report.summary.totalBytes}`);
lines.push(`- total MB: ${report.summary.totalMb.toFixed(2)}`);
lines.push(`- anomalies: ${report.summary.anomalyCount} (warnings) + ${report.summary.errorCount} (errors)`);
lines.push(`- PASS: ${report.summary.pass}`);
lines.push('');
lines.push('## Summary by group');
lines.push('| group | files | total bytes | total MB | warnings | errors |');
lines.push('|---|---|---|---|---|---|');
for (const g of report.groups) {
  const warnings = allAnomalies.filter(a => a.source === g.groupLabel && a.severity === 'warning').length;
  const errors = allAnomalies.filter(a => a.source === g.groupLabel && a.severity === 'error').length;
  lines.push(`| ${g.groupLabel} | ${g.fileCount} | ${g.totalBytes} | ${g.totalBytes / 1048576} | ${warnings} | ${errors} |`);
}
lines.push('');
lines.push('## Flagged anomalies');
if (allAnomalies.length === 0) {
  lines.push('No anomalies found.\n');
} else {
  lines.push('| severity | source | cueId | variantId | anomaly |');
  lines.push('|---|---|---|---|---|');
  for (const a of allAnomalies) {
    lines.push(`| ${a.severity} | ${a.source} | ${a.cueId} | ${a.variantId} | ${a.anomaly} |`);
  }
  lines.push('');
}
lines.push('## All files');
lines.push('| file | cueId | mode | sampleRate | channels | bitDepth | durationSec | peak(dBFS) | rms(dBFS) | dcOffset | clipped | loopSeam | status |');
lines.push('|---|---|---|---|---|---|---|---|---|---|---|---|---|');
for (const d of allDetails) {
  const loopSeam = d.loopSeam == null ? '-' : d.loopSeam.toFixed(4);
  lines.push(`| ${d.file} | ${d.cueId} | ${d.mode} | ${d.sampleRate} | ${d.channels} | ${d.bitDepth} | ${d.durationSec} | ${d.peakDbfs} | ${d.rmsDbfs} | ${d.dcOffset} | ${d.clippedSamples} | ${loopSeam} | ${d.status} |`);
}
lines.push('');
writeFileSync(reportMd, lines.join('\n'), 'utf8');

// ---------------------------------------------------------------------------
// Console summary
// ---------------------------------------------------------------------------
console.log(`[audio_quality_audit] ${report.summary.pass ? 'PASS' : 'FAIL'}`);
console.log(`  totalFiles=${report.summary.totalFiles} totalMB=${report.summary.totalMb.toFixed(2)}`);
console.log(`  anomalies=${report.summary.anomalyCount} errors=${report.summary.errorCount}`);
if (allAnomalies.length > 0) {
  console.error('  anomalies:');
  for (const a of allAnomalies) {
    console.error(`    - [${a.severity}] ${a.source} ${a.cueId}:${a.variantId} ${a.anomaly}`);
  }
}
console.log(`  written: ${reportJson}`);
console.log(`  written: ${reportMd}`);
process.exit(report.summary.pass ? 0 : 1);
