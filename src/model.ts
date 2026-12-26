import { LAYOUT, type Breath, type Hit } from './harp';
import { FRAME, type Detection } from './detect';

/** What training leaves behind: one small network with a single hidden layer. */
export interface Weights {
  /** Average and spread of each input. */
  mean: number[]; scale: number[];
  /** Input to hidden, hidden to output, one row per input. */
  w1: number[][]; b1: number[]; w2: number[][]; b2: number[];
  /** What each output stands for. Hole 2 draw and hole 3 blow share one, because they are the same note. */
  outputs: string[];
}

const BANDS = 116, LOW = 220, PER_OCTAVE = 24;
/** How sure it must be about every single hole before it may light one. */
const SURE = 0.9;
/** Every place a mouth can cover, by the outputs it lights: "1,2" for example. */
const places = (outputs: string[]) => {
  const at = (b: Breath, h: number) => outputs.findIndex((o) => o.split('/').includes(`${b[0]}${h}`)), all = new Map<string, Hit>();
  for (const breath of ['draw', 'blow'] as Breath[]) for (const size of [1, 2, 3]) for (let i = 1; i <= LAYOUT[breath].length + 1 - size; i++) {
    const holes = Array.from({ length: size }, (_, j) => i + j), key = holes.map((h) => at(breath, h)).sort((a, b) => a - b).join();
    if (!all.has(key)) all.set(key, { holes, breath });
  }
  return all;
};

/** Fills in notes the detector goes blank on. It never overrules a note the detector heard. */
export class Model {
  private readonly places: Map<string, Hit>;
  private bands: [number, number][] = [];
  private rate = 0;
  constructor(private readonly w: Weights) {
    if (w.mean.length !== BANDS || w.w1.length !== BANDS || w.w2.length !== w.b1.length || w.b2.length !== w.outputs.length) throw new Error('the model file does not fit this app');
    this.places = places(w.outputs);
  }
  /** The model is made from someone's own recordings, so it sits beside the app and may be missing. */
  static async load(): Promise<Model | null> {
    try { const r = await fetch('model.json'); return r.ok ? new Model((await r.json()) as Weights) : null; } catch { return null; }
  }

  private inputs(mag: Float32Array, rate: number): number[] {
    if (rate !== this.rate) {
      const bin = rate / (2 * FRAME), edge = (i: number) => LOW * 2 ** (i / PER_OCTAVE);
      this.bands = Array.from({ length: BANDS }, (_, i) => {
        const a = Math.ceil(edge(i) / bin), b = Math.ceil(edge(i + 1) / bin) - 1;
        return a <= b ? [a, b] : [Math.round(edge(i) / bin), Math.round(edge(i) / bin)];
      });
      this.rate = rate;
    }
    return this.bands.map(([a, b]) => { let m = 0; for (let k = a; k <= b; k++) m = Math.max(m, mag[k]); return Math.log10(m + 1e-4); });
  }
  /** How likely each output is sounding, from 0 to 1. */
  chances(mag: Float32Array, rate: number): number[] {
    const { mean, scale, w1, b1, w2, b2 } = this.w, hidden = [...b1], out = [...b2];
    this.inputs(mag, rate).forEach((v, i) => { const x = (v - mean[i]) / scale[i], row = w1[i]; for (let j = 0; j < hidden.length; j++) hidden[j] += x * row[j]; });
    hidden.forEach((v, j) => { if (v > 0) for (let k = 0; k < out.length; k++) out[k] += v * w2[j][k]; });
    return out.map((v) => 1 / (1 + Math.exp(-v)));
  }
  hear(mag: Float32Array, rate: number): Detection | null {
    const p = this.chances(mag, rate);
    if (p.some((v) => v > 1 - SURE && v < SURE)) return null;
    const hit = this.places.get(p.flatMap((v, k) => (v >= SURE ? [k] : [])).join());
    return hit ? { ...hit, fit: Math.min(...p.map((v) => Math.max(v, 1 - v))), cents: 0, guess: true } : null;
  }
}
