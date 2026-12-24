import { hitName, toPcm, wav, type Store } from './recordings';
import type { Breath, Hit } from './harp';

export interface Step { title: string; hit: Hit | null; seconds: number }
const breaths: Breath[] = ['blow', 'draw'];
const each = (sets: number[][]) => sets.flatMap((holes) => breaths.map((breath): Step => ({ title: '', hit: { holes, breath }, seconds: 5 })));
export const STEPS: Step[] = [
  { title: 'Stay silent', hit: null, seconds: 4 },
  ...each(Array.from({ length: 10 }, (_, i) => [i + 1])),
  ...each([[1, 2], [2, 3], [4, 5]]),
  { title: 'Talk normally', hit: null, seconds: 8 },
];
/** Time to read each step before playing it. */
export const READY = 1.5;

/** Records one timed run, with what was asked for and what the screen showed, so the two can be compared later. */
export class Trial {
  phase: 'off' | 'running' | 'saving' | 'saved' | 'failed' = 'off';
  at = 0;
  private from = 0; // seconds into the recording where this step began
  private size = 0;
  private chunks: Float32Array[] = [];
  private asked: { at: number; want: string }[] = [];
  private shown: { at: number; hit: string }[] = [];
  private files: { name: string; data: Uint8Array }[] = [];

  constructor(private store: Store) {}
  get step() { return STEPS[this.at]; }
  get left() { return Math.ceil(STEPS.slice(this.at).reduce((s, x) => s + x.seconds, 0) - this.into); }
  /** Seconds into the current step. */
  into = 0;

  start() { Object.assign(this, { phase: 'running', at: 0, from: 0, size: 0, into: 0, chunks: [], shown: [], files: [] }); this.asked = [{ at: 0, want: STEPS[0].title }]; }
  stop() { if (this.phase !== 'saving') this.phase = 'off'; this.chunks = []; }

  /** Returns nothing until the last step ends, then saves by itself. */
  chunk(x: Float32Array, rate: number, hit: Hit | null, about: object) {
    if (this.phase !== 'running') return;
    this.chunks.push(x.slice()); this.size += x.length;
    const t = this.size / rate, name = hitName(hit);
    if (name !== (this.shown.at(-1)?.hit ?? 'none')) this.shown.push({ at: +t.toFixed(3), hit: name });
    this.into = t - this.from;
    if (this.into < this.step.seconds) return;
    if (this.at === STEPS.length - 1) { this.finish(rate, about); return; }
    this.at++; this.from = t; this.into = 0;
    this.asked.push({ at: +t.toFixed(3), want: this.step.hit ? hitName(this.step.hit) : this.step.title });
  }

  private finish(rate: number, about: object) {
    const all = new Float32Array(this.size);
    let at = 0;
    for (const c of this.chunks) { all.set(c, at); at += c.length; }
    const d = new Date(), two = (n: number) => String(n).padStart(2, '0');
    const name = `tests/${d.getFullYear()}-${two(d.getMonth() + 1)}-${two(d.getDate())}_${two(d.getHours())}${two(d.getMinutes())}${two(d.getSeconds())}`;
    this.files = [
      { name: `${name}.wav`, data: wav(toPcm(all), rate) },
      { name: `${name}.json`, data: new TextEncoder().encode(JSON.stringify({ rate, ready: READY, ...about, asked: this.asked, shown: this.shown }, null, 1)) },
    ];
    this.chunks = [];
    void this.save();
  }
  async save() {
    this.phase = 'saving';
    try { for (const f of this.files) await this.store.write(f.name, f.data); this.files = []; this.phase = 'saved'; }
    catch { this.phase = 'failed'; }
  }
}
