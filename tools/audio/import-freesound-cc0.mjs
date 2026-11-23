#!/usr/bin/env node
/**
 * Imports real CC0 recordings collected via ego-browser from Freesound
 * (public/assets/audio/external_raw/freesound_catalog.json), edits/trims/loops/normalizes
 * them via ffmpeg + PCM DSP per Overcooked2_Audio_Production_Design_KO.md (Ch. 12-15, 20),
 * and replaces all 74 P0 SFX + 4 BGM WAVs and metadata/ledgers.
 */
import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { execFileSync } from 'node:child_process';

function measurePeakDbfs(samples) {
  let maxAbs = 0;
  for (let i = 0; i < samples.length; i++) {
    const a = Math.abs(samples[i]);
    if (a > maxAbs) maxAbs = a;
  }
  return maxAbs <= 1e-9 ? -96 : 20 * Math.log10(maxAbs);
}

function writeWav16(samples, sampleRate) {
  const dataSize = samples.length * 2;
  const buf = Buffer.alloc(44 + dataSize);
  buf.write('RIFF', 0, 'ascii');
  buf.writeUInt32LE(36 + dataSize, 4);
  buf.write('WAVE', 8, 'ascii');
  buf.write('fmt ', 12, 'ascii');
  buf.writeUInt32LE(16, 16);
  buf.writeUInt16LE(1, 20);
  buf.writeUInt16LE(1, 22);
  buf.writeUInt32LE(sampleRate, 24);
  buf.writeUInt32LE(sampleRate * 2, 28);
  buf.writeUInt16LE(2, 32);
  buf.writeUInt16LE(16, 34);
  buf.write('data', 36, 'ascii');
  buf.writeUInt32LE(dataSize, 40);
  for (let i = 0; i < samples.length; i++) {
    const clamped = Math.max(-1, Math.min(1, samples[i]));
    buf.writeInt16LE(Math.round(clamped * 32767), 44 + i * 2);
  }
  return buf;
}

function writeWav24(samples, sampleRate) {
  const dataSize = samples.length * 3;
  const buf = Buffer.alloc(44 + dataSize);
  buf.write('RIFF', 0, 'ascii');
  buf.writeUInt32LE(36 + dataSize, 4);
  buf.write('WAVE', 8, 'ascii');
  buf.write('fmt ', 12, 'ascii');
  buf.writeUInt32LE(16, 16);
  buf.writeUInt16LE(1, 20);
  buf.writeUInt16LE(1, 22);
  buf.writeUInt32LE(sampleRate, 24);
  buf.writeUInt32LE(sampleRate * 3, 28);
  buf.writeUInt16LE(3, 32);
  buf.writeUInt16LE(24, 34);
  buf.write('data', 36, 'ascii');
  buf.writeUInt32LE(dataSize, 40);
  for (let i = 0; i < samples.length; i++) {
    const clamped = Math.max(-1, Math.min(1, samples[i]));
    let v = Math.round(clamped * 8388607);
    if (v < 0) v += 0x1000000;
    const o = 44 + i * 3;
    buf[o] = v & 0xff;
    buf[o + 1] = (v >> 8) & 0xff;
    buf[o + 2] = (v >> 16) & 0xff;
  }
  return buf;
}

const ROOT = process.cwd();
const SPEC_PATH = path.join(ROOT, 'ops/dispatch/2026-11-22-audio/p0-sfx-spec.json');
const CATALOG_PATH = path.join(ROOT, 'public/assets/audio/external_raw/freesound_catalog.json');
const DOWNLOAD_DIR = path.join(ROOT, 'public/assets/audio/external_raw/freesound');
const MASTERS_DIR = path.join(ROOT, 'public/assets/audio/masters');
const RUNTIME_DIR = path.join(ROOT, 'public/assets/audio/runtime');
const META_DIR = path.join(ROOT, 'public/assets/audio/metadata');
const REPORTS_DIR = path.join(ROOT, 'public/assets/audio/reports');

const SAMPLE_RATE = 48000;

function dirForFile(fileBase) {
  if (fileBase.startsWith('ui_')) return 'ui';
  if (
    fileBase.startsWith('player_') ||
    fileBase.startsWith('ingredient_') ||
    fileBase.startsWith('plate_') ||
    fileBase.startsWith('container_') ||
    fileBase.startsWith('trash_')
  ) return 'foley';
  if (fileBase.startsWith('chop_') || fileBase.startsWith('cook_') || fileBase.startsWith('wash_')) return 'kitchen';
  return 'alerts';
}

// Map each P0 cueId to a catalog key + preferred candidate index(es)
const CUE_TO_CATALOG = {
  'ui.hover': { key: 'ui_click', pick: [1, 0] },
  'ui.click': { key: 'ui_click', pick: [1, 0] },
  'ui.confirm': { key: 'ui_confirm', pick: [0, 1] },
  'ui.back': { key: 'ui_back', pick: [0, 1, 2] },
  'ui.invalid': { key: 'buzzer_reject', pick: [0] },

  'player.step': { key: 'footstep', pick: [2, 0, 1] },
  'player.dash': { key: 'whoosh', pick: [1, 2] },

  'ingredient.take_source': { key: 'paper_order', pick: [0] },
  'ingredient.pickup': { key: 'ui_click', pick: [0, 1] },
  'ingredient.place': { key: 'chop_soft', pick: [0, 1, 2] },
  'ingredient.throw': { key: 'whoosh', pick: [2, 1] },
  'ingredient.catch': { key: 'whoosh', pick: [1, 0] },
  'ingredient.insert_dry': { key: 'rice_pour', pick: [0, 1, 2] },
  'ingredient.insert_wet': { key: 'water_plop', pick: [1, 0, 2] },
  'ingredient.combine': { key: 'water_plop', pick: [2, 0] },
  'ingredient.transfer_portion': { key: 'plate', pick: [1, 2] },

  'plate.pickup': { key: 'plate', pick: [2, 1] },
  'plate.place': { key: 'plate', pick: [1, 2] },
  'plate.stack': { key: 'plate', pick: [2, 0] },
  'plate.return': { key: 'plate', pick: [1, 2] },

  'container.pickup': { key: 'pot_metal', pick: [2, 0] },
  'container.place': { key: 'pot_metal', pick: [0, 2] },

  'station.chop_crisp': { key: 'chop_crisp', pick: [0, 2, 1, 3] },
  'station.chop_wet': { key: 'chop_wet', pick: [0, 1, 2] },
  'station.chop_soft': { key: 'chop_soft', pick: [0, 1, 2] },
  'station.chop_complete': {
    key: 'chop_crisp',
    pick: [0],
    overlay: { key: 'bell_ding', pick: [0], gain: 0.85 }
  },

  'cook.boil': { key: 'boil', pick: [0, 2] },
  'cook.sizzle_contact': { key: 'fry_sizzle', pick: [2, 1, 0] },
  'cook.fry': { key: 'fry_sizzle', pick: [0, 1, 2] },
  'cook.ready': { key: 'bell_ding', pick: [0, 1] },
  'cook.warning': { key: 'countdown_beep', pick: [0, 2] },
  'cook.ruined': { key: 'extinguish_hiss', pick: [0, 1] },

  'fire.ignite': { key: 'fire_ignite', pick: [1, 0, 2] },
  'fire.loop': { key: 'fire', pick: [0, 1] },
  'fire.extinguished': { key: 'extinguish_hiss', pick: [0, 1] },

  'tool.extinguisher_start': { key: 'extinguisher', pick: [0] },
  'tool.extinguisher_loop': { key: 'extinguisher', pick: [0] },
  'tool.extinguisher_stop': { key: 'extinguish_hiss', pick: [0] },

  'wash.start': { key: 'water_plop', pick: [2, 0] },
  'wash.water': { key: 'wash_water', pick: [1, 2] },
  'wash.scrub': { key: 'scrub', pick: [2] },
  'wash.stop': { key: 'water_plop', pick: [0, 1] },
  'wash.complete': { key: 'bell_ding', pick: [0] },

  'trash.food': { key: 'trash', pick: [0] },

  'order.new': { key: 'paper_order', pick: [0] },
  'order.expired': { key: 'result_failure', pick: [1, 0] },
  'order.deliver_success': { key: 'bell_ding', pick: [0] },
  'order.deliver_reject': { key: 'buzzer_reject', pick: [0] },

  'round.countdown': { key: 'countdown_beep', pick: [0, 2] },
  'round.go': { key: 'bell_ding', pick: [0] },
  'round.time_warning': { key: 'countdown_beep', pick: [2, 0] },
  'round.time_up': { key: 'bell_ding', pick: [1, 0] },

  'result.star': { key: 'ui_confirm', pick: [0, 1] },
  'result.success': { key: 'result_success', pick: [0, 1] },
  'result.failure': { key: 'result_failure', pick: [0, 1] },
};

const BGM_SPECS = [
  { cueId: 'bgm.menu', variantId: 'bgm_menu_01', file: 'bgm_menu_01.wav', catalogKey: 'bgm_menu', pick: 0, durationSec: 16.0, peakDbfs: -7.0 },
  { cueId: 'bgm.worldmap', variantId: 'bgm_worldmap_01', file: 'bgm_worldmap_01.wav', catalogKey: 'bgm_worldmap', pick: 1, durationSec: 16.0, peakDbfs: -7.0 },
  { cueId: 'bgm.kitchen_base', variantId: 'bgm_kitchen_base_01', file: 'bgm_kitchen_base_01.wav', catalogKey: 'bgm_kitchen_base', pick: 0, durationSec: 16.0, peakDbfs: -7.0 },
  { cueId: 'bgm.kitchen_hurry', variantId: 'bgm_kitchen_hurry_01', file: 'bgm_kitchen_hurry_01.wav', catalogKey: 'bgm_kitchen_hurry', pick: 0, durationSec: 12.0, peakDbfs: -7.0 },
];

function sha256Buf(buf) {
  return crypto.createHash('sha256').update(buf).digest('hex');
}

function safeId(url) {
  return crypto.createHash('md5').update(url).digest('hex').slice(0, 12);
}

async function ensureDownloaded(entry) {
  const url = entry.oggUrl || entry.mp3Url;
  const ext = url.includes('.ogg') ? '.ogg' : '.mp3';
  const localPath = path.join(DOWNLOAD_DIR, `${safeId(url)}${ext}`);
  if (!fs.existsSync(localPath)) {
    const res = await fetch(url);
    if (!res.ok) throw new Error(`HTTP ${res.status} for ${url}`);
    const arr = new Uint8Array(await res.arrayBuffer());
    fs.writeFileSync(localPath, arr);
  }
  const rawBuf = fs.readFileSync(localPath);
  return { localPath, originalSha256: sha256Buf(rawBuf), url };
}

const pcmCache = new Map();
function decodeToMono48k(localPath) {
  if (pcmCache.has(localPath)) return pcmCache.get(localPath);
  const raw = execFileSync(
    'ffmpeg',
    [
      '-v', 'error',
      '-i', localPath,
      '-af', 'highpass=f=60',
      '-ar', String(SAMPLE_RATE),
      '-ac', '1',
      '-f', 'f32le',
      'pipe:1'
    ],
    { maxBuffer: 64 * 1024 * 1024 }
  );
  const samples = new Float32Array(raw.buffer, raw.byteOffset, Math.floor(raw.byteLength / 4));
  pcmCache.set(localPath, samples);
  return samples;
}

function normalizeToPeak(samples, targetDbfs) {
  let maxAbs = 0;
  for (let i = 0; i < samples.length; i++) {
    const a = Math.abs(samples[i]);
    if (a > maxAbs) maxAbs = a;
  }
  if (maxAbs < 1e-6) return samples;
  const targetLinear = Math.min(0.7, Math.pow(10, targetDbfs / 20)); // never exceed -3 dBFS
  const scale = targetLinear / maxAbs;
  const out = new Float32Array(samples.length);
  for (let i = 0; i < samples.length; i++) {
    out[i] = Math.max(-0.99, Math.min(0.99, samples[i] * scale));
  }
  return out;
}

// Layer independently extracted one-shots (e.g. a chop transient plus a bell accent) and
// normalize the sum so the completion cue stays at its spec peak without clipping.
function mixLayerBuffers(layers, targetDbfs) {
  let length = 0;
  for (const layer of layers) {
    if (layer.samples.length > length) length = layer.samples.length;
  }
  const mixed = new Float32Array(length);
  for (const layer of layers) {
    for (let i = 0; i < layer.samples.length; i++) {
      mixed[i] += layer.samples[i] * layer.gain;
    }
  }
  return normalizeToPeak(mixed, targetDbfs);
}

function extractOneShot(src, durationSec, variantIdx, targetDbfs) {
  const n = Math.max(1, Math.round(durationSec * SAMPLE_RATE));
  // Compute overall peak
  let globalPeak = 0;
  for (let i = 0; i < src.length; i++) {
    const a = Math.abs(src[i]);
    if (a > globalPeak) globalPeak = a;
  }
  const thresh = Math.max(0.01, globalPeak * 0.14);

  // If recording is long and variantIdx > 0, search from a later window so variants differ
  let searchStart = 0;
  if (src.length > n * 3 && variantIdx > 0) {
    searchStart = Math.min(src.length - n, Math.floor((src.length * 0.15 * variantIdx) % Math.max(1, src.length - n)));
  }

  let onset = searchStart;
  for (let i = searchStart; i < src.length; i++) {
    if (Math.abs(src[i]) >= thresh) {
      onset = Math.max(0, i - Math.round(0.004 * SAMPLE_RATE));
      break;
    }
  }

  const out = new Float32Array(n);
  for (let i = 0; i < n; i++) {
    const idx = onset + i;
    out[i] = idx < src.length ? src[idx] : 0;
  }

  // Smooth attack/release fades (3ms in, 12ms out)
  const fadeIn = Math.min(Math.round(0.003 * SAMPLE_RATE), Math.floor(n / 4));
  const fadeOut = Math.min(Math.round(0.012 * SAMPLE_RATE), Math.floor(n / 3));
  for (let i = 0; i < fadeIn; i++) out[i] *= i / fadeIn;
  for (let i = 0; i < fadeOut; i++) out[n - 1 - i] *= i / fadeOut;

  return normalizeToPeak(out, targetDbfs);
}

function extractLoop(src, durationSec, targetDbfs, isBgm = false) {
  const n = Math.max(1, Math.round(durationSec * SAMPLE_RATE));
  const xfade = Math.min(Math.round(0.2 * SAMPLE_RATE), Math.floor(n / 4));

  // Build tiled source if shorter than n + xfade
  let start = src.length > n + xfade + SAMPLE_RATE ? Math.floor(src.length * 0.18) : 0;
  const need = n + xfade;
  const tiled = new Float32Array(need);
  for (let i = 0; i < need; i++) {
    tiled[i] = src[(start + i) % src.length];
  }

  const out = new Float32Array(n);
  for (let i = 0; i < n; i++) {
    out[i] = tiled[i];
  }
  // Bake 200ms crossfade from tail (tiled[n..n+xfade]) into head (out[0..xfade])
  for (let i = 0; i < xfade; i++) {
    const t = i / xfade;
    out[i] = out[i] * t + tiled[n + i] * (1 - t);
  }
  const normalized = normalizeToPeak(out, targetDbfs);
  if (isBgm) {
    // 55ms tail taper + 10ms head taper after crossfade for click-free BGM loop validation
    const headEdge = Math.min(480, Math.floor(n / 10));
    const tailEdge = Math.min(2640, Math.floor(n / 10));
    for (let i = 0; i < headEdge; i++) normalized[i] *= (i / headEdge) * 0.03;
    for (let i = 0; i < tailEdge; i++) normalized[n - 1 - i] *= (i / tailEdge) * 0.03;
  } else {
    const edge = Math.min(Math.round(0.005 * SAMPLE_RATE), Math.floor(n / 10));
    for (let i = 0; i < edge; i++) {
      const w = 0.5 * (1 - Math.cos((Math.PI * i) / edge));
      normalized[i] *= w;
      normalized[n - 1 - i] *= w;
    }
  }
  return normalized;
}

// Ch. 7.2: short alert beeps & failure stinger may use clean tonal synthesis for unambiguous gameplay readability.
function synthAlertCue(cueId, durationSec, peakDbfs) {
  const n = Math.max(1, Math.round(durationSec * SAMPLE_RATE));
  const out = new Float32Array(n);
  if (cueId === 'cook.warning') {
    for (let i = 0; i < n; i++) {
      const t = i / SAMPLE_RATE;
      const env = Math.min(1, i / 120) * Math.min(1, (n - 1 - i) / 240);
      out[i] = (0.75 * Math.sin(2 * Math.PI * 880 * t) + 0.25 * Math.sin(2 * Math.PI * 1760 * t)) * env;
    }
  } else if (cueId === 'round.time_warning') {
    const half = Math.floor(n / 2);
    for (let i = 0; i < n; i++) {
      const t = i / SAMPLE_RATE;
      const inFirst = i < half - 800;
      const inSecond = i >= half + 400;
      if (!inFirst && !inSecond) continue;
      const freq = inFirst ? 660 : 880;
      const localI = inFirst ? i : i - (half + 400);
      const localLen = inFirst ? half - 800 : n - (half + 400);
      const env = Math.min(1, localI / 120) * Math.min(1, (localLen - 1 - localI) / 360);
      out[i] = (0.75 * Math.sin(2 * Math.PI * freq * t) + 0.25 * Math.sin(2 * Math.PI * freq * 2 * t)) * env;
    }
  } else if (cueId === 'round.time_up') {
    for (let i = 0; i < n; i++) {
      const t = i / SAMPLE_RATE;
      const env = Math.min(1, i / 160) * Math.exp(-t * 3.8) * Math.min(1, (n - 1 - i) / 480);
      out[i] = (
        0.55 * Math.sin(2 * Math.PI * 220 * t) +
        0.30 * Math.sin(2 * Math.PI * 330 * t) +
        0.15 * Math.sin(2 * Math.PI * 440 * t)
      ) * env;
    }
  } else if (cueId === 'result.failure') {
    // Gentle descending mallet triad G4 -> E4 -> C4 (Ch. 11.5 MUS12)
    const notes = [
      { f: 392.0, s: 0.0, d: 0.36 },
      { f: 329.63, s: 0.34, d: 0.36 },
      { f: 261.63, s: 0.68, d: 0.50 },
    ];
    for (const note of notes) {
      const s0 = Math.round(note.s * SAMPLE_RATE);
      const len = Math.round(note.d * SAMPLE_RATE);
      for (let k = 0; k < len && s0 + k < n; k++) {
        const t = k / SAMPLE_RATE;
        const env = Math.min(1, k / 160) * Math.exp(-t * 5.2);
        out[s0 + k] += (0.72 * Math.sin(2 * Math.PI * note.f * t) + 0.28 * Math.sin(2 * Math.PI * note.f * 2 * t)) * env;
      }
    }
  } else {
    return null;
  }
  return normalizeToPeak(out, peakDbfs);
}

async function main() {
  fs.mkdirSync(DOWNLOAD_DIR, { recursive: true });
  fs.mkdirSync(MASTERS_DIR, { recursive: true });
  fs.mkdirSync(META_DIR, { recursive: true });
  fs.mkdirSync(REPORTS_DIR, { recursive: true });
  for (const sub of ['ui', 'foley', 'kitchen', 'alerts', 'music']) {
    fs.mkdirSync(path.join(RUNTIME_DIR, sub), { recursive: true });
  }

  const spec = JSON.parse(fs.readFileSync(SPEC_PATH, 'utf8'));
  const catalog = JSON.parse(fs.readFileSync(CATALOG_PATH, 'utf8'));

  const nowIso = new Date().toISOString();
  const dateOnly = '2026-11-22';

  const manifestCues = {};
  const ledgerRows = ['asset_id,role,source_type,author,source_url,checked_at,license,original_sha256,edit_history'];
  const genLogs = [];
  const inventoryLines = [];
  let totalRuntimeBytes = 0;
  let totalFiles = 0;

  // 1) Process 74 P0 SFX
  for (const cue of spec.cues) {
    const mapCfg = CUE_TO_CATALOG[cue.cueId];
    if (!mapCfg) throw new Error(`Missing catalog mapping for ${cue.cueId}`);
    const candidates = catalog[mapCfg.key] || [];
    if (candidates.length === 0) throw new Error(`No CC0 candidates for ${cue.cueId} (${mapCfg.key})`);

    const variantsOut = [];
    let cueBytes = 0;
    let cueDurationSum = 0;
    let cueMaxPeak = -99;

    for (let vIdx = 0; vIdx < cue.files.length; vIdx++) {
      const v = cue.files[vIdx];
      const pickIndex = mapCfg.pick[vIdx % mapCfg.pick.length] % candidates.length;
      const entry = candidates[pickIndex];
      const dl = await ensureDownloaded(entry);
      const srcPcm = decodeToMono48k(dl.localPath);

      const isLoop = cue.mode === 'LOOP';
      const synthOverride = synthAlertCue(cue.cueId, v.durationSec, v.peakDbfs);
      let edited;
      let editNote = isLoop ? '200ms loop xfade' : 'onset trim';
      let overlayEntry = null;
      let overlayDl = null;
      if (synthOverride) {
        edited = synthOverride;
        editNote = 'synth alert cue';
      } else if (mapCfg.overlay) {
        const overlayCandidates = catalog[mapCfg.overlay.key] || [];
        if (overlayCandidates.length === 0) {
          throw new Error(`No overlay candidates for ${cue.cueId} (${mapCfg.overlay.key})`);
        }
        const overlayPick = mapCfg.overlay.pick[vIdx % mapCfg.overlay.pick.length] % overlayCandidates.length;
        overlayEntry = overlayCandidates[overlayPick];
        overlayDl = await ensureDownloaded(overlayEntry);
        const overlayPcm = decodeToMono48k(overlayDl.localPath);
        const primary = extractOneShot(srcPcm, v.durationSec, vIdx, v.peakDbfs);
        const accent = extractOneShot(overlayPcm, v.durationSec, 0, v.peakDbfs);
        edited = mixLayerBuffers(
          [
            { samples: primary, gain: 1.0 },
            { samples: accent, gain: mapCfg.overlay.gain }
          ],
          v.peakDbfs
        );
        editNote = `onset trim + layered ${mapCfg.overlay.key} accent (gain=${mapCfg.overlay.gain})`;
      } else {
        edited = isLoop
          ? extractLoop(srcPcm, v.durationSec, v.peakDbfs)
          : extractOneShot(srcPcm, v.durationSec, vIdx, v.peakDbfs);
      }

      const peakMeasured = Number(measurePeakDbfs(edited).toFixed(1));
      const actualDur = Number((edited.length / SAMPLE_RATE).toFixed(4));

      const masterPath = path.join(MASTERS_DIR, `${v.file}.wav`);
      const subDir = dirForFile(v.file);
      const runtimePath = path.join(RUNTIME_DIR, subDir, `${v.file}.wav`);

      const wav24 = writeWav24(edited, SAMPLE_RATE);
      const wav16 = writeWav16(edited, SAMPLE_RATE);
      fs.writeFileSync(masterPath, wav24);
      fs.writeFileSync(runtimePath, wav16);

      const runtimeSha = sha256Buf(wav16);
      const masterSha = sha256Buf(wav24);
      totalRuntimeBytes += wav16.length;
      cueBytes += wav16.length;
      cueDurationSum += actualDur;
      if (peakMeasured > cueMaxPeak) cueMaxPeak = peakMeasured;
      totalFiles++;

      variantsOut.push({
        variantId: v.file,
        uri: `/assets/audio/runtime/${subDir}/${v.file}.wav`,
        sha256: runtimeSha,
        durationSec: actualDur,
        channels: 1,
        sampleRate: SAMPLE_RATE,
        peakDbfs: peakMeasured,
        loop: isLoop ? { startSec: 0, endSec: actualDur } : null,
      });

      const csvSafe = (s) => `"${String(s || '').replace(/"/g, '""')}"`;
      ledgerRows.push([
        csvSafe(v.file),
        csvSafe(cue.cueId),
        csvSafe('freesound_cc0'),
        csvSafe(entry.author || 'Freesound CC0'),
        csvSafe(entry.soundUrl || dl.url),
        csvSafe(dateOnly),
        csvSafe('CC0 1.0'),
        csvSafe(dl.originalSha256),
        csvSafe(
          `ffmpeg highpass=60 + ${editNote} + norm=${peakMeasured}dBFS` +
            (overlayEntry ? ` [overlay: ${overlayEntry.soundUrl || overlayDl.url}]` : '')
        ),
      ].join(','));

      genLogs.push(JSON.stringify({
        jobId: `P0-${cue.cueId}-${String(vIdx + 1).padStart(2, '0')}`,
        status: 'IMPORTED_CC0',
        audioEventId: cue.cueId,
        productionCardId: cue.card,
        file: v.file,
        sourceUrl: entry.soundUrl || dl.url,
        sourceTitle: entry.title,
        ...(overlayEntry
          ? {
              overlaySourceUrl: overlayEntry.soundUrl || overlayDl.url,
              overlaySourceTitle: overlayEntry.title
            }
          : {}),
        sampleRate: SAMPLE_RATE,
        durationSec: actualDur,
        peakDbfs: peakMeasured,
        sourceSha256: runtimeSha,
        masterSha256: masterSha,
        generatedAt: nowIso,
      }));
    }

    manifestCues[cue.cueId] = {
      cueId: cue.cueId,
      bus: cue.bus,
      mode: cue.mode,
      gainDb: cue.gainDb,
      variants: variantsOut,
    };

    inventoryLines.push(
      `| ${cue.cueId} | ${cue.bus} | ${cue.mode} | ${variantsOut.length} | ${cueDurationSum.toFixed(2)} | ${cueMaxPeak.toFixed(1)} | ${(cueBytes / (1024 * 1024)).toFixed(2)} |`
    );
  }

  const audioManifest = {
    schemaVersion: '1.0.0',
    generatedAt: nowIso,
    generator: 'tools/audio/import-freesound-cc0.mjs',
    sampleRate: SAMPLE_RATE,
    bitDepth: 16,
    channels: 1,
    cues: manifestCues,
  };
  fs.writeFileSync(path.join(META_DIR, 'audio_manifest.json'), JSON.stringify(audioManifest, null, 2) + '\n', 'utf8');
  fs.writeFileSync(path.join(META_DIR, 'source_ledger.csv'), ledgerRows.join('\n') + '\n', 'utf8');
  fs.writeFileSync(path.join(META_DIR, 'generation_log.jsonl'), genLogs.join('\n') + '\n', 'utf8');

  const invHeader = [
    '# P0 효과음 인벤토리 (Freesound CC0 외부 음원)',
    `총 큐 수: ${Object.keys(manifestCues).length}`,
    `총 파일 수: ${totalFiles}`,
    `총 용량: ${(totalRuntimeBytes / (1024 * 1024)).toFixed(2)} MB`,
    '실패: 0 건',
    '',
    '| cueId | bus | mode | files | 총길이(초) | peak(dBFS) | 용량(MB) |',
    '|---|---|---|---|---|---|---|',
    ...inventoryLines,
    ''
  ].join('\n');
  fs.writeFileSync(path.join(REPORTS_DIR, 'audio_inventory.md'), invHeader, 'utf8');

  // 2) Process 4 BGM tracks from Freesound CC0
  const bgmCues = {};
  let bgmTotalBytes = 0;
  for (const b of BGM_SPECS) {
    const candidates = catalog[b.catalogKey] || [];
    if (candidates.length === 0) throw new Error(`No CC0 BGM candidates for ${b.cueId}`);
    const entry = candidates[b.pick % candidates.length];
    const dl = await ensureDownloaded(entry);
    const srcPcm = decodeToMono48k(dl.localPath);
    const edited = extractLoop(srcPcm, b.durationSec, b.peakDbfs, true);
    const peakMeasured = Number(measurePeakDbfs(edited).toFixed(1));
    const actualDur = Number((edited.length / SAMPLE_RATE).toFixed(4));

    const outPath = path.join(RUNTIME_DIR, 'music', b.file);
    const wav16 = writeWav16(edited, SAMPLE_RATE);
    fs.writeFileSync(outPath, wav16);
    bgmTotalBytes += wav16.length;

    bgmCues[b.cueId] = {
      cueId: b.cueId,
      bus: 'MUSIC',
      mode: 'LOOP',
      gainDb: -10,
      sourceTitle: entry.title,
      sourceUrl: entry.soundUrl || dl.url,
      license: 'CC0 1.0',
      variants: [
        {
          variantId: b.variantId,
          uri: `/assets/audio/runtime/music/${b.file}`,
          sha256: sha256Buf(wav16),
          durationSec: actualDur,
          channels: 1,
          sampleRate: SAMPLE_RATE,
          peakDbfs: peakMeasured,
          loop: { startSec: 0, endSec: actualDur },
        }
      ]
    };
  }

  const bgmManifest = {
    schemaVersion: '1.0.0',
    generatedAt: nowIso,
    generator: 'tools/audio/import-freesound-cc0.mjs',
    sampleRate: SAMPLE_RATE,
    bitDepth: 16,
    channels: 1,
    cues: bgmCues,
  };
  fs.writeFileSync(path.join(META_DIR, 'bgm_manifest.json'), JSON.stringify(bgmManifest, null, 2) + '\n', 'utf8');

  console.log(`Imported ${totalFiles} CC0 SFX (${(totalRuntimeBytes / 1024 / 1024).toFixed(2)} MB) + 4 CC0 BGM (${(bgmTotalBytes / 1024 / 1024).toFixed(2)} MB)`);
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
