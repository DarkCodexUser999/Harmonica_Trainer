import { isSharedG, sameHit, type Hit } from './harp';
import type { Note, Song } from './songs';

export const matches = (h: Hit | null, n: Note) => {
  const want: Hit = { holes: n.holes, breath: n.breath };
  return !!h && (sameHit(h, want) || (isSharedG(h) && isSharedG(want)));
};

/** Waits for each note, held cleanly, before moving on. */
export class Lesson {
  i = 0;
  retried = new Set<number>();
  held = 0; // 0 to 1
  /** The sound that finished the last note. It must stop before it counts again. */
  carry: Hit | null = null;
  private holdFrom = -1;
  private missFrom = -1;
  /** Notes were jumped over, so finishing does not count as playing it all. */
  skipped = false;
  constructor(readonly song: Song) {}
  /** The share of notes that were clean first time. */
  get score() { return 1 - this.retried.size / this.song.notes.length; }
  get done() { return this.i >= this.song.notes.length; }
  /** The line being played: its number, and where it starts and ends. */
  get line() {
    const { lines, notes } = this.song, at = Math.max(0, lines.findLastIndex((s) => s <= Math.min(this.i, notes.length - 1)));
    return { at, from: lines[at], to: lines[at + 1] ?? notes.length };
  }
  get note(): Note | null { return this.song.notes[this.i] ?? null; }
  jump(i: number) { if (i > this.i) this.skipped = true; else if (i === 0) this.skipped = false; this.i = i; this.reset(); this.carry = null; for (const r of [...this.retried]) if (r >= i) this.retried.delete(r); }
  private reset() { this.held = 0; this.holdFrom = this.missFrom = -1; }

  push(hit: Hit | null, now: number) {
    if (this.carry) {
      if (sameHit(hit, this.carry)) return;
      this.carry = null;
    }
    const note = this.note;
    if (!note || !hit) return this.reset();
    if (matches(hit, note)) {
      this.missFrom = -1;
      if (this.holdFrom < 0) this.holdFrom = now;
      this.held = Math.min(1, (now - this.holdFrom) / this.song.holdMs);
      if (this.held >= 1) { this.i++; this.reset(); this.carry = hit; }
    } else {
      this.held = 0; this.holdFrom = -1;
      if (this.missFrom < 0) this.missFrom = now;
      if (now - this.missFrom > 250) this.retried.add(this.i);
    }
  }
}
