// tools/audio/recipes.mjs
// recipe 이름 -> (sampleRate, durationSec, seed) -> Float32Array mono 샘플
// 공통 원칙: 어택 1~15ms, 끝 2~10ms 페이드, 단발 dry, 모달/필터드 노이즈 기반.
import * as dsp from './dsp.mjs';

const SR = 48000;

// ---------- 공용 헬퍼 ----------
function rngFor(seed) {
  return dsp.createPRNG(seed);
}

function noiseBuf(rng, len) {
  return dsp.generateNoise(rng, len);
}

// 1단 필터를 버퍼 단위로 적용
function lowpassBuf(b, sr, cutoff) {
  const alpha = 1 - Math.exp(-2 * Math.PI * cutoff / sr);
  const o = new Float32Array(b.length);
  let prev = 0;
  for (let i = 0; i < b.length; i++) {
    prev = prev + alpha * (b[i] - prev);
    o[i] = prev;
  }
  return o;
}

function highpassBuf(b, sr, cutoff) {
  const beta = Math.exp(-2 * Math.PI * cutoff / sr);
  const o = new Float32Array(b.length);
  let prevIn = 0;
  let prevOut = 0;
  for (let i = 0; i < b.length; i++) {
    const out = b[i] - prevIn + beta * prevOut;
    prevIn = b[i];
    prevOut = out;
    o[i] = out;
  }
  return o;
}

function bandpassBuf(b, sr, lo, hi) {
  const hp = highpassBuf(b, sr, lo);
  const lp = lowpassBuf(hp, sr, hi);
  return lp;
}

// 시간 가변 저역 통과 (cutoff: 0->t 함수에 따라 스위프)
function sweepLowpass(noise, sr, cutoffAt, totalLen) {
  const o = new Float32Array(totalLen);
  let prev = 0;
  for (let i = 0; i < totalLen; i++) {
    const t = i / totalLen;
    const cutoff = cutoffAt[t === 0 ? 0 : 0];
    const a = 1 - Math.exp(-2 * Math.PI * cutoff / sr);
    prev = prev + a * (noise[i] - prev);
    o[i] = prev;
  }
  return o;
}

function place(src, out, start = 0) {
  const len = Math.min(src.length, out.length - start);
  for (let i = 0; i < len; i++) out[start + i] += src[i];
}

function tone(freq, dur, type, sr, seed, amp, attack, decay) {
  const n = Math.max(1, Math.ceil(dur * sr));
  const buf = new Float32Array(n);
  const r = rngFor(seed);
  const pInc = freq / sr;
  let phase = r() * 2 * Math.PI;
  const at = Math.max(0, Math.floor(attack * sr));
  const dt = Math.max(0, Math.floor(decay * sr));
  for (let i = 0; i < n; i++) {
    const t = i / sr;
    let env = 1;
    if (at > 0 && i < at) env = (i + 1) / at;
    else if (dt > 0 && i >= at && i < at + dt) env = Math.exp(-2.5 * (i - at) / dt);
    let val = 0;
    switch (type) {
      case 'sine':
        val = Math.sin(phase);
        break;
      case 'triangle':
        val = (2 / Math.PI) * Math.asin(Math.sin(phase));
        break;
      case 'square':
        val = Math.sin(phase) >= 0 ? 1 : -1;
        break;
      case 'sawtooth':
        val = 2 * (phase / (2 * Math.PI)) - 1;
        break;
      default:
        val = Math.sin(phase);
    }
    buf[i] = val * env * amp;
    phase = (phase + pInc) % (2 * Math.PI);
  }
  return buf;
}

// 두 음: 전반 freq1, 후반 freq2, 중간 교차페이드 (오름/내림)
function twoNotes({ f1, f2, type, dir, sr, seed, amp, attack, decay, len }) {
  const n = Math.max(1, Math.ceil(len * sr));
  const buf = new Float32Array(n);
  const r = rngFor(seed);
  const pInc1 = f1 / sr;
  const pInc2 = f2 / sr;
  let p1 = r() * 2 * Math.PI;
  let p2 = r() * 2 * Math.PI;
  const at = Math.max(0, Math.floor(attack * sr));
  const dt = Math.max(0, Math.floor(decay * sr));
  const mid = n >> 1;
  for (let i = 0; i < n; i++) {
    const t = i / n;
    let env = 1;
    if (at > 0 && i < at) env = (i + 1) / at;
    else if (dt > 0 && i >= at && i < at + dt) env = Math.exp(-2.5 * (i - at) / dt);
    const mix = t;
    let v = 0;
    switch (type) {
      case 'sine': {
        const f = Math.sin(p1) * (1 - mix) + Math.sin(p2) * mix;
        v = f;
        break;
      }
      case 'triangle': {
        const f =
          ((2 / Math.PI) * Math.asin(Math.sin(p1))) * (1 - mix) +
          ((2 / Math.PI) * Math.asin(Math.sin(p2))) * mix;
        v = f;
        break;
      }
      case 'square': {
        const f = (Math.sin(p1) >= 0 ? 1 : -1) * (1 - mix) + (Math.sin(p2) >= 0 ? 1 : -1) * mix;
        v = f;
        break;
      }
      default: {
        const f = Math.sin(p1) * (1 - mix) + Math.sin(p2) * mix;
        v = f;
      }
    }
    buf[i] = v * env * amp;
    p1 = (p1 + pInc1) % (2 * Math.PI);
    p2 = (p2 + pInc2) % (2 * Math.PI);
  }
  return buf;
}

function modal(freqs, decays, gains, sr, dur, seed, amp) {
  return dsp.makeModal(freqs, decays, gains, sr, dur, seed, amp);
}

// ---------- 개별 레시피 ----------
export function ui_hover(sr, dur, seed) {
  const n = Math.max(1, Math.ceil(dur * sr));
  const buf = new Float32Array(n);
  const r = rngFor(seed);
  const t = tone(880, 0.03, 'triangle', sr, seed, 0.06, 0.01, 0.02);
  place(t, buf, 0);
  const tick = highpassBuf(lowpassBuf(noiseBuf(r, Math.ceil(0.008 * sr)), sr, 3500), sr, 4500);
  place(dsp.scaleToPeak ? dsp.scaleToPeak(tick, 0.4) : scale(tick, 0.4), buf, 0);
  return buf;
}

export function ui_click(sr, dur, seed) {
  const n = Math.max(1, Math.ceil(dur * sr));
  const buf = new Float32Array(n);
  const r = rngFor(seed);
  const t = tone(220, 0.05, 'sine', sr, seed, 0.12, 0.01, 0.03);
  place(t, buf, 0);
  const tick = bandpassBuf(noiseBuf(r, Math.ceil(0.012 * sr)), sr, 1700, 2100);
  place(dsp.scaleToPeak ? dsp.scaleToPeak(tick, 0.5) : scale(tick, 0.5), buf, 0);
  return buf;
}

export function ui_confirm(sr, dur, seed) {
  const n = Math.max(1, Math.ceil(dur * sr));
  const buf = new Float32Array(n);
  const tone = twoNotes({ f1: 1046, f2: 1318, type: 'sine', dir: 'up', sr, seed, amp: 0.12, attack: 0.01, decay: 0.15, len: 0.18 });
  place(tone, buf, 0);
  return buf;
}

export function ui_back(sr, dur, seed) {
  const n = Math.max(1, Math.ceil(dur * sr));
  const buf = new Float32Array(n);
  const tone = twoNotes({ f1: 1318, f2: 1046, type: 'triangle', dir: 'down', sr, seed, amp: 0.1, attack: 0.008, decay: 0.1, len: 0.13 });
  place(tone, buf, 0);
  return buf;
}

export function ui_invalid(sr, dur, seed) {
  const n = Math.max(1, Math.ceil(dur * sr));
  const buf = new Float32Array(n);
  const r = rngFor(seed);
  const sq = tone(180, 0.12, 'square', sr, seed, 0.1, 0.01, 0.06);
  place(sq, buf, 0);
  const oth = tone(140, 0.12, 'sine', sr, seed + 1, 0.07, 0.01, 0.06);
  place(oth, buf, 0);
  return buf;
}

export function step_tile(sr, dur, seed) {
  const n = Math.max(1, Math.ceil(dur * sr));
  const buf = new Float32Array(n);
  const r = rngFor(seed);
  const thump = tone(100, dur, 'sine', sr, seed, 0.12, 0.015, 0.05);
  place(thump, buf, 0);
  const scrapeLen = Math.min(Math.ceil(0.05 * sr), n);
  const scrape = bandpassBuf(noiseBuf(r, scrapeLen), sr, 1500, 4000);
  place(dsp.scaleToPeak ? dsp.scaleToPeak(scrape, 0.4) : scale(scrape, 0.4), buf, 0);
  return buf;
}

export function dash(sr, dur, seed) {
  const n = Math.max(1, Math.ceil(dur * sr));
  const buf = new Float32Array(n);
  const r = rngFor(seed);
  const len = Math.min(Math.ceil(0.16 * sr), n);
  const noise = noiseBuf(r, len);
  const hp = highpassBuf(noise, sr, 300);
  const swept = new Float32Array(len);
  let prev = 0;
  for (let i = 0; i < len; i++) {
    const t = i / len;
    const cutoff = 400 + t * 1600;
    const alpha = 1 - Math.exp(-2 * Math.PI * cutoff / sr);
    prev = prev + alpha * (hp[i] - prev);
    swept[i] = prev;
  }
  const env = dsp.makeEnvelope(len, 0.01, 0.05, sr, 1, 0.8);
  dsp.applyEnvelope(swept, env);
  place(swept, buf, 0);
  return buf;
}

export function take_source(sr, dur, seed) {
  const n = Math.max(1, Math.ceil(dur * sr));
  const buf = new Float32Array(n);
  const r = rngFor(seed);
  const bump = tone(200, 0.04, 'sine', sr, seed, 0.1, 0.01, 0.03);
  place(bump, buf, 0);
  const rustle = bandpassBuf(noiseBuf(r, Math.ceil(0.04 * sr)), sr, 3000, 6000);
  place(dsp.scaleToPeak ? dsp.scaleToPeak(rustle, 0.4) : scale(rustle, 0.4), buf, 0);
  return buf;
}

export function pickup(sr, dur, seed) {
  const n = Math.max(1, Math.ceil(dur * sr));
  const buf = new Float32Array(n);
  const r = rngFor(seed);
  const bump = tone(180, 0.05, 'sine', sr, seed, 0.1, 0.01, 0.03);
  place(bump, buf, 0);
  const contact = noiseBuf(r, Math.ceil(0.01 * sr));
  place(dsp.scaleToPeak ? dsp.scaleToPeak(contact, 0.45) : scale(contact, 0.45), buf, 0);
  return buf;
}

export function place_soft(sr, dur, seed) {
  const n = Math.max(1, Math.ceil(dur * sr));
  const buf = new Float32Array(n);
  const r = rngFor(seed);
  const thump = tone(120, 0.06, 'sine', sr, seed, 0.12, 0.01, 0.04);
  place(thump, buf, 0);
  const tap = tone(800, 0.04, 'sine', sr, seed + 3, 0.08, 0.005, 0.03);
  place(tap, buf, 0);
  return buf;
}

export function place_firm(sr, dur, seed) {
  const n = Math.max(1, Math.ceil(dur * sr));
  const buf = new Float32Array(n);
  const r = rngFor(seed);
  const thump = tone(180, 0.06, 'sine', sr, seed, 0.12, 0.01, 0.04);
  place(thump, buf, 0);
  const tick = tone(900, 0.03, 'triangle', sr, seed + 2, 0.06, 0.004, 0.02);
  place(tick, buf, 0);
  return buf;
}

export function throw_whoosh(sr, dur, seed) {
  const n = Math.max(1, Math.ceil(dur * sr));
  const buf = new Float32Array(n);
  const r = rngFor(seed);
  const len = Math.min(Math.ceil(0.13 * sr), n);
  const noise = noiseBuf(r, len);
  const hp = highpassBuf(noise, sr, 400);
  const swept = new Float32Array(len);
  let prev = 0;
  for (let i = 0; i < len; i++) {
    const t = i / len;
    const cutoff = 600 + t * 1200;
    const alpha = 1 - Math.exp(-2 * Math.PI * cutoff / sr);
    prev = prev + alpha * (hp[i] - prev);
    swept[i] = prev;
  }
  place(dsp.scaleToPeak ? dsp.scaleToPeak(swept, 0.08) : scale(swept, 0.08), buf, 0);
  return buf;
}

function catchSound(sr, dur, seed) {
  const n = Math.max(1, Math.ceil(dur * sr));
  const buf = new Float32Array(n);
  const r = rngFor(seed);
  const hand = tone(150, 0.05, 'sine', sr, seed, 0.12, 0.01, 0.03);
  place(hand, buf, 0);
  const friction = bandpassBuf(noiseBuf(r, Math.ceil(0.02 * sr)), sr, 1800, 2400);
  place(dsp.scaleToPeak ? dsp.scaleToPeak(friction, 0.35) : scale(friction, 0.35), buf, 0);
  return buf;
}

export { catchSound as catch };

export function insert_dry(sr, dur, seed) {
  const n = Math.max(1, Math.ceil(dur * sr));
  const buf = new Float32Array(n);
  const r = rngFor(seed);
  const ring = tone(300, 0.2, 'sine', sr, seed, 0.07, 0.01, 0.12);
  place(ring, buf, 0);
  const grains = bandpassBuf(noiseBuf(r, Math.ceil(0.08 * sr)), sr, 2000, 6000);
  for (let g = 0; g < 10; g++) {
    const off = Math.floor((g / 10) * 0.12 * sr);
    place(dsp.scaleToPeak ? dsp.scaleToPeak(grains, 0.02) : scale(grains, 0.02), buf, off);
  }
  return buf;
}

export function insert_wet(sr, dur, seed) {
  const n = Math.max(1, Math.ceil(dur * sr));
  const buf = new Float32Array(n);
  const r = rngFor(seed);
  // 400->120Hz plop
  const plopLen = Math.min(Math.ceil(0.08 * sr), n);
  const plop = new Float32Array(plopLen);
  let phase = 0;
  for (let i = 0; i < plopLen; i++) {
    const t = i / plopLen;
    const f = 400 + t * (120 - 400);
    phase = (phase + f / sr) % (2 * Math.PI);
    plop[i] = Math.sin(phase) * (1 - t);
  }
  place(dsp.scaleToPeak ? dsp.scaleToPeak(plop, 0.12) : scale(plop, 0.12), buf, 0);
  const d1 = bandpassBuf(noiseBuf(r, Math.ceil(0.01 * sr)), sr, 2000, 3500);
  place(dsp.scaleToPeak ? dsp.scaleToPeak(d1, 0.04) : scale(d1, 0.04), buf, 0);
  return buf;
}

export function combine(sr, dur, seed) {
  const n = Math.max(1, Math.ceil(dur * sr));
  const buf = new Float32Array(n);
  const r = rngFor(seed);
  const squish = bandpassBuf(noiseBuf(r, Math.ceil(0.12 * sr)), sr, 800, 1600);
  place(dsp.scaleToPeak ? dsp.scaleToPeak(squish, 0.06) : scale(squish, 0.06), buf, 0);
  const tick = tone(1200, 0.04, 'triangle', sr, seed + 3, 0.07, 0.005, 0.03);
  place(tick, buf, 0);
  return buf;
}

export function transfer(sr, dur, seed) {
  const n = Math.max(1, Math.ceil(dur * sr));
  const buf = new Float32Array(n);
  const r = rngFor(seed);
  const plopLen = Math.min(Math.ceil(0.08 * sr), n);
  const plop = new Float32Array(plopLen);
  let phase = 0;
  for (let i = 0; i < plopLen; i++) {
    const t = i / plopLen;
    const f = 500 + t * (300 - 500);
    phase = (phase + f / sr) % (2 * Math.PI);
    plop[i] = Math.sin(phase) * (1 - t);
  }
  place(dsp.scaleToPeak ? dsp.scaleToPeak(plop, 0.1) : scale(plop, 0.1), buf, 0);
  const contact = bandpassBuf(noiseBuf(r, Math.ceil(0.015 * sr)), sr, 1500, 2000);
  place(dsp.scaleToPeak ? dsp.scaleToPeak(contact, 0.06) : scale(contact, 0.06), buf, 0);
  return buf;
}

export function plate_pickup(sr, dur, seed) {
  const n = Math.max(1, Math.ceil(dur * sr));
  const buf = new Float32Array(n);
  const modal = dsp.makeModal([2200, 3100], [6, 9], [0.5, 0.5], sr, 0.06, seed, 0.3);
  place(modal, buf, 0);
  return buf;
}

export function plate_place(sr, dur, seed) {
  const n = Math.max(1, Math.ceil(dur * sr));
  const buf = new Float32Array(n);
  const modal = dsp.makeModal([1800, 2700, 4100], [5, 7, 9], [0.4, 0.4, 0.2], sr, 0.08, seed, 0.25);
  place(modal, buf, 0);
  const thump = tone(120, 0.05, 'sine', sr, seed + 4, 0.1, 0.01, 0.03);
  place(thump, buf, 0);
  return buf;
}

export function plate_stack(sr, dur, seed) {
  const n = Math.max(1, Math.ceil(dur * sr));
  const buf = new Float32Array(n);
  const r = rngFor(seed);
  const t1 = tone(1600, 0.02, 'triangle', sr, seed, 0.06, 0.004, 0.02);
  const t2 = tone(1600, 0.02, 'triangle', sr, seed + 7, 0.06, 0.004, 0.02);
  place(t1, buf, 0);
  place(t2, buf, 0.04 * sr);
  return buf;
}

export function container_pickup(sr, dur, seed) {
  const n = Math.max(1, Math.ceil(dur * sr));
  const buf = new Float32Array(n);
  const r = rngFor(seed);
  const tick = tone(1200, 0.05, 'triangle', sr, seed, 0.1, 0.008, 0.03);
  place(tick, buf, 0);
  const contact = noiseBuf(r, Math.ceil(0.012 * sr));
  place(dsp.scaleToPeak ? dsp.scaleToPeak(contact, 0.3) : scale(contact, 0.3), buf, 0);
  return buf;
}

export function container_place(sr, dur, seed) {
  const n = Math.max(1, Math.ceil(dur * sr));
  const buf = new Float32Array(n);
  const r = rngFor(seed);
  const clunk = tone(300, 0.08, 'sine', sr, seed, 0.12, 0.01, 0.04);
  place(clunk, buf, 0);
  const m1 = dsp.makeModal([1100, 1700], [4, 6], [0.4, 0.4], sr, 0.05, seed + 2, 0.2);
  place(m1, buf, 0);
  return buf;
}

export function chop_crisp(sr, dur, seed) {
  const n = Math.max(1, Math.ceil(dur * sr));
  const buf = new Float32Array(n);
  const r = rngFor(seed);
  const mods = dsp.makeModal([700, 1100, 1600], [8, 10, 12], [0.4, 0.4, 0.2], sr, 0.04, seed, 0.28);
  place(mods, buf, 0);
  const crunch = bandpassBuf(noiseBuf(r, Math.ceil(0.06 * sr)), sr, 2000, 5000);
  // 80~150Hz 진폭 변조
  const am = new Float32Array(Math.ceil(0.06 * sr));
  for (let i = 0; i < am.length; i++) {
    const t = i / am.length;
    am[i] = 1 + 0.6 * Math.sin(2 * Math.PI * 110 * t);
  }
  const scaledCrunch = dsp.scaleToPeak ? dsp.scaleToPeak(crunch, 0.06) : scale(crunch, 0.06);
  for (let i = 0; i < scaledCrunch.length; i++) scaledCrunch[i] *= am[i];
  place(scaledCrunch, buf, 0);
  return buf;
}

export function chop_wet(sr, dur, seed) {
  const n = Math.max(1, Math.ceil(dur * sr));
  const buf = new Float32Array(n);
  const r = rngFor(seed);
  const tick = tone(400, 0.02, 'triangle', sr, seed, 0.08, 0.004, 0.02);
  place(tick, buf, 0);
  const squash = lowpassBuf(noiseBuf(r, Math.ceil(0.06 * sr)), sr, 700);
  place(dsp.scaleToPeak ? dsp.scaleToPeak(squash, 0.06) : scale(squash, 0.06), buf, 0);
  return buf;
}

export function chop_soft(sr, dur, seed) {
  const n = Math.max(1, Math.ceil(dur * sr));
  const buf = new Float32Array(n);
  const r = rngFor(seed);
  const dull = tone(400, 0.04, 'triangle', sr, seed, 0.09, 0.01, 0.03);
  place(dull, buf, 0);
  const cloth = lowpassBuf(noiseBuf(r, Math.ceil(0.05 * sr)), sr, 500);
  place(dsp.scaleToPeak ? dsp.scaleToPeak(cloth, 0.05) : scale(cloth, 0.05), buf, 0);
  return buf;
}

export function chop_complete(sr, dur, seed) {
  const n = Math.max(1, Math.ceil(dur * sr));
  const buf = new Float32Array(n);
  const r = rngFor(seed);
  const tick = tone(1600, 0.03, 'triangle', sr, seed, 0.08, 0.004, 0.02);
  place(tick, buf, 0);
  const bell = tone(1300, 0.15, 'sine', sr, seed + 5, 0.08, 0.01, 0.12);
  place(bell, buf, 0);
  return buf;
}

export function boil_loop(sr, dur, seed) {
  const n = Math.max(1, Math.ceil(dur * sr));
  const buf = new Float32Array(n);
  const r = rngFor(seed);
  // 900Hz 저역 브라운 노이즈 + 300~700Hz 기포 chirp
  const white = dsp.generateNoise(r, n);
  const browned = new Float32Array(n);
  let s = 0;
  for (let i = 0; i < n; i++) {
    s = s * 0.995 + white[i] * 0.6;
    browned[i] = s;
  }
  const lp = lowpassBuf(browned, sr, 900);
  const bubbled = new Float32Array(n);
  const bRng = dsp.createPRNG(seed + 20);
  for (let i = 0; i < n; i++) {
    const t = i / sr;
    let bubble = 0;
    const count = 8 + Math.floor(bRng() * 6); // 8~13
    for (let k = 0; k < count; k++) {
      const bb = (k + bRng() * 0.5) / count;
      const tb = t + bb / 2;
      if (tb < 0 || tb > t + 0.5) continue;
      const env = Math.exp(-((t + bb) - tb) * 200);
      const f = 300 + bb * 400;
      bubble += Math.sin(2 * Math.PI * f * tb) * env * 0.05;
    }
    bubbled[i] = lp[i] + bubble;
  }
  place(dsp.scaleToPeak ? dsp.scaleToPeak(bubbled, 0.4) : scale(bubbled, 0.4), buf, 0);
  return buf;
}

export function sizzle_contact(sr, dur, seed) {
  const n = Math.max(1, Math.ceil(dur * sr));
  const buf = new Float32Array(n);
  const r = rngFor(seed);
  const burst = highpassBuf(noiseBuf(r, Math.ceil(0.45 * sr)), sr, 3000);
  const crackle = new Float32Array(Math.ceil(0.45 * sr));
  const cRng = dsp.createPRNG(seed + 8);
  for (let i = 0; i < crackle.length; i++) {
    crackle[i] = cRng() > 0.88 ? (cRng() - 0.5) * 2 * 2 : 0;
  }
  const b = highpassBuf(crackle, sr, 4000);
  place(dsp.scaleToPeak ? dsp.scaleToPeak(burst, 0.08) : scale(burst, 0.08), buf, 0);
  place(dsp.scaleToPeak ? dsp.scaleToPeak(b, 0.05) : scale(b, 0.05), buf, 0);
  return buf;
}

export function fry_loop(sr, dur, seed) {
  const n = Math.max(1, Math.ceil(dur * sr));
  const buf = new Float32Array(n);
  const r = rngFor(seed);
  const white = dsp.generateNoise(r, n);
  const lp = lowpassBuf(white, sr, 3000);
  const warmed = new Float32Array(n);
  let s = 0;
  for (let i = 0; i < n; i++) {
    s = s * 0.99 + lp[i] * 0.5;
    warmed[i] = s;
  }
  const crackle = new Float32Array(Math.ceil(0.6 * sr));
  const cRng = dsp.createPRNG(seed + 9);
  for (let i = 0; i < crackle.length; i++) {
    crackle[i] = cRng() > 0.92 ? (cRng() - 0.5) * 2 * 3 : 0;
  }
  const c = highpassBuf(crackle, sr, 6000);
  place(dsp.scaleToPeak ? dsp.scaleToPeak(warmed, 0.35) : scale(warmed, 0.35), buf, 0);
  place(dsp.scaleToPeak ? dsp.scaleToPeak(c, 0.08) : scale(c, 0.08), buf, 0);
  return buf;
}

export function cook_ready(sr, dur, seed) {
  const n = Math.max(1, Math.ceil(dur * sr));
  const buf = new Float32Array(n);
  const bell = dsp.makeModal([1568, 2093], [6, 8], [0.5, 0.5], sr, 0.25, seed, 0.25);
  place(bell, buf, 0);
  return buf;
}

export function warning_pulse(sr, dur, seed) {
  const n = Math.max(1, Math.ceil(dur * sr));
  const buf = new Float32Array(n);
  const t = tone(880, 0.09, 'sine', sr, seed, 0.15, 0.01, 0.06);
  place(t, buf, 0);
  return buf;
}

export function ruined(sr, dur, seed) {
  const n = Math.max(1, Math.ceil(dur * sr));
  const buf = new Float32Array(n);
  const r = rngFor(seed);
  const dull = tone(120, 0.3, 'sawtooth', sr, seed, 0.08, 0.02, 0.15);
  place(dull, buf, 0);
  const hiss = lowpassBuf(noiseBuf(r, Math.ceil(0.1 * sr)), sr, 2500);
  place(dsp.scaleToPeak ? dsp.scaleToPeak(hiss, 0.04) : scale(hiss, 0.04), buf, 0);
  return buf;
}

export function ignite(sr, dur, seed) {
  const n = Math.max(1, Math.ceil(dur * sr));
  const buf = new Float32Array(n);
  const r = rngFor(seed);
  const whoosh = new Float32Array(Math.ceil(0.4 * sr));
  const wRng = dsp.createPRNG(seed + 11);
  for (let i = 0; i < whoosh.length; i++) {
    const t = i / whoosh.length;
    whoosh[i] = (wRng() - 0.5) * 2 * (1 - t * 0.5);
  }
  const hp = highpassBuf(whoosh, sr, 500);
  const swept = new Float32Array(Math.ceil(0.4 * sr));
  let prev = 0;
  for (let i = 0; i < swept.length; i++) {
    const t = i / swept.length;
    const cutoff = 600 + t * 1500;
    const alpha = 1 - Math.exp(-2 * Math.PI * cutoff / sr);
    prev = prev + alpha * (hp[i] - prev);
    swept[i] = prev;
  }
  place(dsp.scaleToPeak ? dsp.scaleToPeak(swept, 0.08) : scale(swept, 0.08), buf, 0);
  const c = highpassBuf(noiseBuf(r, Math.ceil(0.4 * sr)), sr, 4000);
  place(dsp.scaleToPeak ? dsp.scaleToPeak(c, 0.04) : scale(c, 0.04), buf, 0);
  return buf;
}

export function fire_loop(sr, dur, seed) {
  const n = Math.max(1, Math.ceil(dur * sr));
  const buf = new Float32Array(n);
  const r = rngFor(seed);
  const browned = new Float32Array(n);
  const white = dsp.generateNoise(r, n);
  let s = 0;
  for (let i = 0; i < n; i++) {
    s = s * 0.995 + white[i] * 0.5;
    browned[i] = s;
  }
  const lp = lowpassBuf(browned, sr, 500);
  const crackle = new Float32Array(Math.ceil(0.5 * sr));
  const cRng = dsp.createPRNG(seed + 12);
  for (let i = 0; i < crackle.length; i++) {
    crackle[i] = cRng() > 0.9 + cRng() * 0.06 ? (cRng() - 0.5) * 2 * 2.5 : 0;
  }
  const c = highpassBuf(crackle, sr, 2500);
  place(dsp.scaleToPeak ? dsp.scaleToPeak(lp, 0.3) : scale(lp, 0.3), buf, 0);
  place(dsp.scaleToPeak ? dsp.scaleToPeak(c, 0.06) : scale(c, 0.06), buf, 0);
  return buf;
}

export function extinguish(sr, dur, seed) {
  const n = Math.max(1, Math.ceil(dur * sr));
  const buf = new Float32Array(n);
  const r = rngFor(seed);
  const puff = lowpassBuf(noiseBuf(r, Math.ceil(0.3 * sr)), sr, 800);
  place(dsp.scaleToPeak ? dsp.scaleToPeak(puff, 0.1) : scale(puff, 0.1), buf, 0);
  return buf;
}

export function ext_start(sr, dur, seed) {
  const n = Math.max(1, Math.ceil(dur * sr));
  const buf = new Float32Array(n);
  const r = rngFor(seed);
  const click = tone(1800, 0.02, 'square', sr, seed, 0.08, 0.004, 0.015);
  place(click, buf, 0);
  // 압력 상승(강한 저역 영양가 낮은 스타트)
  const rise = new Float32Array(Math.ceil(0.18 * sr));
  const rRng = dsp.createPRNG(seed + 13);
  for (let i = 0; i < rise.length; i++) {
    const t = i / rise.length;
    rise[i] = (rRng() - 0.5) * 2 * t * 0.6;
  }
  const lp = lowpassBuf(rise, sr, 250);
  place(dsp.scaleToPeak ? dsp.scaleToPeak(lp, 0.08) : scale(lp, 0.08), buf, 0);
  return buf;
}

export function ext_loop(sr, dur, seed) {
  const n = Math.max(1, Math.ceil(dur * sr));
  const buf = new Float32Array(n);
  const r = rngFor(seed);
  const hiss = new Float32Array(n);
  for (let i = 0; i < n; i++) {
    hiss[i] = (dsp.generateNoise(dsp.createPRNG(seed + 99), 1)[0]) * 0.5;
  }
  // 넓은 1-6k hiss
  const wide = highpassBuf(hiss, sr, 1000);
  const lp = lowpassBuf(wide, sr, 6000);
  const body = lowpassBuf(noiseBuf(r, n), sr, 300);
  const mixed = new Float32Array(n);
  for (let i = 0; i < n; i++) mixed[i] = lp[i] + body[i] * 0.3;
  place(dsp.scaleToPeak ? dsp.scaleToPeak(mixed, 0.3) : scale(mixed, 0.3), buf, 0);
  return buf;
}

export function ext_stop(sr, dur, seed) {
  const n = Math.max(1, Math.ceil(dur * sr));
  const buf = new Float32Array(n);
  const r = rngFor(seed);
  const release = new Float32Array(Math.ceil(0.2 * sr));
  const rRng = dsp.createPRNG(seed + 14);
  for (let i = 0; i < release.length; i++) {
    const t = i / release.length;
    release[i] = (rRng() - 0.5) * 2 * (1 - t);
  }
  const lp = lowpassBuf(release, sr, 600);
  place(dsp.scaleToPeak ? dsp.scaleToPeak(lp, 0.08) : scale(lp, 0.08), buf, 0);
  return buf;
}

export function wash_start(sr, dur, seed) {
  const n = Math.max(1, Math.ceil(dur * sr));
  const buf = new Float32Array(n);
  const r = rngFor(seed);
  const splash = highpassBuf(noiseBuf(r, Math.ceil(0.18 * sr)), sr, 400);
  place(dsp.scaleToPeak ? dsp.scaleToPeak(splash, 0.1) : scale(splash, 0.1), buf, 0);
  return buf;
}

export function water_loop(sr, dur, seed) {
  const n = Math.max(1, Math.ceil(dur * sr));
  const buf = new Float32Array(n);
  const r = rngFor(seed);
  const white = dsp.generateNoise(r, n);
  const lp = lowpassBuf(white, sr, 3000);
  const bubble = new Float32Array(n);
  const bRng = dsp.createPRNG(seed + 15);
  for (let i = 0; i < n; i++) {
    const t = i / sr;
    let b = 0;
    const cnt = 3 + Math.floor(bRng() * 6);
    for (let k = 0; k < cnt; k++) {
      const bb = (k + bRng() * 0.5) / cnt;
      const tb = t + bb / 2;
      if (tb < 0 || tb > t + 0.4) continue;
      const env = Math.exp(-((t + bb) - tb) * 60);
      b += Math.sin(2 * Math.PI * 800 * tb) * env * 0.03;
    }
    bubble[i] = lp[i] + b;
  }
  place(dsp.scaleToPeak ? dsp.scaleToPeak(bubble, 0.3) : scale(bubble, 0.3), buf, 0);
  return buf;
}

export function scrub(sr, dur, seed) {
  const n = Math.max(1, Math.ceil(dur * sr));
  const buf = new Float32Array(n);
  const r = rngFor(seed);
  const sponge = bandpassBuf(noiseBuf(r, Math.ceil(0.2 * sr)), sr, 1000, 3000);
  const am = new Float32Array(Math.ceil(0.2 * sr));
  for (let i = 0; i < am.length; i++) {
    const t = i / am.length;
    am[i] = 1 + 0.5 * Math.sin(2 * Math.PI * 0.6 * t);
  }
  const s = dsp.scaleToPeak ? dsp.scaleToPeak(sponge, 0.06) : scale(sponge, 0.06);
  for (let i = 0; i < s.length; i++) s[i] *= am[i];
  place(s, buf, 0);
  return buf;
}

export function wash_stop(sr, dur, seed) {
  const n = Math.max(1, Math.ceil(dur * sr));
  const buf = new Float32Array(n);
  const r = rngFor(seed);
  const decay = lowpassBuf(noiseBuf(r, Math.ceil(0.18 * sr)), sr, 1000);
  place(dsp.scaleToPeak ? dsp.scaleToPeak(decay, 0.1) : scale(decay, 0.1), buf, 0);
  return buf;
}

export function complete(sr, dur, seed) {
  const n = Math.max(1, Math.ceil(dur * sr));
  const buf = new Float32Array(n);
  const tick = tone(2000, 0.03, 'sine', sr, seed, 0.1, 0.005, 0.02);
  place(tick, buf, 0);
  const chime = dsp.makeModal([1047, 1396, 1760], [12, 14, 16], [0.35, 0.3, 0.25], sr, 0.2, seed + 6, 0.2);
  place(chime, buf, 0);
  return buf;
}

export function trash(sr, dur, seed) {
  const n = Math.max(1, Math.ceil(dur * sr));
  const buf = new Float32Array(n);
  const r = rngFor(seed);
  const thump = tone(130, 0.07, 'sine', sr, seed, 0.12, 0.01, 0.04);
  place(thump, buf, 0);
  const rustle = bandpassBuf(noiseBuf(r, Math.ceil(0.1 * sr)), sr, 2500, 4500);
  place(dsp.scaleToPeak ? dsp.scaleToPeak(rustle, 0.04) : scale(rustle, 0.04), buf, 0);
  return buf;
}

export function order_new(sr, dur, seed) {
  const n = Math.max(1, Math.ceil(dur * sr));
  const buf = new Float32Array(n);
  const r = rngFor(seed);
  const flick = tone(1400, 0.02, 'triangle', sr, seed, 0.07, 0.004, 0.015);
  place(flick, buf, 0);
  const click = tone(2000, 0.01, 'square', sr, seed + 7, 0.05, 0.003, 0.01);
  place(click, buf, 0);
  return buf;
}

export function order_expired(sr, dur, seed) {
  const n = Math.max(1, Math.ceil(dur * sr));
  const buf = new Float32Array(n);
  const tone = twoNotes({ f1: 440, f2: 330, type: 'sine', dir: 'down', sr, seed, amp: 0.12, attack: 0.01, decay: 0.18, len: 0.4 });
  place(tone, buf, 0);
  return buf;
}

export function deliver_success(sr, dur, seed) {
  const n = Math.max(1, Math.ceil(dur * sr));
  const buf = new Float32Array(n);
  const r = rngFor(seed);
  const bell1 = dsp.makeModal([523, 659], [10, 12], [0.4, 0.4], sr, 0.2, seed, 0.2);
  place(bell1, buf, 0);
  const arp = dsp.makeModal([1047, 1319, 1568], [14, 16, 18], [0.3, 0.3, 0.25], sr, 0.4, seed + 1, 0.25);
  place(arp, buf, 0);
  return buf;
}

export function deliver_reject(sr, dur, seed) {
  const n = Math.max(1, Math.ceil(dur * sr));
  const buf = new Float32Array(n);
  const tone = twoNotes({ f1: 200, f2: 150, type: 'sawtooth', dir: 'down', sr, seed, amp: 0.1, attack: 0.01, decay: 0.1, len: 0.22 });
  place(tone, buf, 0);
  return buf;
}

export function beep_low(sr, dur, seed) {
  const n = Math.max(1, Math.ceil(dur * sr));
  const buf = new Float32Array(n);
  const t = tone(660, 0.1, 'sine', sr, seed, 0.15, 0.01, 0.07);
  place(t, buf, 0);
  return buf;
}

export function beep_high(sr, dur, seed) {
  const n = Math.max(1, Math.ceil(dur * sr));
  const buf = new Float32Array(n);
  const t = tone(880, 0.22, 'sine', sr, seed, 0.15, 0.01, 0.1);
  place(t, buf, 0);
  const tail = tone(1318, 0.12, 'sine', sr, seed + 8, 0.06, 0.01, 0.08);
  place(tail, buf, 0);
  return buf;
}

export function time_warning(sr, dur, seed) {
  const n = Math.max(1, Math.ceil(dur * sr));
  const buf = new Float32Array(n);
  const t1 = tone(660, 0.12, 'sine', sr, seed, 0.12, 0.01, 0.06);
  place(t1, buf, 0);
  const t2 = tone(880, 0.12, 'sine', sr, seed + 2, 0.12, 0.01, 0.06);
  place(t2, buf, 0.12 * sr);
  return buf;
}

export function time_up(sr, dur, seed) {
  const n = Math.max(1, Math.ceil(dur * sr));
  const buf = new Float32Array(n);
  const low = dsp.makeModal([220, 330], [6, 8], [0.5, 0.5], sr, 0.7, seed, 0.25);
  place(low, buf, 0);
  return buf;
}

export function marimba_note(sr, dur, seed) {
  const n = Math.max(1, Math.ceil(dur * sr));
  const buf = new Float32Array(n);
  const t = tone(1046, 0.2, 'triangle', sr, seed, 0.12, 0.01, 0.15);
  place(t, buf, 0);
  return buf;
}

export function success_stinger(sr, dur, seed) {
  const n = Math.max(1, Math.ceil(dur * sr));
  const buf = new Float32Array(n);
  const r = rngFor(seed);
  const arp = dsp.makeModal([523, 659, 784, 1047], [12, 14, 16, 18], [0.3, 0.3, 0.25, 0.25], sr, 1.4, seed, 0.25);
  place(arp, buf, 0);
  const shimmer = new Float32Array(Math.ceil(1.4 * sr));
  for (let i = 0; i < shimmer.length; i++) {
    const t = i / shimmer.length;
    shimmer[i] = (r() - 0.5) * 2 * Math.exp(-t * 3) * 0.03;
  }
  const hp = highpassBuf(shimmer, sr, 4000);
  place(dsp.scaleToPeak ? dsp.scaleToPeak(hp, 0.03) : scale(hp, 0.03), buf, 0);
  return buf;
}

export function failure_stinger(sr, dur, seed) {
  const n = Math.max(1, Math.ceil(dur * sr));
  const buf = new Float32Array(n);
  const arp = dsp.makeModal([392, 330, 262], [12, 14, 16], [0.35, 0.3, 0.25], sr, 1.2, seed, 0.25);
  place(arp, buf, 0);
  return buf;
}

// boil_loop 내부 중복 정의를 단순화: 실제 boil_loop는 위에서 이미 완전한 구현 사용.
