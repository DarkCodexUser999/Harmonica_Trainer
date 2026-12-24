import { holeHz, type Breath, type Hit } from './harp';

export const FRAME = 4096; // about 85 ms at 48 kHz
const N = FRAME * 2; // zero-padded for finer peak positions

const window_ = Float32Array.from({ length: FRAME }, (_, i) => 0.5 - 0.5 * Math.cos((2 * Math.PI * i) / (FRAME - 1)));
const re = new Float32Array(N);
const im = new Float32Array(N);

function fft() {
  for (let i = 1, j = 0; i < N; i++) {
    let bit = N >> 1;
    for (; j & bit; bit >>= 1) j ^= bit;
    j ^= bit;
    if (i < j) { const t = re[i]; re[i] = re[j]; re[j] = t; }
  }
  for (let len = 2; len <= N; len <<= 1) {
    const ang = (-2 * Math.PI) / len, half = len >> 1;
    for (let k = 0; k < half; k++) {
      const c = Math.cos(ang * k), s = Math.sin(ang * k);
      for (let i = k; i < N; i += len) {
        const j = i + half;
        const xr = re[j] * c - im[j] * s, xi = re[j] * s + im[j] * c;
        re[j] = re[i] - xr; im[j] = im[i] - xi;
        re[i] += xr; im[i] += xi;
      }
    }
  }
}

/** Magnitude spectrum of the last FRAME samples, scaled so a sine of amplitude 1 peaks near 1. */
export function spectrum(x: Float32Array): Float32Array {
  const from = x.length - FRAME;
  re.fill(0); im.fill(0);
  for (let i = 0; i < FRAME; i++) re[i] = x[from + i] * window_[i];
  fft();
  const out = new Float32Array(N / 2);
  for (let k = 0; k < N / 2; k++) out[k] = (Math.hypot(re[k], im[k]) * 4) / FRAME;
  return out;
}

interface Peak { f: number; a: number }

function peaks(mag: Float32Array, sr: number, noise: Float32Array | null): Peak[] {
  const bin = sr / N, lo = Math.floor(80 / bin), hi = Math.min(mag.length - 2, Math.ceil(6000 / bin));
  const v = (k: number) => Math.max(0, mag[k] - (noise ? 2.5 * noise[k] : 0));
  let max = 0;
  for (let k = lo; k <= hi; k++) max = Math.max(max, v(k));
  if (max < MIN_LEVEL) return [];
  const found: Peak[] = [];
  for (let k = lo; k <= hi; k++) {
    const b = v(k);
    if (b < max * 0.03 || mag[k] < mag[k - 1] || mag[k] <= mag[k + 1]) continue;
    const [l, m, r] = [Math.log(mag[k - 1] + 1e-9), Math.log(mag[k] + 1e-9), Math.log(mag[k + 1] + 1e-9)];
    const d = l - 2 * m + r;
    found.push({ f: (k + (d ? (0.5 * (l - r)) / d : 0)) * bin, a: b });
  }
  return found.sort((p, q) => q.a - p.a).slice(0, 24);
}

const MIN_LEVEL = 0.0015; // quietest spectral peak treated as a note
const cents = (f: number, ref: number) => 1200 * Math.log2(f / ref);

/** Every realistic mouth position: one to three neighbouring holes, all blow or all draw. */
const POSITIONS: Hit[] = (['blow', 'draw'] as Breath[]).flatMap((breath) =>
  [1, 2, 3].flatMap((size) =>
    Array.from({ length: 11 - size }, (_, i) => ({ breath, holes: Array.from({ length: size }, (_, j) => i + 1 + j) }))));

export interface Detection extends Hit {
  /** Share of the sound this position explains, 0 to 1. */
  fit: number;
  /** For one hole: how far from the exact note, in cents (hundredths of a semitone). */
  cents: number;
}

/**
 * Finds the mouth position that best explains a spectrum, or null when the sound
 * is too quiet or does not fit this harmonica (speech, fans, other notes).
 */
export function detect(mag: Float32Array, sr: number, noise: Float32Array | null = null): Detection | null {
  const ps = peaks(mag, sr, noise);
  if (!ps.length) return null;
  const total = ps.reduce((s, p) => s + Math.sqrt(p.a), 0);
  let best: Detection | null = null, bestScore = -1;
  for (const pos of POSITIONS) {
    const notes = pos.holes.map((h) => holeHz(h, pos.breath));
    const base = notes.map((f) => ps.find((p) => Math.abs(cents(p.f, f)) < 50));
    if (base.some((p) => !p)) continue;
    const strongest = Math.max(...base.map((p) => p!.a));
    if (strongest < ps[0].a * 0.08 || base.some((p) => p!.a < strongest * 0.12)) continue;
    let explained = 0;
    for (const p of ps) {
      const fits = base.some((b) => {
        const n = Math.round(p.f / b!.f);
        return n >= 1 && Math.abs(cents(p.f, n * b!.f)) < Math.max(18, 40 / n);
      });
      if (fits) explained += Math.sqrt(p.a);
    }
    const fit = explained / total;
    const score = fit - 0.06 * (pos.holes.length - 1);
    if (score > bestScore + 1e-6) {
      bestScore = score;
      best = { ...pos, fit, cents: pos.holes.length === 1 ? cents(base[0]!.f, notes[0]) : 0 };
    }
  }
  return best && best.fit >= 0.72 ? best : null;
}

/** Only reports a change once it has lasted, so the lights do not flicker. */
export class Steady {
  current: Detection | null = null;
  private next: Detection | null = null;
  private since = 0;
  push(d: Detection | null, now: number): Detection | null {
    const key = (x: Detection | null) => (x ? x.breath + x.holes : '');
    if (key(d) === key(this.current)) { this.current = d; this.next = d; this.since = now; return d; }
    if (key(d) !== key(this.next)) { this.next = d; this.since = now; }
    if (now - this.since >= (d ? 60 : 110)) this.current = d;
    return this.current;
  }
}
