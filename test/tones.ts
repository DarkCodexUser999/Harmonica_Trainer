import { holeHz, type Breath } from '../src/harp';
/** Computer-made reed-like tones. Not a substitute for a real harmonica. */
export function rng(seed = 7) { let s = seed; return () => (s = (s * 16807) % 2147483647) / 2147483647; }
export function tone(notes: { f: number; a: number }[], opts: { n?: number; sr?: number; tilt?: number; weak?: number; noise?: number; seed?: number } = {}) {
  const { n = 4096, sr = 48000, tilt = 0.8, weak = 1, noise = 0.01, seed = 7 } = opts, r = rng(seed), x = new Float32Array(n);
  for (const { f, a } of notes) for (let k = 1; k * f < 9000 && k <= 14; k++) {
    const p = r() * 6.283, g = 0.15 * a * k ** -tilt * (k === 1 ? weak : 1) * (0.7 + 0.6 * r());
    for (let i = 0; i < n; i++) x[i] += g * Math.sin((2 * Math.PI * f * k * i) / sr + p);
  }
  for (let i = 0; i < n; i++) x[i] += noise * (r() * 2 - 1);
  return x;
}
export const chord = (holes: number[], b: Breath, det = 0, amps: number[] = []) =>
  holes.map((h, i) => ({ f: holeHz(h, b) * 2 ** (det / 1200), a: amps[i] ?? 1 }));
