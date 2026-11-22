#!/usr/bin/env node
import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';

const ROOT = process.cwd();
const P0_MANIFEST = path.join(ROOT, 'public/assets/audio/metadata/audio_manifest.json');
const EXT_MANIFEST = path.join(ROOT, 'public/assets/audio/metadata/extended_audio_manifest.json');
const THEME_BGM_MANIFEST = path.join(ROOT, 'public/assets/audio/metadata/bgm_themes_manifest.json');
const EXT_LEDGER = path.join(ROOT, 'public/assets/audio/metadata/extended_source_ledger.csv');
const REPORT_OUT = path.join(ROOT, 'public/assets/audio/reports/extended_validation.json');

function readWav(filePath) {
  const buf = fs.readFileSync(filePath);
  if (buf.toString('ascii', 0, 4) !== 'RIFF' || buf.toString('ascii', 8, 12) !== 'WAVE') {
    throw new Error('Invalid RIFF/WAVE header');
  }
  const sampleRate = buf.readUInt32LE(24);
  const channels = buf.readUInt16LE(22);
  const bitDepth = buf.readUInt16LE(34);
  const dataSize = buf.readUInt32LE(40);
  const n = Math.floor(dataSize / 2);
  const samples = new Float32Array(n);
  let maxAbs = 0;
  let clips = 0;
  for (let i = 0; i < n; i++) {
    const v = buf.readInt16LE(44 + i * 2) / 32768;
    samples[i] = v;
    const a = Math.abs(v);
    if (a > maxAbs) maxAbs = a;
    if (a >= 0.9999) clips++;
  }
  const peakDbfs = maxAbs <= 1e-9 ? -96 : 20 * Math.log10(maxAbs);
  const seam = n >= 2 ? Math.abs(samples[0] - samples[n - 1]) : 0;
  return { sampleRate, channels, bitDepth, peakDbfs, clips, seam, sha256: crypto.createHash('sha256').update(buf).digest('hex') };
}

const p0 = JSON.parse(fs.readFileSync(P0_MANIFEST, 'utf8'));
const ext = JSON.parse(fs.readFileSync(EXT_MANIFEST, 'utf8'));
const themes = JSON.parse(fs.readFileSync(THEME_BGM_MANIFEST, 'utf8'));
const failures = [];

const p0Count = Object.keys(p0.cues).length;
const extCount = Object.keys(ext.cues).length;
const themeCount = Object.keys(themes.cues).length;
const combinedUnique = new Set([...Object.keys(p0.cues), ...Object.keys(ext.cues)]).size;

if (combinedUnique !== 144) failures.push(`Expected 144 unique SFX cues (55 P0 + 89 Extended), got ${combinedUnique}`);
if (themeCount !== 7) failures.push(`Expected 7 theme BGM tracks (MUS04-MUS10), got ${themeCount}`);

const ledgerLines = fs.readFileSync(EXT_LEDGER, 'utf8').trim().split(/\r?\n/);
if (ledgerLines.length !== extCount + 1) failures.push(`Extended ledger row mismatch: ${ledgerLines.length - 1} vs ${extCount}`);

for (const [label, manifest] of [['extended', ext], ['theme_bgm', themes]]) {
  for (const [cueId, cue] of Object.entries(manifest.cues)) {
    for (const v of cue.variants) {
      const diskPath = path.join(ROOT, 'public', v.uri.replace(/^\//, ''));
      if (!fs.existsSync(diskPath)) {
        failures.push(`${label}:${cueId}: missing ${v.uri}`);
        continue;
      }
      const info = readWav(diskPath);
      if (info.sampleRate !== 48000 || info.channels !== 1 || info.bitDepth !== 16) {
        failures.push(`${label}:${cueId}: invalid WAV format ${info.sampleRate}/${info.bitDepth}/${info.channels}`);
      }
      if (info.sha256 !== v.sha256) failures.push(`${label}:${cueId}: sha256 mismatch`);
      if (info.peakDbfs > -3.0) failures.push(`${label}:${cueId}: peak ${info.peakDbfs.toFixed(1)} > -3dBFS`);
      if (info.clips > 0) failures.push(`${label}:${cueId}: ${info.clips} clipped samples`);
      if (cue.mode === 'LOOP' && info.seam > 0.02) failures.push(`${label}:${cueId}: loop seam ${info.seam.toFixed(4)} > 0.02`);
    }
  }
}

const report = {
  pass: failures.length === 0,
  p0Cues: p0Count,
  extendedCues: extCount,
  totalUniqueSfxCues: combinedUnique,
  themeBgmTracks: themeCount,
  failures,
};
fs.writeFileSync(REPORT_OUT, JSON.stringify(report, null, 2) + '\n', 'utf8');
console.log(`[validate-extended] summary: ${report.pass ? 'PASS' : 'FAIL'}, totalSFX=${combinedUnique}/144, themeBGM=${themeCount}/7, failures=${failures.length}`);
if (!report.pass) {
  console.error(failures.slice(0, 10).join('\n'));
  process.exit(1);
}
