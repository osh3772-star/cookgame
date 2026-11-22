// tools/audio/build-bgm.mjs
// P0 BGM synthesis pipeline: generates 4 loopable BGM WAVs and the bgm manifest.
// Deterministic, pure-code, 48 kHz 16-bit PCM mono. No Math.random / Date.now in
// sample generation (the manifests date is the only Date usage).
//
// Outputs:
//   public/assets/audio/runtime/music/{bgm_menu_01,bgm_worldmap_01,bgm_kitchen_base_01,bgm_kitchen_hurry_01}.wav
//   public/assets/audio/metadata/bgm_manifest.json

import { writeFileSync, mkdirSync, existsSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import * as dsp from './dsp.mjs';
import * as recipes from './bgm-recipes.mjs';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const root = path.resolve(__dirname, '..', '..');
const publicDir = path.join(root, 'public', 'assets', 'audio');
const musicDir = path.join(publicDir, 'runtime', 'music');
const metadataDir = path.join(publicDir, 'metadata');
const reportsDir = path.join(publicDir, 'reports');

const SR = 48000;

ensureDir(musicDir);
ensureDir(metadataDir);
ensureDir(reportsDir);

// Tracks: cueId -> file and recipe. Noise is seeded deterministically via seed.
const TRACKS = [
  { cueId: 'bgm.menu', file: 'bgm_menu_01', recipe: 'bgm_menu', gainDb: -8, seed: 7001 },
  { cueId: 'bgm.worldmap', file: 'bgm_worldmap_01', recipe: 'bgm_worldmap', gainDb: -8, seed: 7002 },
  { cueId: 'bgm.kitchen_base', file: 'bgm_kitchen_base_01', recipe: 'bgm_kitchen_base', gainDb: -8, seed: 7003 },
  { cueId: 'bgm.kitchen_hurry', file: 'bgm_kitchen_hurry_01', recipe: 'bgm_kitchen_hurry', gainDb: -8, seed: 7004 },
];

function ensureDir(dir) {
  if (!existsSync(dir)) mkdirSync(dir, { recursive: true });
}

function targetAmplitude(peakDb) { return Math.pow(10, peakDb / 20); }

const generated = [];
let totalBytes = 0;

for (const track of TRACKS) {
  const samples = recipes[track.recipe](SR, 10, track.seed);
  const loopSamples = samples.length;
  const durationSec = loopSamples / SR;

  // 16-bit runtime WAV (mono)
  const wav = dsp.writeWav(samples, { sampleRate: SR, bitDepth: 16, channels: 1 });
  const fileSize = wav.length;
  const wavPath = path.join(musicDir, `${track.file}.wav`);
  writeFileSync(wavPath, wav);

  // sha256 of the runtime WAV bytes (what the player plays)
  const sha = dsp.sha256(wav);
  const peak = dsp.peak(samples);
  const peakDbfs = dsp.peakDbFromAmplitude(peak);

  totalBytes += fileSize;
  generated.push({
    track,
    wavPath,
    sha,
    fileSize,
    durationSec,
    peakDbfs
  });

  console.log(`[build-bgm] ${track.cueId} ${track.file}.wav  samples=${loopSamples} dur=${durationSec.toFixed(3)}s peak=${peakDbfs.toFixed(2)}dBFS sha=${sha.slice(0, 12)}`);
}

// ---------- bgm_manifest.json (same shape as audio_manifest.json) ----------
const manifest = {
  schemaVersion: '1.0.0',
  generatedAt: new Date().toISOString(),
  generator: 'tools/audio/build-bgm.mjs',
  sampleRate: SR,
  bitDepth: 16,
  channels: 1,
  cues: {}
};

for (const g of generated) {
  manifest.cues[g.track.cueId] = {
    cueId: g.track.cueId,
    bus: 'MUSIC',
    mode: 'LOOP',
    gainDb: g.track.gainDb,
    variants: [
      {
        variantId: g.track.file,
        uri: `/assets/audio/runtime/music/${g.track.file}.wav`,
        sha256: g.sha,
        durationSec: g.durationSec.toFixed(3),
        channels: 1,
        sampleRate: SR,
        peakDbfs: parseFloat(g.peakDbfs.toFixed(1)),
        loop: { startSec: 0, endSec: g.durationSec }
      }
    ]
  };
}

const manifestPath = path.join(metadataDir, 'bgm_manifest.json');
writeFileSync(manifestPath, JSON.stringify(manifest, null, 2) + '\n');

ensureDir(reportsDir);
const totalSize = Object.values(generated).reduce((a, g) => a + g.fileSize, 0);
console.log(`[build-bgm] total bytes: ${totalSize} (${(totalSize / 1024 / 1024).toFixed(2)} MB)`);
console.log(`[build-bgm] generated ${generated.length} tracks, manifest: ${manifestPath}`);
