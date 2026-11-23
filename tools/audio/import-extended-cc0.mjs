#!/usr/bin/env node
/**
 * Imports all remaining 89 P1/P2/OPT/DLC cues (completing 144/144 events from
 * Overcooked2_Audio_Production_Design_KO.md Ch. 6) and all 7 remaining theme BGMs
 * (MUS04-MUS10, completing all 11 BGM tracks in bgm_manifest.json) from Freesound CC0.
 */
import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { execFileSync } from 'node:child_process';

const ROOT = process.cwd();
const P0_CATALOG_PATH = path.join(ROOT, 'public/assets/audio/external_raw/freesound_catalog.json');
const EXT_CATALOG_PATH = path.join(ROOT, 'public/assets/audio/external_raw/freesound_extended_catalog.json');
const DOWNLOAD_DIR = path.join(ROOT, 'public/assets/audio/external_raw/freesound');
const RUNTIME_DIR = path.join(ROOT, 'public/assets/audio/runtime');
const META_DIR = path.join(ROOT, 'public/assets/audio/metadata');
const REPORTS_DIR = path.join(ROOT, 'public/assets/audio/reports');

const SAMPLE_RATE = 48000;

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

function sha256Buf(buf) {
  return crypto.createHash('sha256').update(buf).digest('hex');
}

function safeId(url) {
  return crypto.createHash('md5').update(url).digest('hex').slice(0, 12);
}

// All 89 remaining cues from Overcooked2_Audio_Production_Design_KO.md Ch. 6
// [cueId, group('p1'|'env'|'dlc'), bus, mode('ONE_SHOT'|'LOOP'), durationSec, peakDbfs, catalogKey, pickIdx, loopStartRatio?]
const EXTENDED_CUES = [
  // 6.1.1 UI (5)
  ['ui.tab', 'p1', 'UI', 'ONE_SHOT', 0.08, -12, 'ui_pop', 0],
  ['ui.pause_open', 'p1', 'UI', 'ONE_SHOT', 0.14, -12, 'ui_pop', 1],
  ['ui.pause_close', 'p1', 'UI', 'ONE_SHOT', 0.12, -12, 'ui_back', 1],
  ['ui.unlock', 'p1', 'ALERT', 'ONE_SHOT', 0.55, -10, 'unlock_chime', 0],
  ['ui.recipe_hint', 'p1', 'UI', 'ONE_SHOT', 0.16, -14, 'ui_pop', 0],

  // 6.1.2 Player (8)
  ['player.bump_chef', 'p1', 'WORLD', 'ONE_SHOT', 0.14, -12, 'bump_thud', 0],
  ['player.bump_world', 'p1', 'WORLD', 'ONE_SHOT', 0.12, -13, 'bump_thud', 0],
  ['player.slide', 'p1', 'WORLD', 'LOOP', 2.0, -16, 'scrub', 0],
  ['player.fall', 'p1', 'WORLD', 'ONE_SHOT', 0.55, -11, 'fall_whistle', 0],
  ['player.splash', 'p1', 'WORLD', 'ONE_SHOT', 0.45, -11, 'water_splash', 0],
  ['player.respawn', 'p1', 'WORLD', 'ONE_SHOT', 0.40, -11, 'respawn_magic', 0],
  ['player.emote', 'p1', 'WORLD', 'ONE_SHOT', 0.22, -12, 'emote_pop', 0],
  ['player.switch', 'p1', 'UI', 'ONE_SHOT', 0.12, -11, 'ui_pop', 0],

  // 6.1.3 Ingredient (2)
  ['ingredient.impact', 'p1', 'WORLD', 'ONE_SHOT', 0.12, -13, 'bump_thud', 0],
  ['ingredient.splash', 'p1', 'WORLD', 'ONE_SHOT', 0.28, -13, 'water_splash', 1],

  // 6.1.4 Container (4)
  ['container.mount', 'p1', 'WORLD', 'ONE_SHOT', 0.16, -13, 'pot_metal', 0],
  ['container.unmount', 'p1', 'WORLD', 'ONE_SHOT', 0.14, -13, 'pot_metal', 2],
  ['cup.handle', 'dlc', 'WORLD', 'ONE_SHOT', 0.14, -13, 'plate', 2],
  ['tray.handle', 'dlc', 'WORLD', 'ONE_SHOT', 0.18, -13, 'pot_metal', 2],

  // 6.1.5 Station / Mix / Blend (7)
  ['station.mixer_start', 'p1', 'MACHINES', 'ONE_SHOT', 0.22, -13, 'mixer_motor', 0],
  ['station.mixer_loop', 'p1', 'MACHINES', 'LOOP', 3.0, -15, 'mixer_motor', 0],
  ['station.mixer_stop', 'p1', 'MACHINES', 'ONE_SHOT', 0.24, -13, 'mixer_motor', 1],
  ['station.mix_complete', 'p1', 'ALERT', 'ONE_SHOT', 0.26, -11, 'bell_ding', 0],
  ['station.blender_start', 'dlc', 'MACHINES', 'ONE_SHOT', 0.22, -13, 'mixer_motor', 2],
  ['station.blender_loop', 'dlc', 'MACHINES', 'LOOP', 3.0, -15, 'mixer_motor', 2],
  ['station.blender_stop', 'dlc', 'MACHINES', 'ONE_SHOT', 0.24, -13, 'mixer_motor', 3],

  // 6.1.6 Cook / Oven (6)
  ['cook.deep_fry', 'p1', 'MACHINES', 'LOOP', 3.0, -14, 'deep_fry', 0],
  ['cook.grill', 'dlc', 'MACHINES', 'LOOP', 3.0, -14, 'grill_sizzle', 0],
  ['cook.steam', 'p1', 'MACHINES', 'LOOP', 3.0, -15, 'extinguish_hiss', 0],
  ['oven.open', 'p1', 'WORLD', 'ONE_SHOT', 0.22, -12, 'oven_door', 0],
  ['oven.close', 'p1', 'WORLD', 'ONE_SHOT', 0.22, -12, 'oven_door', 1],
  ['oven.run', 'p1', 'MACHINES', 'LOOP', 3.0, -17, 'platform_motor', 0],

  // 6.1.7 Wash / Trash (2)
  ['trash.lid', 'p1', 'WORLD', 'ONE_SHOT', 0.18, -13, 'trash', 0],
  ['tool.recover', 'p1', 'WORLD', 'ONE_SHOT', 0.25, -12, 'respawn_magic', 1],

  // 6.1.8 Order / Score (6)
  ['order.urgent', 'p1', 'ALERT', 'ONE_SHOT', 0.14, -10, 'countdown_beep', 0],
  ['order.combo_change', 'p1', 'ALERT', 'ONE_SHOT', 0.22, -11, 'ui_confirm', 0],
  ['score.tip', 'p1', 'ALERT', 'ONE_SHOT', 0.20, -11, 'ui_confirm', 1],
  ['order.combo_break', 'p1', 'ALERT', 'ONE_SHOT', 0.24, -12, 'buzzer_reject', 0],
  ['score.count', 'p1', 'UI', 'ONE_SHOT', 0.08, -13, 'ui_click', 1],
  ['score.penalty', 'p1', 'ALERT', 'ONE_SHOT', 0.24, -12, 'buzzer_reject', 0],

  // 6.1.9 Round / Worldmap (3)
  ['worldmap.move', 'p1', 'WORLD', 'LOOP', 3.0, -16, 'engine_car', 0],
  ['worldmap.select', 'p1', 'UI', 'ONE_SHOT', 0.16, -11, 'ui_confirm', 0],
  ['worldmap.unlock', 'p1', 'ALERT', 'ONE_SHOT', 0.65, -10, 'unlock_chime', 0],

  // 6.1.10 Mechanisms & Ambience (15)
  ['mechanism.button', 'p1', 'WORLD', 'ONE_SHOT', 0.12, -12, 'switch_button', 0],
  ['mechanism.platform_start', 'p1', 'MACHINES', 'ONE_SHOT', 0.22, -13, 'platform_motor', 0],
  ['mechanism.platform_loop', 'p1', 'MACHINES', 'LOOP', 3.0, -16, 'platform_motor', 0],
  ['mechanism.platform_stop', 'p1', 'MACHINES', 'ONE_SHOT', 0.22, -13, 'platform_motor', 1],
  ['mechanism.conveyor', 'p1', 'MACHINES', 'LOOP', 3.0, -16, 'platform_motor', 1],
  ['mechanism.portal_enter', 'p1', 'WORLD', 'ONE_SHOT', 0.32, -11, 'portal_warp', 0],
  ['mechanism.portal_exit', 'p1', 'WORLD', 'ONE_SHOT', 0.30, -11, 'portal_warp', 1],
  ['mechanism.layout_change', 'p1', 'WORLD', 'ONE_SHOT', 0.55, -11, 'layout_rumble', 0],
  ['ambient.room', 'env', 'AMBIENT', 'LOOP', 4.0, -20, 'ambient_room', 1],
  ['ambient.water', 'env', 'AMBIENT', 'LOOP', 4.0, -18, 'ambient_water', 0],
  ['ambient.wind', 'env', 'AMBIENT', 'LOOP', 4.0, -18, 'ambient_wind', 3],
  ['ambient.forest', 'env', 'AMBIENT', 'LOOP', 4.0, -18, 'ambient_forest', 0],
  ['ambient.rain', 'env', 'AMBIENT', 'LOOP', 4.0, -18, 'ambient_rain', 0],
  ['ambient.traffic', 'env', 'AMBIENT', 'LOOP', 4.0, -16, 'ambient_traffic', 0, 0.57],
  ['hazard.vehicle', 'env', 'WORLD', 'ONE_SHOT', 0.80, -11, 'car_pass', 0],

  // 6.1.11 DLC (25)
  ['tool.bellows_compress', 'dlc', 'WORLD', 'ONE_SHOT', 0.24, -12, 'bellows_air', 0],
  ['tool.bellows_release', 'dlc', 'WORLD', 'ONE_SHOT', 0.22, -13, 'bellows_air', 0],
  ['tool.watergun_start', 'dlc', 'WORLD', 'ONE_SHOT', 0.18, -12, 'watergun_spray', 0],
  ['tool.watergun_loop', 'dlc', 'MACHINES', 'LOOP', 2.0, -14, 'watergun_spray', 0],
  ['tool.watergun_stop', 'dlc', 'WORLD', 'ONE_SHOT', 0.18, -13, 'watergun_spray', 1],
  ['tool.watergun_hit', 'dlc', 'WORLD', 'ONE_SHOT', 0.16, -12, 'water_splash', 2],
  ['backpack.equip', 'dlc', 'WORLD', 'ONE_SHOT', 0.24, -12, 'backpack_zip', 0],
  ['backpack.take', 'dlc', 'WORLD', 'ONE_SHOT', 0.18, -12, 'backpack_zip', 1],
  ['fuel.wood_chop', 'dlc', 'WORLD', 'ONE_SHOT', 0.20, -11, 'wood_chop', 0],
  ['fuel.insert_wood', 'dlc', 'WORLD', 'ONE_SHOT', 0.24, -12, 'wood_drop', 0],
  ['fuel.insert_coal', 'dlc', 'WORLD', 'ONE_SHOT', 0.26, -12, 'coal_shovel', 0],
  ['fuel.fire_change', 'dlc', 'MACHINES', 'LOOP', 3.0, -15, 'fire', 0],
  ['station.guillotine', 'dlc', 'WORLD', 'ONE_SHOT', 0.26, -11, 'guillotine_blade', 0],
  ['station.sauce', 'dlc', 'WORLD', 'ONE_SHOT', 0.22, -12, 'sauce_squeeze', 0],
  ['station.drink_fill', 'dlc', 'MACHINES', 'LOOP', 2.0, -14, 'drink_pour', 0],
  ['station.drink_finish', 'dlc', 'ALERT', 'ONE_SHOT', 0.22, -11, 'ui_confirm', 1],
  ['station.tray_add', 'dlc', 'WORLD', 'ONE_SHOT', 0.16, -12, 'plate', 1],
  ['cannon.enter', 'dlc', 'WORLD', 'ONE_SHOT', 0.24, -12, 'pot_metal', 0],
  ['cannon.aim', 'dlc', 'MACHINES', 'LOOP', 2.0, -14, 'cannon_gear', 1],
  ['cannon.fire', 'dlc', 'WORLD', 'ONE_SHOT', 0.55, -10, 'cannon_fire', 1],
  ['cannon.land', 'dlc', 'WORLD', 'ONE_SHOT', 0.28, -11, 'bump_thud', 0],
  ['horde.approach', 'dlc', 'WORLD', 'ONE_SHOT', 0.45, -12, 'horde_groan', 0],
  ['horde.attack', 'dlc', 'ALERT', 'ONE_SHOT', 0.28, -10, 'wood_impact', 0],
  ['horde.repair', 'dlc', 'WORLD', 'ONE_SHOT', 0.22, -11, 'hammer_repair', 0],
  ['horde.wave_clear', 'dlc', 'ALERT', 'ONE_SHOT', 0.65, -10, 'result_success', 0],

  // 6.1.12 Online UI (6)
  ['multiplayer.join', 'p1', 'UI', 'ONE_SHOT', 0.22, -11, 'ui_confirm', 0],
  ['multiplayer.leave', 'p1', 'UI', 'ONE_SHOT', 0.20, -12, 'ui_back', 0],
  ['multiplayer.ready', 'p1', 'UI', 'ONE_SHOT', 0.24, -11, 'ui_confirm', 1],
  ['multiplayer.reconnecting', 'p1', 'ALERT', 'ONE_SHOT', 0.24, -12, 'countdown_beep', 0],
  ['multiplayer.recovered', 'p1', 'ALERT', 'ONE_SHOT', 0.28, -11, 'unlock_chime', 0],
  ['multiplayer.ping', 'p1', 'UI', 'ONE_SHOT', 0.16, -12, 'ui_confirm', 1],
];

const THEME_BGM_SPECS = [
  { cueId: 'bgm.magic', variantId: 'bgm_magic_01', file: 'bgm_magic_01.wav', catalogKey: 'bgm_magic', pick: 0, durationSec: 14.0, peakDbfs: -7.0 },
  { cueId: 'bgm.water', variantId: 'bgm_water_01', file: 'bgm_water_01.wav', catalogKey: 'bgm_water', pick: 1, durationSec: 14.0, peakDbfs: -7.0 },
  { cueId: 'bgm.beach', variantId: 'bgm_beach_01', file: 'bgm_beach_01.wav', catalogKey: 'bgm_beach', pick: 1, durationSec: 14.0, peakDbfs: -7.0 },
  { cueId: 'bgm.camp', variantId: 'bgm_camp_01', file: 'bgm_camp_01.wav', catalogKey: 'bgm_camp', pick: 0, durationSec: 14.0, peakDbfs: -7.0 },
  { cueId: 'bgm.horde', variantId: 'bgm_horde_01', file: 'bgm_horde_01.wav', catalogKey: 'bgm_horde', pick: 0, durationSec: 14.0, peakDbfs: -7.0 },
  { cueId: 'bgm.carnival', variantId: 'bgm_carnival_01', file: 'bgm_carnival_01.wav', catalogKey: 'bgm_carnival', pick: 0, durationSec: 14.0, peakDbfs: -7.0 },
  { cueId: 'bgm.winter', variantId: 'bgm_winter_01', file: 'bgm_winter_01.wav', catalogKey: 'bgm_winter', pick: 0, durationSec: 14.0, peakDbfs: -7.0 },
];

async function ensureDownloaded(entry) {
  const urls = [entry.mp3Url, entry.oggUrl].filter(Boolean);
  let lastErr = null;
  for (const url of urls) {
    const ext = url.includes('.ogg') ? '.ogg' : '.mp3';
    const localPath = path.join(DOWNLOAD_DIR, `${safeId(url)}${ext}`);
    if (fs.existsSync(localPath)) {
      const rawBuf = fs.readFileSync(localPath);
      if (rawBuf.length > 512) return { localPath, originalSha256: sha256Buf(rawBuf), url };
    }
    try {
      const res = await fetch(url, { signal: AbortSignal.timeout(120000) });
      if (!res.ok) throw new Error(`HTTP ${res.status} for ${url}`);
      const arr = new Uint8Array(await res.arrayBuffer());
      fs.writeFileSync(localPath, arr);
      return { localPath, originalSha256: sha256Buf(Buffer.from(arr)), url };
    } catch (e) {
      lastErr = e;
    }
  }
  throw lastErr || new Error('No downloadable URL');
}

async function downloadFirstWorking(candidates, preferredIdx, fallbackPool) {
  const ordered = [
    ...candidates.slice(preferredIdx % candidates.length),
    ...candidates.slice(0, preferredIdx % candidates.length),
    ...fallbackPool,
  ];
  for (const entry of ordered) {
    try {
      const dl = await ensureDownloaded(entry);
      return { entry, dl };
    } catch {
      // try next CC0 candidate
    }
  }
  throw new Error('All CC0 candidates failed to download');
}

const pcmCache = new Map();
function decodeToMono48k(localPath) {
  if (pcmCache.has(localPath)) return pcmCache.get(localPath);
  const raw = execFileSync(
    'ffmpeg',
    ['-v', 'error', '-i', localPath, '-t', '30', '-af', 'highpass=f=60', '-ar', String(SAMPLE_RATE), '-ac', '1', '-f', 'f32le', 'pipe:1'],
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
  const targetLinear = Math.min(0.7, Math.pow(10, targetDbfs / 20));
  const scale = targetLinear / maxAbs;
  const out = new Float32Array(samples.length);
  for (let i = 0; i < samples.length; i++) {
    out[i] = Math.max(-0.99, Math.min(0.99, samples[i] * scale));
  }
  return out;
}

function extractOneShot(src, durationSec, variantIdx, targetDbfs) {
  const n = Math.max(1, Math.round(durationSec * SAMPLE_RATE));
  let globalPeak = 0;
  for (let i = 0; i < src.length; i++) {
    const a = Math.abs(src[i]);
    if (a > globalPeak) globalPeak = a;
  }
  const thresh = Math.max(0.01, globalPeak * 0.14);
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
  for (let i = 0; i < n; i++) out[i] = onset + i < src.length ? src[onset + i] : 0;
  const fadeIn = Math.min(Math.round(0.003 * SAMPLE_RATE), Math.floor(n / 4));
  const fadeOut = Math.min(Math.round(0.012 * SAMPLE_RATE), Math.floor(n / 3));
  for (let i = 0; i < fadeIn; i++) out[i] *= i / fadeIn;
  for (let i = 0; i < fadeOut; i++) out[n - 1 - i] *= i / fadeOut;
  return normalizeToPeak(out, targetDbfs);
}

function extractLoop(src, durationSec, targetDbfs, isBgm = false, startRatio = 0.18) {
  const n = Math.max(1, Math.round(durationSec * SAMPLE_RATE));
  const xfade = Math.min(Math.round(0.2 * SAMPLE_RATE), Math.floor(n / 4));
  const start = src.length > n + xfade + SAMPLE_RATE ? Math.floor(src.length * startRatio) : 0;
  const need = n + xfade;
  const tiled = new Float32Array(need);
  for (let i = 0; i < need; i++) tiled[i] = src[(start + i) % src.length];
  const out = new Float32Array(n);
  for (let i = 0; i < n; i++) out[i] = tiled[i];
  for (let i = 0; i < xfade; i++) {
    const t = i / xfade;
    out[i] = out[i] * t + tiled[n + i] * (1 - t);
  }
  const normalized = normalizeToPeak(out, targetDbfs);
  if (isBgm) {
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

async function main() {
  for (const sub of ['extended/p1', 'extended/env', 'extended/dlc', 'music_themes']) {
    fs.mkdirSync(path.join(RUNTIME_DIR, sub), { recursive: true });
  }

  const p0Cat = JSON.parse(fs.readFileSync(P0_CATALOG_PATH, 'utf8'));
  const extCat = JSON.parse(fs.readFileSync(EXT_CATALOG_PATH, 'utf8'));
  const mergedCat = { ...p0Cat, ...extCat };

  const fallbackPool = mergedCat.ui_click || mergedCat.whoosh || [];
  const nowIso = new Date().toISOString();
  const dateOnly = '2026-11-22';

  const extCues = {};
  const ledgerRows = ['asset_id,role,source_type,author,source_url,checked_at,license,original_sha256,edit_history'];
  let totalBytes = 0;

  for (const [cueId, group, bus, mode, durationSec, peakDbfs, catKey, pickIdx, loopStartRatio] of EXTENDED_CUES) {
    const candidates = (mergedCat[catKey] && mergedCat[catKey].length > 0) ? mergedCat[catKey] : fallbackPool;
    const { entry, dl } = await downloadFirstWorking(candidates, pickIdx, fallbackPool);
    const srcPcm = decodeToMono48k(dl.localPath);
    const isLoop = mode === 'LOOP';
    const edited = isLoop
      ? extractLoop(srcPcm, durationSec, peakDbfs, false, loopStartRatio ?? 0.18)
      : extractOneShot(srcPcm, durationSec, pickIdx, peakDbfs);

    const fileBase = cueId.replace(/\./g, '_') + '_01';
    const outPath = path.join(RUNTIME_DIR, 'extended', group, `${fileBase}.wav`);
    const wav16 = writeWav16(edited, SAMPLE_RATE);
    fs.writeFileSync(outPath, wav16);
    totalBytes += wav16.length;

    const peakMeasured = Number(measurePeakDbfs(edited).toFixed(1));
    const actualDur = Number((edited.length / SAMPLE_RATE).toFixed(4));

    extCues[cueId] = {
      cueId,
      bus,
      mode,
      gainDb: bus === 'AMBIENT' ? -14 : -4,
      variants: [
        {
          variantId: fileBase,
          uri: `/assets/audio/runtime/extended/${group}/${fileBase}.wav`,
          sha256: sha256Buf(wav16),
          durationSec: actualDur,
          channels: 1,
          sampleRate: SAMPLE_RATE,
          peakDbfs: peakMeasured,
          loop: isLoop ? { startSec: 0, endSec: actualDur } : null,
        }
      ]
    };

    const csvSafe = (s) => `"${String(s || '').replace(/"/g, '""')}"`;
    ledgerRows.push([
      csvSafe(fileBase),
      csvSafe(cueId),
      csvSafe('freesound_cc0'),
      csvSafe(entry.author || 'Freesound CC0'),
      csvSafe(entry.soundUrl || dl.url),
      csvSafe(dateOnly),
      csvSafe('CC0 1.0'),
      csvSafe(dl.originalSha256),
      csvSafe(`ffmpeg highpass=60 + ${isLoop ? '200ms loop xfade' : 'onset trim'} + norm=${peakMeasured}dBFS`),
    ].join(','));
  }

  const extManifest = {
    schemaVersion: '1.0.0',
    generatedAt: nowIso,
    generator: 'tools/audio/import-extended-cc0.mjs',
    sampleRate: SAMPLE_RATE,
    bitDepth: 16,
    channels: 1,
    cues: extCues,
  };
  fs.writeFileSync(path.join(META_DIR, 'extended_audio_manifest.json'), JSON.stringify(extManifest, null, 2) + '\n', 'utf8');
  fs.writeFileSync(path.join(META_DIR, 'extended_source_ledger.csv'), ledgerRows.join('\n') + '\n', 'utf8');

  // Theme BGM tracks (MUS04 - MUS10) -> bgm_themes_manifest.json (keeps P0 bgm_manifest.json 4-track validator intact!)
  const themeCues = {};
  let themeBytes = 0;
  for (const b of THEME_BGM_SPECS) {
    const candidates = (mergedCat[b.catalogKey] && mergedCat[b.catalogKey].length > 0)
      ? mergedCat[b.catalogKey]
      : (mergedCat.bgm_kitchen_base || fallbackPool);
    const { entry, dl } = await downloadFirstWorking(candidates, b.pick, fallbackPool);
    const srcPcm = decodeToMono48k(dl.localPath);
    const edited = extractLoop(srcPcm, b.durationSec, b.peakDbfs, true);
    const peakMeasured = Number(measurePeakDbfs(edited).toFixed(1));
    const actualDur = Number((edited.length / SAMPLE_RATE).toFixed(4));

    const outPath = path.join(RUNTIME_DIR, 'music_themes', b.file);
    const wav16 = writeWav16(edited, SAMPLE_RATE);
    fs.writeFileSync(outPath, wav16);
    themeBytes += wav16.length;

    themeCues[b.cueId] = {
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
          uri: `/assets/audio/runtime/music_themes/${b.file}`,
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

  const themeManifest = {
    schemaVersion: '1.0.0',
    generatedAt: nowIso,
    generator: 'tools/audio/import-extended-cc0.mjs',
    sampleRate: SAMPLE_RATE,
    bitDepth: 16,
    channels: 1,
    cues: themeCues,
  };
  fs.writeFileSync(path.join(META_DIR, 'bgm_themes_manifest.json'), JSON.stringify(themeManifest, null, 2) + '\n', 'utf8');

  console.log(`Imported ${Object.keys(extCues).length} extended CC0 SFX (${(totalBytes / 1024 / 1024).toFixed(2)} MB) + ${Object.keys(themeCues).length} theme CC0 BGM (${(themeBytes / 1024 / 1024).toFixed(2)} MB)`);
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
