#!/usr/bin/env node
import fs from 'node:fs';
import path from 'node:path';

const ROOT = process.cwd();
const META_DIR = path.join(ROOT, 'public/assets/audio/metadata');
const OUT_DIR = path.join(ROOT, 'public/assets/audio/external_raw/reels');
const SR = 48000;

fs.mkdirSync(OUT_DIR, { recursive: true });

function readWav16Samples(filePath) {
  const buf = fs.readFileSync(filePath);
  const dataSize = buf.readUInt32LE(40);
  const n = Math.floor(dataSize / 2);
  const out = new Int16Array(n);
  for (let i = 0; i < n; i++) out[i] = buf.readInt16LE(44 + i * 2);
  return out;
}

function writeWav16Int(samples, outPath) {
  const dataSize = samples.length * 2;
  const buf = Buffer.alloc(44 + dataSize);
  buf.write('RIFF', 0, 'ascii');
  buf.writeUInt32LE(36 + dataSize, 4);
  buf.write('WAVE', 8, 'ascii');
  buf.write('fmt ', 12, 'ascii');
  buf.writeUInt32LE(16, 16);
  buf.writeUInt16LE(1, 20);
  buf.writeUInt16LE(1, 22);
  buf.writeUInt32LE(SR, 24);
  buf.writeUInt32LE(SR * 2, 28);
  buf.writeUInt16LE(2, 32);
  buf.writeUInt16LE(16, 34);
  buf.write('data', 36, 'ascii');
  buf.writeUInt32LE(dataSize, 40);
  for (let i = 0; i < samples.length; i++) buf.writeInt16LE(samples[i], 44 + i * 2);
  fs.writeFileSync(outPath, buf);
}

// Short 40ms 1200Hz marker pip (very quiet -22dBFS) before each clip so listener can count exact clip index
function makePip() {
  const n = Math.round(0.03 * SR);
  const arr = new Int16Array(n);
  for (let i = 0; i < n; i++) {
    const env = Math.sin((Math.PI * i) / n);
    arr[i] = Math.round(Math.sin((2 * Math.PI * 1400 * i) / SR) * env * 0.08 * 32767);
  }
  return arr;
}

function buildReel(name, items, maxClipSec, gapSec = 0.35) {
  const pip = makePip();
  const gap = new Int16Array(Math.round(gapSec * SR));
  const preGap = new Int16Array(Math.round(0.08 * SR));
  const chunks = [];
  const index = [];
  let cursor = 0;

  for (let i = 0; i < items.length; i++) {
    const it = items[i];
    const diskPath = path.join(ROOT, 'public', it.uri.replace(/^\//, ''));
    const full = readWav16Samples(diskPath);
    const maxN = Math.min(full.length, Math.round(maxClipSec * SR));
    const slice = full.subarray(0, maxN);

    chunks.push(pip, preGap, slice, gap);
    const startSec = Number(((cursor + pip.length + preGap.length) / SR).toFixed(2));
    const endSec = Number(((cursor + pip.length + preGap.length + slice.length) / SR).toFixed(2));
    index.push({
      clipNo: i + 1,
      cueId: it.cueId,
      variantId: it.variantId,
      mode: it.mode,
      uri: it.uri,
      startSec,
      endSec,
    });
    cursor += pip.length + preGap.length + slice.length + gap.length;
  }

  const total = new Int16Array(cursor);
  let offset = 0;
  for (const c of chunks) {
    total.set(c, offset);
    offset += c.length;
  }
  const wavPath = path.join(OUT_DIR, `${name}.wav`);
  const jsonPath = path.join(OUT_DIR, `${name}.json`);
  writeWav16Int(total, wavPath);
  fs.writeFileSync(jsonPath, JSON.stringify({ reel: name, totalClips: items.length, durationSec: Number((cursor / SR).toFixed(2)), clips: index }, null, 2) + '\n', 'utf8');
  console.log(`[reel] ${name}: ${items.length} clips, ${(cursor / SR).toFixed(1)}s`);
}

const p0 = JSON.parse(fs.readFileSync(path.join(META_DIR, 'audio_manifest.json'), 'utf8'));
const ext = JSON.parse(fs.readFileSync(path.join(META_DIR, 'extended_audio_manifest.json'), 'utf8'));
const bgm = JSON.parse(fs.readFileSync(path.join(META_DIR, 'bgm_manifest.json'), 'utf8'));
const themes = JSON.parse(fs.readFileSync(path.join(META_DIR, 'bgm_themes_manifest.json'), 'utf8'));

function flatten(manifest, filterFn) {
  const out = [];
  for (const cue of Object.values(manifest.cues)) {
    for (const v of cue.variants) {
      if (!filterFn || filterFn(cue, v)) {
        out.push({ cueId: cue.cueId, variantId: v.variantId, mode: cue.mode, uri: v.uri });
      }
    }
  }
  return out;
}

buildReel('reel_1_p0_ui_foley', flatten(p0, (_, v) => v.uri.includes('/ui/') || v.uri.includes('/foley/')), 2.0, 0.35);
buildReel('reel_2_p0_kitchen_alerts', flatten(p0, (_, v) => v.uri.includes('/kitchen/') || v.uri.includes('/alerts/')), 2.5, 0.35);
buildReel('reel_3_ext_p1', flatten(ext, (_, v) => v.uri.includes('/extended/p1/')), 1.8, 0.30);
buildReel('reel_4_ext_env_dlc', flatten(ext, (_, v) => v.uri.includes('/extended/env/') || v.uri.includes('/extended/dlc/')), 2.0, 0.30);
buildReel('reel_5_bgm_p0', flatten(bgm), 8.0, 0.50);
buildReel('reel_6_bgm_themes', flatten(themes), 7.0, 0.50);
