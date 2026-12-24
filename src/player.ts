import { holeHz } from './harp';
import type { Note } from './songs';

const BEAT = 0.62; // seconds, slow enough to follow

/** Plays a line of a song through the speakers so you know how it goes. */
export class Player {
  private from = 0; // when the first note starts
  private starts: number[] = [];
  private out: GainNode | null = null;
  private ctx: AudioContext | null = null;
  private first = 0;
  private end = 0;

  /** Which note is sounding, or null when nothing plays. */
  get at(): number | null {
    if (!this.out || !this.ctx) return null;
    const t = this.ctx.currentTime - this.from;
    if (t > this.end + 0.4) { this.stop(); return null; } // the room needs a moment to go quiet
    let i = 0;
    while (i + 1 < this.starts.length && this.starts[i + 1] <= t) i++;
    return this.first + i;
  }

  play(ctx: AudioContext, notes: Note[], first: number) {
    this.stop();
    const out = ctx.createGain(), soft = ctx.createBiquadFilter();
    out.gain.value = 0.22; soft.type = 'lowpass'; soft.frequency.value = 2600;
    soft.connect(out).connect(ctx.destination);
    Object.assign(this, { ctx, out, first, from: ctx.currentTime + 0.15, starts: [] });
    let t = 0;
    for (const n of notes) {
      const tone = ctx.createOscillator(), vol = ctx.createGain(), a = this.from + t, b = a + n.beats * BEAT;
      tone.type = 'sawtooth'; tone.frequency.value = holeHz(n.hole, n.breath);
      vol.gain.setValueAtTime(0, a); vol.gain.linearRampToValueAtTime(1, a + 0.04);
      vol.gain.setValueAtTime(1, b - 0.09); vol.gain.linearRampToValueAtTime(0, b - 0.03);
      tone.connect(vol).connect(soft); tone.start(a); tone.stop(b);
      this.starts.push(t); t += n.beats * BEAT;
    }
    this.end = t;
  }
  stop() { this.out?.disconnect(); this.out = null; }
}
