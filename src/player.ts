import { holeHz } from './harp';
import type { Note } from './songs';

/** Plays a song in time through the speakers, or keeps time silently while you play. */
export class Player {
  muted = false;
  starts: number[] = [];
  notes: Note[] = [];
  /** Seconds per beat. */
  beat = 0.62;
  private from = 0; // when the first note starts
  private out: GainNode | null = null;
  private ctx: AudioContext | null = null;
  private first = 0;
  private end = 0;

  get on() { return this.now !== null; }
  /** Seconds since the first note, negative while counting in, or null when nothing plays. */
  get now(): number | null {
    if (!this.out || !this.ctx) return null;
    const t = this.ctx.currentTime - this.from;
    if (t > this.end + 0.4) { this.stop(); return null; } // the room needs a moment to go quiet
    return t;
  }
  /** Which note is sounding, or null when nothing plays. */
  get at(): number | null {
    const t = this.now;
    if (t === null) return null;
    let i = 0;
    while (i + 1 < this.starts.length && this.starts[i + 1] <= t) i++;
    return this.first + i;
  }

  play(ctx: AudioContext, notes: Note[], first: number, { beat = 0.62, lead = 0.15, muted = false } = {}) {
    this.stop();
    const out = ctx.createGain(), soft = ctx.createBiquadFilter();
    out.gain.value = muted ? 0 : 0.22; soft.type = 'lowpass'; soft.frequency.value = 2600;
    soft.connect(out).connect(ctx.destination);
    Object.assign(this, { ctx, out, first, beat, muted, notes, from: ctx.currentTime + lead, starts: [] });
    let t = 0;
    for (const n of notes) {
      const a = this.from + t, b = a + n.beats * beat, fade = Math.min(0.09, (b - a) / 3);
      if (!muted) {
        const vol = ctx.createGain(), loud = 1 / n.holes.length;
        for (const h of n.holes) {
          const tone = ctx.createOscillator();
          tone.type = 'sawtooth'; tone.frequency.value = holeHz(h, n.breath);
          tone.connect(vol); tone.start(a); tone.stop(b);
        }
        vol.gain.setValueAtTime(0, a); vol.gain.linearRampToValueAtTime(loud, a + fade / 2);
        vol.gain.setValueAtTime(loud, b - fade); vol.gain.linearRampToValueAtTime(0, b - fade / 3);
        vol.connect(soft);
      }
      this.starts.push(t); t += n.beats * beat;
    }
    this.end = t;
  }
  stop() { this.out?.disconnect(); this.out = null; }
}
