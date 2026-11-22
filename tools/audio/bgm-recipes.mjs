// tools/audio/bgm-recipes.mjs
// Loopable P0 BGM synthesis: 4 tracks (menu, worldmap, kitchen_base, hurry).
// Deterministic, pure-code, 48 kHz 16-bit PCM mono.
// Imports helpers read-only from dsp.mjs (createPRNG, generateNoise, makeEnvelope,
// scaleToPeak, bakeLoop, encode16, writeWav). No Math.random / Date.now anywhere.
//
// Music structure (doc ch.11): stable rhythm + bass, short lead phrases traded
// between two instrument groups, loop-friendly ending. Each track is one seamless
// loop; a 200 ms crossfade is baked at the tail (dsp.bakeLoop) so the end loops
// into the start with no click.

import * as dsp from './dsp.mjs';

const SR = 48000;
const HARM = [1, 0.45, 0.25, 0.14, 0.08]; // harmonic gains for tone()

// ---------- shared helpers ----------

export function rngFor(seed) { return dsp.createPRNG(seed); }

// amplitude envelope: attack -> decay (no sustain)
function envBuf(n, at, dt, sr, peak = 1) {
  const e = new Float32Array(n);
  for (let i = 0; i < n; i++) {
    let v;
    if (i < at) v = (i + 1) / at * peak;
    else if (i < at + dt) v = peak * Math.exp(-2.5 * (i - at) / dt);
    else v = 0;
    e[i] = v;
  }
  return e;
}

// sinusoidal tone with harmonics + amplitude envelope
function tone(freq, dur, sr, seed, amp, atk = 0.005, dec = 0.2, harm = 1, type = 'sine') {
  const n = Math.max(1, Math.round(dur * sr));
  const buf = new Float32Array(n);
  const r = rngFor(seed);
  const e = envBuf(n, Math.round(atk * sr), Math.round(dec * sr), sr);
  for (let i = 0; i < n; i++) {
    const t = i / sr;
    let s = 0;
    for (let h = 0; h < harm; h++) {
      const ph = 2 * Math.PI * freq * (h + 1) * t + r() * 0.15;
      const v = type === 'square' ? Math.sign(Math.sin(ph)) : type === 'saw' ? (2 / Math.PI) * Math.asin(Math.sin(ph)) : Math.sin(ph);
      s += HARM[h] * v;
    }
    buf[i] = s * e[i] * amp;
  }
  return buf;
}

// short plucked/taut note (marimba / pizzicato-like)
export function plucked(freq, dur, sr, seed, amp, atk = 0.003, dec = 0.28, harm = 5) {
  return tone(freq, dur, sr, seed + 1, amp, atk, dec, harm, 'sine');
}

// high-passed noise burst (cymbal / woodblock / hat)
function noiseBurst(dur, sr, seed, amp, atk = 0.004, dec = 0.15, cutoff = 7000) {
  const n = Math.max(1, Math.round(dur * sr));
  const buf = new Float32Array(n);
  const r = rngFor(seed);
  const e = envBuf(n, Math.round(atk * sr), Math.round(dec * sr), sr);
  const nn = dsp.generateNoise(r, n);
  const hp = dsp.makeHighpass(sr, cutoff);
  let prevIn = 0, prevOut = 0;
  for (let i = 0; i < n; i++) {
    const out = nn[i] - prevIn + Math.exp(-2 * Math.PI * cutoff / sr) * prevOut;
    prevIn = nn[i];
    prevOut = out;
    buf[i] = out * e[i] * amp;
  }
  return buf;
}

// ---------- rhythmic stems ----------

function kick(dur, sr, seed, amp = 0.5) {
  const n = Math.max(1, Math.round(dur * sr));
  const buf = new Float32Array(n);
  const r = rngFor(seed);
  const at = Math.round(0.004 * sr);
  const dec = Math.round(0.30 * sr);
  const nn = dsp.generateNoise(r, n);
  const lp = dsp.makeLowpass(1 - Math.exp(-2 * Math.PI * 300 / sr));
  for (let i = 0; i < n; i++) {
    const t = i / sr;
    let env = 0;
    if (i < at) env = (i + 1) / at;
    else if (i < dec) env = Math.exp(-2.0 * (i - at) / (dec - at));
    const f = 160 + 120 * (1 - t / dur);
    buf[i] = (0.5 * Math.sin(2 * Math.PI * f * t) + 0.3 * lp(nn[i])) * env * amp;
  }
  return buf;
}

function highpassNoise(noise, sr, cutoff) {
  const n = noise.length;
  const out = new Float32Array(n);
  let prevIn = 0, prevOut = 0;
  const beta = Math.exp(-2 * Math.PI * cutoff / sr);
  for (let i = 0; i < n; i++) {
    const y = noise[i] - prevIn + beta * prevOut;
    prevIn = noise[i];
    prevOut = y;
    out[i] = y;
  }
  return out;
}

function hihat(dur, sr, seed, amp = 0.16) {
  const n = Math.max(1, Math.round(dur * sr));
  const buf = new Float32Array(n);
  const r = rngFor(seed);
  const e = envBuf(n, 0, Math.round(0.12 * sr), sr);
  const nn = dsp.generateNoise(r, n);
  const hpBuf = highpassNoise(nn, sr, 7000);
  for (let i = 0; i < n; i++) buf[i] = hpBuf[i] * e[i] * amp;
  return buf;
}

function snare(dur, sr, seed, amp = 0.35) {
  const n = Math.max(1, Math.round(dur * sr));
  const buf = new Float32Array(n);
  const r = rngFor(seed);
  const at = Math.round(0.004 * sr);
  const dec = Math.round(0.18 * sr);
  const e = envBuf(n, at, dec, sr);
  const nn = dsp.generateNoise(r, n);
  const hpBuf = highpassNoise(nn, sr, 1800);
  for (let i = 0; i < n; i++) buf[i] = hpBuf[i] * e[i] * amp;
  return buf;
}

// ---------- placement ----------

function place(buf, src, start) {
  const len = Math.min(src.length, buf.length - start);
  for (let i = 0; i < len; i++) buf[start + i] += src[i];
}

// ---------- musical stems ----------

// one bar of rhythm: kick on selected beats, snare on selected beats, hat on steps
// `r` is a per-bar seeded PRNG (returns deterministic seed bytes via r()).
export function rhythmBar(barSamples, sr, { kickBeats, snareBeats, hatSteps, kickAmp, snareAmp, hatAmp }, r) {
  const buf = new Float32Array(barSamples);
  const beatSamples = barSamples / 4;
  const s1 = Math.floor(r() * 1000) | 0;
  for (const b of kickBeats) {
    const start = Math.round(b * beatSamples);
    const kb = kick(beatSamples / sr, sr, s1 + b * 7919 + Math.floor(r() * 97), kickAmp);
    place(buf, kb, start);
  }
  const s2 = Math.floor(r() * 2000000);
  for (const s of hatSteps) {
    const start = Math.round(s * barSamples);
    const hb = hihat(beatSamples / sr, sr, s2 + Math.floor(s * 8) * 13 + Math.floor(r() * 97), hatAmp);
    place(buf, hb, start);
  }
  const s3 = Math.floor(r() * 3000000);
  for (const b of snareBeats) {
    const start = Math.round(b * beatSamples);
    const sb = snare(beatSamples / sr, sr, s3 + b * 7919 + Math.floor(r() * 89), snareAmp);
    place(buf, sb, start);
  }
  return buf;
}

// bass: two notes per bar (beats 0 and 2), sustained
export function bassBar(barSamples, sr, bf0, bf2, seed, amp = 0.42) {
  const buf = new Float32Array(barSamples);
  const b0 = tone(bf0, barSamples / sr, sr, seed + 401, amp, 0.012, 0.6, 2, 'sine');
  const b2 = tone(bf2, barSamples / sr, sr, seed + 402, amp, 0.012, 0.6, 2, 'sine');
  place(buf, b0, 0);
  place(buf, b2, barSamples / 2);
  return buf;
}

// harmony: sustained chord pad (pizzicato), one chord per bar
export function harmonyBar(barSamples, sr, chord, seed, amp = 0.26) {
  const buf = new Float32Array(barSamples);
  const c = chord.map((f) => tone(f, barSamples / sr, sr, seed + 501 + f * 3, amp, 0.02, 0.45, 3, 'sine'));
  for (const b of c) place(buf, b, 0);
  return buf;
}

// lead: short staccato phrases alternated between two voices
export function leadBar(barSamples, sr, noteEvents, seed, amp, voice, dec = 0.12) {
  const buf = new Float32Array(barSamples);
  const r = rngFor(seed + voice * 101);
  for (const ev of noteEvents) {
    const start = Math.round(ev.s * barSamples);
    const durSamples = Math.max(1, Math.round(ev.d * sr));
    const nb = plucked(ev.f, durSamples / sr, sr, r() * 314159 + ev.f * 17 + voice * 7919, amp, 0.004, dec);
    place(buf, nb, start);
  }
  return buf;
}

// ---------- track data ----------

// note: { freq, start: 0..1 of bar, dur }
const MENU_LEAD = {
  v0: [
    { f: 392, s: 0.0, d: 0.12 }, { f: 330, s: 0.25, d: 0.12 },
    { f: 392, s: 0.5, d: 0.12 }, { f: 330, s: 0.75, d: 0.12 }
  ],
  v1: [
    { f: 440, s: 0.0, d: 0.12 }, { f: 523.25, s: 0.25, d: 0.12 },
    { f: 392, s: 0.5, d: 0.12 }, { f: 523.25, s: 0.75, d: 0.12 }
  ]
};

const WORLDMAP_LEAD = {
  v0: [
    { f: 440, s: 0.0, d: 0.12 }, { f: 440, s: 0.25, d: 0.1 },
    { f: 554.37, s: 0.5, d: 0.12 }, { f: 554.37, s: 0.75, d: 0.1 }
  ],
  v1: [
    { f: 392, s: 0.0, d: 0.12 }, { f: 440, s: 0.25, d: 0.1 },
    { f: 330, s: 0.5, d: 0.12 }, { f: 392, s: 0.75, d: 0.1 }
  ]
};

const KITCHEN_LEAD = {
  v0: [
    { f: 330, s: 0.0, d: 0.1 }, { f: 392, s: 0.25, d: 0.1 },
    { f: 392, s: 0.5, d: 0.1 }, { f: 330, s: 0.75, d: 0.1 }
  ],
  v1: [
    { f: 261.63, s: 0.0, d: 0.1 }, { f: 330, s: 0.25, d: 0.1 },
    { f: 261.63, s: 0.5, d: 0.1 }, { f: 330, s: 0.75, d: 0.1 }
  ]
};

const HURRY_LEAD = {
  v0: [
    { f: 330, s: 0.0, d: 0.08 }, { f: 392, s: 0.25, d: 0.08 },
    { f: 440, s: 0.5, d: 0.08 }, { f: 392, s: 0.75, d: 0.08 }
  ],
  v1: [
    { f: 261.63, s: 0.0, d: 0.08 }, { f: 330, s: 0.25, d: 0.08 },
    { f: 261.63, s: 0.5, d: 0.08 }, { f: 330, s: 0.75, d: 0.08 }
  ]
};

// ---------- recipes ----------

export function bgm_menu(sr, dur, seed) {
  const bpm = 100, numBars = 6;
  const beatSamples = Math.round((60 / bpm) * sr);
  const barSamples = beatSamples * 4;
  const loopSamples = barSamples * numBars;
  const barSamplesFinal = Math.min(barSamples, loopSamples);
  const buf = new Float32Array(loopSamples);
  for (let bar = 0; bar < numBars; bar++) {
    const start = bar * barSamplesFinal;
    const r = rngFor(seed + bar * 13);
    const rhythm = rhythmBar(barSamplesFinal, sr, {
      kickBeats: [0, 2], snareBeats: [1, 3], hatSteps: [0, 1, 2, 3, 4, 5, 6, 7],
      kickAmp: 0.42, snareAmp: 0.28, hatAmp: 0.1, seed: seed + 701
    }, r);
    const seedBass = Math.floor(r() * 1000000) + 9000;
    const seedHarm = Math.floor(r() * 1000000) + 600000;
    const seedLead = Math.floor(r() * 1000000) + 1200000;
    const bass = bassBar(barSamplesFinal, sr, bar % 2 === 0 ? 220 : 164.81, bar % 2 === 0 ? 110 : 82.4, seedBass, 0.4);
    const harm = harmonyBar(barSamplesFinal, sr, [110, 130.81, 164.81], seedHarm, 0.24);
    const voice = bar % 2;
    const lead = leadBar(barSamplesFinal, sr, voice === 0 ? MENU_LEAD.v0 : MENU_LEAD.v1, seedLead, 0.16, voice);
    for (let i = 0; i < barSamplesFinal; i++) buf[start + i] = rhythm[i] + bass[i] + harm[i] + lead[i];
  }
  const samples = new Float32Array(loopSamples);
  for (let i = 0; i < loopSamples; i++) samples[i] = buf[i];
  dsp.scaleToPeak(samples, targetAmplitude(-7));
  dsp.bakeLoop(samples, sr);
  return samples;
}

// ---------- (same pattern for worldmap / kitchen_base / hurry) ----------
export function bgm_worldmap(sr, dur, seed) {
  const bpm = 108, numBars = 6;
  const beatSamples = Math.round((60 / bpm) * sr);
  const barSamples = beatSamples * 4;
  const loopSamples = barSamples * numBars;
  const buf = new Float32Array(loopSamples);
  for (let bar = 0; bar < numBars; bar++) {
    const start = bar * barSamples;
    const r = rngFor(seed + bar * 17);
    const rhythm = rhythmBar(barSamples, sr, {
      kickBeats: [0, 2], snareBeats: [1, 3], hatSteps: [0, 1, 2, 3, 4, 5, 6, 7],
      kickAmp: 0.4, snareAmp: 0.3, hatAmp: 0.12, seed: seed + 801
    }, r);
    const seedBass = Math.floor(r() * 1000000) + 9000;
    const seedHarm = Math.floor(r() * 1000000) + 600000;
    const seedLead = Math.floor(r() * 1000000) + 1200000;
    const bass = bassBar(barSamples, sr, bar % 2 === 0 ? 98 : 73.42, bar % 2 === 0 ? 98 : 73.42, seedBass, 0.4);
    const harm = harmonyBar(barSamples, sr, [130.81, 196, 261.63], seedHarm, 0.25);
    const voice = bar % 2;
    const lead = leadBar(barSamples, sr, voice === 0 ? WORLDMAP_LEAD.v0 : WORLDMAP_LEAD.v1, seedLead, 0.16, voice);
    for (let i = 0; i < barSamples; i++) buf[start + i] = rhythm[i] + bass[i] + harm[i] + lead[i];
  }
  const samples = new Float32Array(loopSamples);
  for (let i = 0; i < loopSamples; i++) samples[i] = buf[i];
  dsp.scaleToPeak(samples, targetAmplitude(-7));
  dsp.bakeLoop(samples, sr);
  return samples;
}

export function bgm_kitchen_base(sr, dur, seed) {
  const bpm = 124, numBars = 7;
  const beatSamples = Math.round((60 / bpm) * sr);
  const barSamples = beatSamples * 4;
  const loopSamples = barSamples * numBars;
  const buf = new Float32Array(loopSamples);
  for (let bar = 0; bar < numBars; bar++) {
    const start = bar * barSamples;
    const r = rngFor(seed + bar * 19);
    const rhythm = rhythmBar(barSamples, sr, {
      kickBeats: [0, 2], snareBeats: [1, 3], hatSteps: [0, 1, 2, 3, 4, 5, 6, 7],
      kickAmp: 0.55, snareAmp: 0.35, hatAmp: 0.14, seed: seed + 901
    }, r);
    const seedBass = Math.floor(r() * 1000000) + 9000;
    const seedHarm = Math.floor(r() * 1000000) + 600000;
    const seedLead = Math.floor(r() * 1000000) + 1200000;
    const bass = bassBar(barSamples, sr, bar % 2 === 0 ? 220 : 174.61, bar % 2 === 0 ? 110 : 87.31, seedBass, 0.42);
    const harm = harmonyBar(barSamples, sr, [174.61, 220, 261.63], seedHarm, 0.27);
    const voice = bar % 2;
    const lead = leadBar(barSamples, sr, voice === 0 ? KITCHEN_LEAD.v0 : KITCHEN_LEAD.v1, seedLead, 0.16, voice);
    for (let i = 0; i < barSamples; i++) buf[start + i] = rhythm[i] + bass[i] + harm[i] + lead[i];
  }
  const samples = new Float32Array(loopSamples);
  for (let i = 0; i < loopSamples; i++) samples[i] = buf[i];
  dsp.scaleToPeak(samples, targetAmplitude(-7));
  dsp.bakeLoop(samples, sr);
  return samples;
}

export function bgm_kitchen_hurry(sr, dur, seed) {
  const bpm = 150, numBars = 7;
  const beatSamples = Math.round((60 / bpm) * sr);
  const barSamples = beatSamples * 4;
  const loopSamples = barSamples * numBars;
  const buf = new Float32Array(loopSamples);
  for (let bar = 0; bar < numBars; bar++) {
    const start = bar * barSamples;
    const r = rngFor(seed + bar * 23);
    const rhythm = rhythmBar(barSamples, sr, {
      kickBeats: [0, 1, 2, 3], snareBeats: [1, 3], hatSteps: [0, 1, 2, 3, 4, 5, 6, 7],
      kickAmp: 0.6, snareAmp: 0.32, hatAmp: 0.16, seed: seed + 1001
    }, r);
    const seedBass = Math.floor(r() * 1000000) + 9000;
    const seedHarm = Math.floor(r() * 1000000) + 600000;
    const seedLead = Math.floor(r() * 1000000) + 1200000;
    const bass = bassBar(barSamples, sr, bar % 2 === 0 ? 220 : 261.63, bar % 2 === 0 ? 110 : 130.81, seedBass, 0.42);
    const harm = harmonyBar(barSamples, sr, [174.61, 220, 293.66], seedHarm, 0.28);
    const voice = bar % 2;
    const lead = leadBar(barSamples, sr, voice === 0 ? HURRY_LEAD.v0 : HURRY_LEAD.v1, seedLead, 0.16, voice);
    for (let i = 0; i < barSamples; i++) buf[start + i] = rhythm[i] + bass[i] + harm[i] + lead[i];
  }
  const samples = new Float32Array(loopSamples);
  for (let i = 0; i < loopSamples; i++) samples[i] = buf[i];
  dsp.scaleToPeak(samples, targetAmplitude(-7));
  dsp.bakeLoop(samples, sr);
  return samples;
}

// ---------- shared amplitude helpers (defined after recipes to break the cycle) ----------
export function targetAmplitude(peakDb) { return Math.pow(10, peakDb / 20); }
