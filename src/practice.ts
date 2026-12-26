import { make, type Song } from './songs';

export const LEVELS = ['Beginner', 'Intermediate', 'Advanced'] as const;
export type Level = (typeof LEVELS)[number];
export interface Step extends Song {
  /** "Beginner 2" */
  label: string;
  level: Level | 'For you';
  /** What to do and what to watch for. */
  how: string;
  /** A web lesson on the same skill. */
  lesson?: string;
  /** Played along with the flowing notes, instead of waiting for each note. */
  timed?: boolean;
}
/** The share of notes to catch before a timed step counts as finished. */
export const PASS = 0.7;

const FIRST = 'https://www.harmonica.com/your-very-first-harmonica-lesson/';
const SINGLE = 'https://harmonicatime.com/content/step-1/';
const POSITIONS = 'https://www.learntheharmonica.com/post/how-to-play-harmonica-7-step-beginner-plan';
const HOLD = { Beginner: [1000, '1 second'], Intermediate: [600, 'half a second'], Advanced: [350, 'a moment'] } as const;

type Plan = [id: string, name: string, how: string, tabs: string[], extra?: { lesson?: string; timed?: boolean }];
const level = (name: Level, plans: Plan[]): Step[] => plans.map(([id, title, how, tabs, extra], i) => ({
  ...make('Practice', id, title, tabs), holdMs: HOLD[name][0], holdWords: HOLD[name][1], level: name, label: `${name} ${i + 1}`, how, ...extra,
}));

/** The path, in order. Nothing here needs bent notes, because the app can't hear them yet. */
export const PATH: Step[] = [
  ...level('Beginner', [
    ['b-breath', 'In and out on one hole', 'Stay on hole 4. Breathe through it gently, as if you were fogging a window.', ['4:2 -4:2 4:2 -4:2', '4 -4 4 -4'], { lesson: FIRST }],
    ['b-hole1', 'Find hole 1', 'Rest your lips at the left end. If you hear 2 or 3, move the harmonica to your right.', ['1 1 1 -1 -1 -1', '1 -1 1 -1'], { lesson: SINGLE }],
    ['b-low', 'Walk the low holes', 'Slide the harmonica, not your head. One hole at a time.', ['1 2 3 4', '4 3 2 1', '-1 -2 -3 -4', '-4 -3 -2 -1'], { lesson: SINGLE }],
    ['b-mid', 'Walk the middle holes', 'Most songs live in holes 4 to 6. Get to know them.', ['4 5 6 5 4', '-4 -5 -6 -5 -4', '4 -4 5 -5 6 -6']],
    ['b-scale', 'Your first scale', 'Do re mi fa so la ti do. Hole 7 is the odd one: breathe in first, then out.', ['4 -4 5 -5 6 -6 -7 7', '7 -7 -6 6 -5 5 -4 4']],
    ['b-tune', 'First tune: Hot Cross Buns', 'Only holes 4 and 5. Press Hear line to hear how it goes.', ['5 -4 4:2', '5 -4 4:2', '4:.5 4:.5 4:.5 4:.5 -4:.5 -4:.5 -4:.5 -4:.5', '5 -4 4:2']],
  ]),
  ...level('Intermediate', [
    ['i-pairs', 'Two holes together', 'Open your lips a little wider, so both holes sound equally loud.', ['1+2 2+3 3+4 4+5', '-1+2 -2+3 -3+4 -4+5']],
    ['i-train', 'The train', 'In, in, out, out, like a steam train. Start slowly and keep it even.', ['-1+2 -1+2 1+2 1+2', '-1+2 -1+2 1+2 1+2', '-2+3 -2+3 2+3 2+3'], { lesson: SINGLE }],
    ['i-skip', 'Skip a hole', 'Jump over the hole in between without letting it sound.', ['4 6 4 6', '5 7 5 7', '-4 -6 -4 -6', '-5 -7 -5 -7']],
    ['i-zigzag', 'Zigzag scale', 'Two steps up, one step back. Go slowly at first.', ['4 5 -4 -5 5 6 -5 -6 6 -7 -6 7', '7 -6 -7 6 -6 -5 6 5 -5 -4 5 4']],
    ['i-high', 'The high holes', 'High holes need less air. Keep your mouth relaxed.', ['7 8 9 10', '-7 -8 -9 -10', '7 -8 8 -9 9 -10 10']],
    ['i-time', 'In time: Lightly Row', 'Now the notes come to you. Play each one as it reaches its hole.', ['6 5 5:2 -5 -4 -4:2', '4 -4 5 -5 6 6 6:2', '6 5 5:2 -5 -4 -4:2', '4 5 6 6 5:4', '-4 -4 -4 -4 -4 5 -5:2', '5 5 5 5 5 -5 6:2', '6 5 5:2 -5 -4 -4:2', '4 5 6 6 5:4'], { timed: true }],
  ]),
  ...level('Advanced', [
    ['a-chords', 'Broken chords', 'Same breath, three holes in a row. Keep every note short and clean.', ['1 2 3 4 3 2 1', '4 5 6 7 6 5 4', '7 8 9 10 9 8 7', '-4 -5 -6 -8 -6 -5 -4']],
    ['a-jumps', 'Big jumps', 'The same note, higher and higher. Aim before you breathe.', ['1 4 1 4 7 4 7', '10 7 4 1', '-1 -4 -1 -4 -8 -4 -1']],
    ['a-second', 'Blues home', 'Start on hole 2 breathing in. Blues players call this second position.', ['-2 -3 4 -4 5 -5 6', '6 -5 5 -4 4 -3 -2'], { lesson: POSITIONS }],
    ['a-riff', 'A blues riff', 'Lean on the long notes. Press Hear line first to get the feel.', ['-2 -2 -3 4 -4:2', '5 -4 4 -3 -2:2', '-2 4 -4 4 -4:2', '5 -4 4 -3 -2:4']],
    ['a-double', 'Ode to Joy with two holes', 'Every note is a pair. The tune is the higher hole.', ['4+5 4+5 -4+5 5+6 5+6 -4+5 4+5 -3+4', '3+4 3+4 -3+4 4+5 4+5:1.5 -3+4:.5 -3+4:2']],
    ['a-run', 'In time: the long run', 'Up the harmonica and back down without stopping. Choose Slow first.', ['4 -4 5 -5 6 -6 -7 7', '-8 8 -9 9 -10 10:2', '10 -10 9 -9 8 -8 7', '-7 -6 6 -5 5 -4 4:2'], { timed: true }],
  ]),
];

/** Which steps are finished, and the best score for each, from 0 to 1. Kept on the drive beside the app. */
export class Progress {
  best: Record<string, number> = {};
  private read(v: unknown) {
    if (v && typeof v === 'object') for (const [k, n] of Object.entries(v)) if (typeof n === 'number') this.best[k] = Math.max(this.best[k] ?? 0, Math.min(1, n));
  }
  async load() {
    try { this.read(JSON.parse(localStorage.getItem('progress') ?? '{}')); } catch { /* private window */ }
    try { const r = await fetch('progress'); if (r.ok) this.read(await r.json()); } catch { /* opened without the helper */ }
  }
  has(id: string) { return id in this.best; }
  /** The first step that is not finished yet, or null when the whole path is done. */
  get next(): Step | null { return PATH.find((s) => !this.has(s.id)) ?? null; }
  finish(id: string, score: number) {
    this.best[id] = Math.max(this.best[id] ?? 0, score);
    const body = JSON.stringify(this.best);
    try { localStorage.setItem('progress', body); } catch { /* private window */ }
    void fetch('progress', { method: 'PUT', body }).catch(() => {});
  }
}
