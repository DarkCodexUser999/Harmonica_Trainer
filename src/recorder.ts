import type { Listener } from './audio';
import { agrees, hitName, MAX_ROUNDS, sequence, takeFile, toPcm, type Store, type Take } from './recordings';
import { sameHit, type Hit } from './harp';

export type Phase = 'off' | 'listening' | 'right' | 'room' | 'saving' | 'unsaved' | 'done';
/** How long the right note must last, how long a wrong one must last to count, and how long to say well done. */
export const HOLD = 1200, WRONG = 700, CHEER = 900;
const GAP = 250; // a wobble this short does not restart the hold
const ROOM = 2000;
const KEEP = 4000; // sound kept in memory, so a missed note can be saved and checked

/** One note at a time: listens until it hears the right one, then moves on by itself. */
export class Recorder {
  phase: Phase = 'off';
  at = 0;
  /** Rounds started today. */
  rounds = 1;
  private sequence = sequence(1);
  progress = 0;
  /** The last wrong note, shown until the next try. */
  wrong: Hit | null = null;
  /** Sound is coming in, but it is not a clear note. */
  unclear = false;
  tries = 0;
  private buffer: { x: Float32Array; t: number }[] = [];
  private from = -1; // when the right note began
  private lastRight = 0;
  private released = true; // the note before must stop first
  private wrongFrom = -1;
  private wrongHit: Hit | null = null;
  private noise = -1;
  private until = 0;
  private now = 0;
  private pending: Take | null = null;

  constructor(private listener: Pick<Listener, 'rate' | 'hit' | 'sounding' | 'settings'>, readonly store: Pick<Store, 'takes' | 'put' | 'miss'>, readonly session: string) {}
  get slot() { return this.sequence[this.at]; }
  get item() { return this.slot.item; }
  /** This part of the test, such as the 20 single notes. */
  get part() { return this.sequence.filter((s) => s.part === this.slot.part); }
  has(i: number) { const s = this.sequence[i]; return this.store.takes.has(takeFile(this.session, s.item.id, s.take)); }

  /** Carries on from the first note that is not saved yet. */
  open() {
    const today = [...this.store.takes.values()].filter((t) => t.session === this.session).map((t) => t.take);
    this.setRounds(Math.max(1, this.rounds, ...today));
    const i = this.sequence.findIndex((_, k) => !this.has(k));
    if (i < 0) { this.phase = 'done'; return; }
    this.go(i);
  }
  /** Adds one more round, starting at the first note. Rounds already saved are kept. */
  newRound() { if (this.phase === 'done' && this.rounds < MAX_ROUNDS) { this.setRounds(this.rounds + 1); this.open(); } }
  private setRounds(n: number) { this.rounds = n; this.sequence = sequence(n); }
  close() { this.phase = 'off'; this.buffer = []; }
  move(step: number) {
    if (this.phase === 'listening' && step > 0) this.saveMiss('skipped');
    this.go(Math.max(0, Math.min(this.sequence.length - 1, this.at + step)));
  }
  private go(i: number) {
    this.at = i; this.phase = 'listening'; this.tries = 0; this.wrong = null; this.pending = null;
    this.released = false; this.again();
  }
  private again() { this.from = -1; this.progress = 0; this.wrongFrom = -1; this.wrongHit = null; this.noise = -1; this.unclear = false; }

  /** Room sounds have no note to wait for, so they start with a press. */
  startRoom(now: number) { this.buffer = []; this.from = now; this.phase = 'room'; }

  chunk(x: Float32Array, now: number) {
    if (this.phase === 'off' || this.phase === 'done') return;
    this.now = now;
    this.buffer.push({ x: x.slice(), t: now });
    while (this.buffer[0].t < now - KEEP) this.buffer.shift();
    if (this.phase === 'right') { if (now >= this.until) this.next(); return; }
    if (this.phase === 'room') {
      this.progress = Math.min(1, (now - this.from) / ROOM);
      if (this.progress === 1) void this.commit(null);
      return;
    }
    if (this.phase !== 'listening' || !this.item.hit) return;

    const hit = this.listener.hit, right = !!hit && agrees(hit, this.item.hit);
    if (!this.released) { if (!right) this.released = true; else return; }
    if (right) {
      if (this.from < 0) { this.from = now; this.wrong = null; }
      this.lastRight = now; this.wrongFrom = -1; this.wrongHit = null; this.noise = -1; this.unclear = false;
      this.progress = Math.max(0.01, Math.min(1, (now - this.from) / HOLD));
      if (this.progress === 1) void this.commit(hit);
      return;
    }
    if (this.from >= 0 && now - this.lastRight > GAP) { this.from = -1; this.progress = 0; }
    if (hit) {
      this.noise = -1; this.unclear = false;
      if (!sameHit(hit, this.wrongHit)) { this.wrongHit = hit; this.wrongFrom = now; }
      // Report a held wrong note once, not again and again while it lasts.
      else if (now - this.wrongFrom > WRONG && this.wrongFrom >= 0) { this.wrong = hit; this.tries++; this.wrongFrom = Infinity; this.saveMiss(hitName(hit)); }
    } else {
      this.wrongHit = null; this.wrongFrom = -1;
      if (!this.listener.sounding) { this.noise = -1; this.unclear = false; }
      else if (this.noise < 0) this.noise = now;
      else if (now - this.noise > 1200) { this.unclear = true; this.wrong = null; }
    }
  }

  private sound(from: number) {
    const parts = this.buffer.filter((b) => b.t >= from), all = new Float32Array(parts.reduce((n, b) => n + b.x.length, 0));
    let at = 0;
    for (const b of parts) { all.set(b.x, at); at += b.x.length; }
    return toPcm(all);
  }
  private saveMiss(heard: string) { this.store.miss(this.item.id, heard, this.sound(0), this.listener.rate); }

  private async commit(heard: Hit | null) {
    const { item, take } = this.slot, { rate, settings } = this.listener;
    this.phase = 'saving';
    await this.save({
      file: takeFile(this.session, item.id, take), session: this.session, item: item.id, take, rate, pcm: this.sound(this.from),
      heard: hitName(heard), agreed: true, tries: this.tries + 1, noiseSuppression: settings.noiseSuppression, echoCancellation: settings.echoCancellation,
    });
  }
  private async save(t: Take) {
    const at = this.at;
    try { await this.store.put(t); }
    catch { if (this.at === at && this.phase === 'saving') { this.pending = t; this.phase = 'unsaved'; } return; }
    if (this.at !== at || this.phase !== 'saving') return; // they moved on while it saved
    this.pending = null; this.phase = 'right'; this.until = this.now + CHEER;
  }
  async retrySave() { if (this.pending) { this.phase = 'saving'; await this.save(this.pending); } }

  private next() {
    const later = this.sequence.findIndex((_, k) => k > this.at && !this.has(k));
    if (later >= 0) this.go(later); else this.open();
  }
}
