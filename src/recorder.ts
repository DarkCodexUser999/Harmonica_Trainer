import type { Listener } from './audio';
import { agrees, hitName, ITEMS, majority, SECONDS, takeFile, TAKES, toPcm, type Store, type Take } from './recordings';
import type { Hit } from './harp';

export type Phase = 'idle' | 'quiet' | 'armed' | 'recording' | 'saving' | 'review' | 'done';

/** Hands-free: arm once, then each take starts when you play and moves on when it matches. */
export class Recorder {
  phase: Phase = 'idle';
  at = 0;
  take = 0;
  heard: Hit | null = null;
  problem = '';
  progress = 0;
  private chunks: Float32Array[] = [];
  private size = 0;
  private quietFrom = -1;
  private pending: Take | null = null;

  constructor(private listener: Listener, readonly store: Store, readonly session: string) { this.toFirstGap(); }
  get item() { return ITEMS[this.at]; }
  get day() { return new Set([...this.store.takes.values()].map((t) => t.session).filter((s) => s < this.session)).size + 1; }
  get count() { return [...this.store.takes.values()].filter((t) => t.session === this.session).length; }

  private has = (i: number, t: number) => this.store.takes.has(takeFile(this.session, ITEMS[i].id, t + 1));
  toFirstGap() {
    for (let i = 0; i < ITEMS.length; i++) for (let t = 0; t < TAKES; t++) if (!this.has(i, t)) { this.at = i; this.take = t; return false; }
    this.phase = 'done';
    return true;
  }
  private set(phase: Phase) { this.phase = phase; this.quietFrom = -1; this.chunks = []; this.size = 0; this.progress = 0; }

  start() { this.problem = ''; this.pending = null; this.set(this.item.hit ? 'quiet' : 'recording'); }
  pause() { this.pending = null; this.problem = ''; this.set('idle'); }
  move(step: number) {
    this.at = Math.max(0, Math.min(ITEMS.length - 1, this.at + step));
    this.take = [0, 1, 2].find((t) => !this.has(this.at, t)) ?? 0;
    this.pause();
  }
  async keep() { if (this.pending) await this.commit(this.pending); }

  private async commit(t: Take) {
    this.problem = '';
    this.set('saving');
    try { await this.store.put(t); }
    catch { this.pending = t; this.problem = 'disk'; return this.set('review'); }
    this.pending = null;
    const wasRoom = !this.item.hit;
    if (this.take < TAKES - 1) this.take++;
    else if (this.at < ITEMS.length - 1) { this.at++; this.take = 0; }
    else if (this.toFirstGap()) return this.set('done');
    // Room sounds start at once, so wait for a press before each new kind.
    if (!this.item.hit && (this.take === 0 || !wasRoom)) this.set('idle'); else this.start();
  }

  chunk(x: Float32Array, now: number) {
    const loud = this.listener.level > Math.max(0.006, this.listener.noiseRms * 3);
    if (this.phase === 'quiet') {
      if (loud) this.quietFrom = -1;
      else if (this.quietFrom < 0) this.quietFrom = now;
      else if (now - this.quietFrom > 250) this.set('armed');
    } else if (this.phase === 'armed' && loud) this.set('recording');
    if (this.phase !== 'recording') return;
    this.chunks.push(x.slice()); this.size += x.length;
    this.progress = Math.min(1, this.size / (SECONDS * this.listener.rate));
    if (this.progress >= 1) void this.finish();
  }

  private async finish() {
    const all = new Float32Array(this.size);
    let at = 0;
    for (const c of this.chunks) { all.set(c, at); at += c.length; }
    const { item, take, session } = this, rate = this.listener.rate;
    const heard = majority(all, rate), ok = agrees(heard, item.hit);
    const t: Take = {
      file: takeFile(session, item.id, take + 1), session, item: item.id, take: take + 1, rate, pcm: toPcm(all),
      heard: hitName(heard), agreed: ok, noiseSuppression: this.listener.settings.noiseSuppression, echoCancellation: this.listener.settings.echoCancellation,
    };
    this.heard = heard;
    const clipped = all.some((v) => Math.abs(v) > 0.985);
    if (ok && !clipped) return this.commit(t);
    this.problem = clipped ? 'clipped' : 'different';
    this.pending = t;
    this.set('review');
  }
}
