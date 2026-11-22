// tools/audio/dsp.mjs
// P0 SFX 합성 파이프라인 공용 DSP.
// - 시드 PRNG (mulberry32, Math.random 미사용)
// - 노이즈 / one-pole 필터 / 모달 합성 / 엔벨로프
// - 16/24-bit PCM WAV writer (Node 내장 모듈만 사용)
// 결정성(해시 동일)을 위해 모든 난수는 seed → PRNG에서 얻는다.

import { createHash } from 'node:crypto';

// ---------- 시드 PRNG (mulberry32) ----------
export function createPRNG(seed) {
  let a = seed >>> 0;
  return function () {
    a = (a + 0x6D2B79F5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t = t + Math.imul(t ^ (t >>> 7), t | 61);
    t = t ^ (t >>> 14);
    return (t >>> 0) / 4294967296;
  };
}

// ---------- 노이즈 ----------
export function generateNoise(rng, length) {
  const buf = new Float32Array(length);
  for (let i = 0; i < length; i++) buf[i] = rng() * 2 - 1;
  return buf;
}

// 1차 저역 통과 (alpha ~= 1 - exp(-2*pi*cutoff/sr))
export function makeLowpass(alpha) {
  let prev = 0;
  return function (x) {
    prev = prev + alpha * (x - prev);
    return prev;
  };
}

// 1차 고역 통과 (DC 차단)
export function makeHighpass(sampleRate, cutoff) {
  const beta = Math.exp(-2 * Math.PI * cutoff / sampleRate);
  let prevIn = 0;
  let prevOut = 0;
  return function (x) {
    const out = x - prevIn + beta * prevOut;
    prevIn = x;
    prevOut = out;
    return out;
  };
}

// 대역 통과: 고역 직후 저역 통과
export function makeBandpass(sampleRate, lo, hi) {
  const hp = makeHighpass(sampleRate, lo);
  const lp = makeLowpass(1 - Math.exp(-2 * Math.PI * hi / sampleRate));
  return (x) => lp(hp(x));
}

// ---------- 모달 합성 (감쇠 사인 다중 합성) ----------
export function makeModal(freqs, decays, gains, sr, dur, seed, amplitude = 1) {
  const n = Math.max(1, Math.ceil(dur * sr));
  const buf = new Float32Array(n);
  const rng = createPRNG(seed);
  for (let i = 0; i < n; i++) {
    let s = 0;
    const t = i / sr;
    for (let k = 0; k < freqs.length; k++) {
      const phase = (t * freqs[k] + rng() * 0.02) % (2 * Math.PI);
      const env = Math.exp(-decays[k] * t);
      s += gains[k] * env * Math.sin(phase);
    }
    buf[i] = s * amplitude;
  }
  return buf;
}

// ---------- 엔벨로프 ----------
// len개 샘플용 엔벨로프 배열: 공격->감쇠->릴리즈 (중간 서스테인 없음, 단발 기준)
export function makeEnvelope(len, attackSec, decaySec, sr, start = 0, peak = 1) {
  const a = new Float32Array(len);
  const at = Math.max(0, Math.min(len, Math.floor(attackSec * sr)));
  const dt = Math.max(0, Math.min(len - at, Math.floor(decaySec * sr)));
  for (let i = 0; i < len; i++) {
    let v;
    if (i < at) v = (i + 1) / at * peak;
    else if (i < at + dt) v = peak * Math.exp(-2.5 * (i - at) / dt);
    else v = 0;
    a[i] = v * peak;
  }
  return a;
}

export function applyEnvelope(buf, envelope) {
  for (let i = 0; i < buf.length; i++) buf[i] *= envelope[i];
}

// ---------- 피크 / 게인 ----------
export function peak(samples) {
  let m = 0;
  for (let i = 0; i < samples.length; i++) {
    const v = Math.abs(samples[i]);
    if (v > m) m = v;
  }
  return m;
}

export function peakDbFromAmplitude(a) {
  return 20 * Math.log10(a);
}

// peakDb 목표(음압)로 samples를 정규화 (linear amplitude 반환)
export function scaleToPeak(samples, targetPeak) {
  const p = peak(samples);
  if (p <= 0) return samples;
  const gain = targetPeak / p;
  for (let i = 0; i < samples.length; i++) samples[i] *= gain;
  return samples;
}

// ---------- 양자화 + WAV 기록 ----------
// 런타임: 16-bit; 마스터: 24-bit. 둘 다 48kHz mono 표준.
const SIGNED16_MAX = 32767;
const SIGNED24_MAX = 8388607;

export function encode16(samples) {
  const buf = Buffer.alloc(samples.length * 2);
  for (let i = 0; i < samples.length; i++) {
    const s = samples[i];
    buf.writeInt16LE(Math.max(-1, Math.min(1, s)) * SIGNED16_MAX, i * 2);
  }
  return buf;
}

export function encode24(samples) {
  const buf = Buffer.alloc(samples.length * 3);
  for (let i = 0; i < samples.length; i++) {
    const s = samples[i];
    const v = Math.round(Math.max(-1, Math.min(1, s)) * SIGNED24_MAX);
    buf.writeUInt8(v & 0xff, i * 3);
    buf.writeUInt8((v >> 8) & 0xff, i * 3 + 1);
    buf.writeUInt8((v >> 16) & 0xff, i * 3 + 2);
  }
  return buf;
}

export function writeWav(samples, { sampleRate, bitDepth, channels = 1 }) {
  const n = samples.length;
  const byteRate = sampleRate * channels * bitDepth / 8;
  const blockAlign = channels * bitDepth / 8;
  const dataSize = n * channels * bitDepth / 8;
  const buf = Buffer.alloc(44 + dataSize);
  buf.writeUInt32BE(0x52494646, 0); // 'RIFF' (big-endian으로 'RIFF' 4바이트)
  buf.writeUInt32LE(36 + dataSize, 4); // 파일 크기 - 8
  buf.writeUInt32BE(0x57415645, 8); // 'WAVE' (big-endian으로 'WAVE' 4바이트)
  buf.writeUInt32BE(0x666D7420, 12); // 'fmt ' (big-endian으로 'fmt ' 4바이트)
  buf.writeUInt32LE(16, 16); // fmt 청크 크기 (LE)
  buf.writeUInt16LE(1, 20); // PCM
  buf.writeUInt16LE(channels, 22);
  buf.writeUInt32LE(sampleRate, 24);
  buf.writeUInt32LE(byteRate, 28);
  buf.writeUInt16LE(blockAlign, 32);
  buf.writeUInt16LE(bitDepth, 34);
  buf.writeUInt32BE(0x64617461, 36); // 'data' (big-endian으로 'data' 4바이트)
  buf.writeUInt32LE(dataSize, 40);
  if (bitDepth === 16) encode16(samples).copy(buf, 44);
  else encode24(samples).copy(buf, 44);
  return buf;
}

// ---------- 루프 크로스페이드 베이크 (시작/끝 파형 정오음) ----------
export function bakeLoop(samples, sr) {
  const n = samples.length;
  if (n < 2) return samples;
  // 시작/끝 5ms 클릭 제거
  const f5 = Math.floor(0.005 * sr);
  for (let i = 0; i < f5 && i < n; i++) {
    samples[i] *= (i + 1) / f5;
    samples[n - 1 - i] *= (i + 1) / f5;
  }
  // 200ms 크로스페이드
  const x = Math.floor(0.2 * sr);
  if (x > 0 && x < n) {
    for (let i = 0; i < x; i++) {
      samples[i] *= i / x;
      samples[n - x + i] *= (1 - i / x);
    }
  }
  return samples;
}

// ---------- SHA-256 ----------
export function sha256(buf) {
  return createHash('sha256').update(buf).digest('hex');
}
