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

/** The loudest tone in the harmonica's range, after taking away the room. */
export function loudest(mag: Float32Array, sr: number, noise: Float32Array | null) {
  let max = 0;
  for (let k = Math.floor((250 * N) / sr); k < (4000 * N) / sr; k++) max = Math.max(max, mag[k] - (noise ? 2.5 * noise[k] : 0));
  return max;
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

const PAIR = 0.25;

/** Every realistic mouth position: one to three neighbouring holes, all blow or all draw. */
const POSITIONS: Hit[] = (['blow', 'draw'] as Breath[]).flatMap((breath) =>
  [1, 2, 3].flatMap((size) =>
    Array.from({ length: 11 - size }, (_, i) => ({ breath, holes: Array.from({ length: size }, (_, j) => i + 1 + j) }))));

export interface Detection extends Hit {
  /** Share of the sound this position explains, 0 to 1. */
  fit: number;
  /** For one hole: how far from the exact note, in cents (hundredths of a semitone). */
  cents: number;
  /** Heard by the trained model where the detector went blank, so it must last a little longer to count. */
  guess?: boolean;
}

/**
 * Looks for one reed. On a real harmonica the lowest partial can be far fainter than the next two,
 * and hidden in the room's rumble. With `faint`, those two can stand in for it when they agree.
 */
function reed(ps: Peak[], note: number, faint: boolean): Peak | null {
  const near = (f: number, within: number) => ps.find((p) => Math.abs(cents(p.f, f)) < within);
  const [one, two, three] = [1, 2, 3].map((n) => near(n * note, 50));
  const pair = faint && two && three && Math.abs(cents(two.f / 2, three.f / 3)) < 15 ? Math.min(two.a, three.a) : 0;
  if (!one && !pair) return null;
  // Higher partials place the note more exactly than the lowest one.
  let f = one ? one.f : two!.f / 2;
  for (let n = 2; n <= 8; n++) { const p = near(n * f, 25); if (p) f += ((p.f / n - f) * n) / (n + 2); }
  // Those partials run several times louder than the lowest one, so scale them to compare reeds.
  return { f, a: Math.max(one?.a ?? 0, pair * PAIR) };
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
    const base = notes.map((f) => reed(ps, f, notes.length === 1 || (notes.length === 2 && f < 300)));
    if (base.some((p) => !p)) continue;
    const strongest = Math.max(...base.map((p) => p!.a));
    if (strongest < ps[0].a * 0.08 || base.some((p) => p!.a < strongest * 0.12)) continue;
    // A little air slipping into the hole next door is normal, so its partials do not count against a single note.
    const leak = pos.holes.length > 1 ? [] : [pos.holes[0] - 1, pos.holes[0] + 1].filter((h) => h >= 1 && h <= 10)
      .map((h) => reed(ps, holeHz(h, pos.breath), true)).filter((r) => r && r.a < strongest * 0.12);
    const reeds = [...base, ...leak];
    let explained = 0;
    for (const p of ps) {
      const fits = reeds.some((b) => {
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
    if (now - this.since >= (!d ? 110 : d.guess ? 130 : 60)) this.current = d;
    return this.current;
  }
}
