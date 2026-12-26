import { breathWord, sameHit, type Hit } from './harp';
import { matches } from './lesson';
import type { Note } from './songs';

type Slip = 'breath' | 'left' | 'right' | 'wide' | 'narrow' | 'short';
const SETTLE = 350; // a wrong note shorter than this is only a slide on the way to the right one
const LOST = 8000; // this long without a note, and it is time for a hint

const place = (n: { holes: number[] }) => `${n.holes.length > 1 ? 'holes' : 'hole'} ${n.holes.join(' and ')}`;
const once: Record<Slip, (n: Note) => string> = {
  breath: (n) => `Right place, wrong breath. ${breathWord[n.breath]} this time.`,
  left: (n) => `You're too far right on the harmonica. Move it to your right to reach ${place(n)}.`,
  right: (n) => `You're too far left on the harmonica. Move it to your left to reach ${place(n)}.`,
  wide: (n) => `You're catching a neighbour too. Make your lips smaller, only over ${place(n)}.`,
  narrow: (n) => `Only part of it sounded. Open your lips a little to cover ${place(n)}.`,
  short: () => 'That was the right note. Now hold it longer, until the bar fills.',
};
const again: Record<Slip, (n: Note) => string> = {
  breath: (n) => `Stop and take a breath. Then ${n.breath === 'blow' ? 'let the air out' : 'pull the air in'} gently.`,
  left: (n) => `Still too far right. Slide one hole at a time until ${place(n)} lights up.`,
  right: (n) => `Still too far left. Slide one hole at a time until ${place(n)} lights up.`,
  wide: () => 'Say "ooh" and keep that small round shape. Tilt the back of the harmonica up a little.',
  narrow: () => 'Think "oh" instead of "ooh", and keep the harmonica straight.',
  short: () => 'Use less air and it will last longer. Slow and gentle.',
};
const summary: Record<Slip, string> = {
  breath: 'mixing up blowing out and breathing in', left: 'landing too far right', right: 'landing too far left',
  wide: 'catching a neighbouring hole', narrow: 'missing one of two holes', short: 'letting go too early',
};

/** What went wrong, or null when it was right. "left" means the player should go to a lower hole. */
export function slip(h: Hit, n: Note): Exclude<Slip, 'short'> | null {
  if (matches(h, n)) return null;
  const has = n.holes.every((x) => h.holes.includes(x)), some = h.holes.some((x) => n.holes.includes(x));
  if (h.breath !== n.breath && some) return 'breath';
  if (has) return 'wide';
  if (some && h.holes.length < n.holes.length) return 'narrow';
  return h.holes[0] + h.holes.at(-1)! > n.holes[0] + n.holes.at(-1)! ? 'left' : 'right';
}

/** Follows the player through a lesson, says what to change, and remembers what was hard. */
export class Coach {
  /** What the coach is saying now. */
  words = '';
  /** Set when the player has tried several times: the app should play this note for them. */
  demo: Note | null = null;
  private slips: { at: number; kind: Slip; note: Note }[] = [];
  private at = -1;
  private wrong: { hit: Hit; from: number; told: boolean } | null = null;
  private right = -1; // when the right note began
  private heard = -1; // when anything was last heard
  private last = -1;

  /** Call with every piece of sound, before the lesson moves on. */
  push(hit: Hit | null, note: Note, at: number, now: number, holdMs: number) {
    if (at !== this.at) { this.at = at; this.words = ''; this.wrong = null; this.right = -1; this.heard = now; }
    if (now - this.last > 1000) this.heard = now; // the app was playing or talking
    this.last = now;
    const kind = hit && slip(hit, note);
    if (hit && !kind) {
      if (this.right < 0) this.right = now;
      this.wrong = null; this.heard = now;
      return;
    }
    if (this.right >= 0) {
      const held = now - this.right;
      this.right = -1;
      if (!hit && held > 80 && held < holdMs) this.tell('short', note);
    }
    if (hit && kind) {
      this.heard = now;
      if (!this.wrong || !sameHit(this.wrong.hit, hit)) this.wrong = { hit, from: now, told: false };
      else if (!this.wrong.told && now - this.wrong.from > SETTLE) { this.wrong.told = true; this.tell(kind, note); }
      return;
    }
    this.wrong = null;
    if (now - this.heard > LOST) { this.heard = now; this.words = `Take your time. Find ${place(note)}, then ${breathWord[note.breath].toLowerCase()} gently.`; }
  }
  private tell(kind: Slip, note: Note) {
    const before = this.slips.filter((s) => s.at === this.at), same = before.some((s) => s.kind === kind);
    this.slips.push({ at: this.at, kind, note });
    this.words = (same ? again : once)[kind](note);
    if ((before.length + 1) % 3 === 0) { this.demo = note; this.words = `Now you. ${this.words}`; }
  }
  /** The notes that needed help, hardest first, each once. */
  get hard(): Note[] {
    const count = new Map<string, { note: Note; n: number }>();
    for (const { note } of this.slips) { const k = note.breath + note.holes, c = count.get(k) ?? { note, n: 0 }; c.n++; count.set(k, c); }
    return [...count.values()].sort((a, b) => b.n - a.n).map((c) => c.note);
  }
  /** One or two sentences for the end of a lesson. */
  get report(): string {
    if (!this.slips.length) return 'No corrections needed. That was clean.';
    const count = new Map<Slip, number>();
    for (const s of this.slips) count.set(s.kind, (count.get(s.kind) ?? 0) + 1);
    const [kind, n] = [...count].sort((a, b) => b[1] - a[1])[0], hard = this.hard[0];
    return `Work on ${summary[kind]} (${n === 1 ? 'once' : `${n} times`}). Hardest: ${place(hard)}, ${hard.breath === 'blow' ? 'blowing out' : 'breathing in'}.`;
  }
}

/** Says the coach's words aloud with the Mac's own voice. */
export class Voice {
  on = false;
  private last = '';
  private until = 0;
  /** The app must not listen to itself. */
  busy(now: number) {
    if (this.on && globalThis.speechSynthesis?.speaking) this.until = now + 300;
    return now < this.until;
  }
  say(text: string, now: number) {
    if (!this.on || !text || text === this.last || !globalThis.speechSynthesis) { if (!text) this.last = ''; return; }
    this.last = text;
    const said = new SpeechSynthesisUtterance(text.replace(/"/g, ''));
    said.voice = speechSynthesis.getVoices().find((v) => v.localService && v.lang.startsWith('en') && v.default) ?? speechSynthesis.getVoices().find((v) => v.localService && v.lang.startsWith('en')) ?? null;
    said.lang = 'en-US';
    speechSynthesis.cancel(); speechSynthesis.speak(said);
    this.until = now + 600; // it needs a moment to start
  }
  stop() { this.last = ''; this.until = 0; globalThis.speechSynthesis?.cancel(); }
}
