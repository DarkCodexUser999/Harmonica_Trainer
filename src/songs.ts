import { LAYOUT, type Breath } from './harp';
import type { Step } from './practice';
import type { Meta } from './recordings';

export interface Note { /** One hole, or two or more side by side. */ holes: number[]; breath: Breath; beats: number }
export interface Song { id: string; name: string; kind: 'Practice' | 'Songs' | 'My songs'; holdMs: number; holdWords: string; notes: Note[]; /** Where each line starts. */ lines: number[] }

/** "5 -4:2 1+2" means hole 5 blow for one beat, hole 4 draw for two, then holes 1 and 2 blow together. */
const read = (tab: string): Note[] => tab.split(' ').map((t) => {
  const [hole, beats = '1'] = t.split(':');
  return { holes: hole.replace('-', '').split('+').map(Number), breath: hole.startsWith('-') ? 'draw' : 'blow', beats: +beats };
});
export const make = (kind: Song['kind'], id: string, name: string, tabs: string[]): Song => {
  const lines: number[] = [], notes: Note[] = [];
  for (const t of tabs) { lines.push(notes.length); notes.push(...read(t)); }
  return { id, name, kind, notes, lines, holdMs: 350, holdWords: 'a moment' };
};

const odeEnd = '5 5 -5 6 6 -5 5 -4 4 4 -4 5 -4:1.5 4:.5 4:2';
const twinkle = ['4 4 6 6 -6 -6 6:2', '-5 -5 5 5 -4 -4 4:2'];
const jingle = '5 5 5:2 5 5 5:2 5 6 4:1.5 -4:.5 5:4';
const sleigh = '8 8 8:2 8 8 8:2 8 9 7:1.5 -8:.5 8:4', way = '-9 -9 -9:1.5 -9:.5 -9 8 8 8:.5 8:.5';
const susanna = ['4:.5 -4:.5 5 6 6:1.5 -6:.5 6 5 4:1.5 -4:.5 5 5 -4 4 -4:3', '4:.5 -4:.5 5 6 6:1.5 -6:.5 6 5 4:1.5 -4:.5 5 5 -4 -4 4:3'];
const silent = '-6:2 -6 7:1.5 -7:.5 -6 6:1.5 -6:.5 6 5:3';
/**
 * Every tune here is old enough to be free for anyone to use, and is written out whole.
 * Notes and lengths were checked against printed songbooks and public collections: see NOTES.md.
 */
export const SONGS: Song[] = [
  make('Songs', 'mary', 'Mary Had a Little Lamb', ['5 -4 4 -4 5 5 5:2', '-4 -4 -4:2 5 6 6:2', '5 -4 4 -4 5 5 5 5', '-4 -4 5 -4 4:4']),
  make('Songs', 'ode', 'Ode to Joy', ['5 5 -5 6 6 -5 5 -4 4 4 -4 5 5:1.5 -4:.5 -4:2', odeEnd, '-4 -4 5 4 -4 5:.5 -5:.5 5 4', '-4 5:.5 -5:.5 5 -4 4 -4 3:2', odeEnd]),
  make('Songs', 'jingle', 'Jingle Bells, easy chorus', [jingle, '-5 -5 -5:1.5 -5:.5 -5 5 5 5:.5 5:.5', '5 -4 -4 5 -4:2 6:2', jingle, '-5 -5 -5:1.5 -5:.5 -5 5 5 5:.5 5:.5', '6 6 -5 -4 4:4']),
  make('Songs', 'jingle-all', 'Jingle Bells, whole song', [
    '6 8 -8 7 6:3 6:.5 6:.5', '6 8 -8 7 -6:4', '-6 -9 8 -8 -7:4', '9 9 -9 -8 8:4',
    '6 8 -8 7 6:4', '6 8 -8 7 -6:4', '-6 -9 8 -8 9 9 9:1.5 9:.5', '-10 9 -9 -8 7:4',
    sleigh, way, '8 -8 -8 8 -8:2 9:2', sleigh, way, '9 9 -9 -8 7:4']),
  make('Songs', 'twinkle', 'Twinkle Twinkle', [...twinkle, '6 6 -5 -5 5 5 -4:2', '6 6 -5 -5 5 5 -4:2', ...twinkle]),
  make('Songs', 'saints', 'When the Saints', ['4 5 -5 6:5', '4 5 -5 6:5', '4 5 -5 6:2 5:2 4:2 5:2 -4:5', '5 5 -4 4:3 4 5:2 6:2 6 -5:5', '5 -5 6:2 5:2 4:2 -4:2 4:5']),
  make('Songs', 'frere', 'Frère Jacques', ['4 -4 5 4 4 -4 5 4', '5 -5 6:2 5 -5 6:2', '6:.5 -6:.5 6:.5 -5:.5 5 4 6:.5 -6:.5 6:.5 -5:.5 5 4', '4 3 4:2 4 3 4:2']),
  make('Songs', 'london', 'London Bridge', ['6:1.5 -6:.5 6 -5 5 -5 6:2', '-4 5 -5:2 5 -5 6:2', '6:1.5 -6:.5 6 -5 5 -5 6:2', '-4:2 6:2 5 4:3']),
  make('Songs', 'susanna', 'Oh! Susanna', [...susanna, susanna[0], susanna[1].replace(/3$/, '4'), '-5:2 -5:2 -6 -6:2 -6 6 6 5 4 -4:3', susanna[1]]),
  make('Songs', 'yankee', 'Yankee Doodle', ['7 7 -8 8 7 8 -8 6', '7 7 -8 8 7:2 -7 6', '7 7 -8 8 -9 8 -8 7', '-7 6 -6 -7 7:2 7:2', '-6:1.5 -7:.5 -6 6 -6 -7 7:2', '6:1.5 -6:.5 6 -5 5 -5 6:2', '-6:1.5 -7:.5 -6 6 -6 -7 7 -6', '6 7 -7 -8 7:2 7:2']),
  make('Songs', 'silent', 'Silent Night', ['6:1.5 -6:.5 6 5:3 6:1.5 -6:.5 6 5:3', '-8:2 -8 -7:3 7:2 7 6:3', silent, silent, '-8:2 -8 -9:1.5 -8:.5 -7 7:3 8:3', '7:1.5 6:.5 5 6:1.5 -5:.5 -4 4:6']),
  make('Songs', 'birthday', 'Happy Birthday', ['6:.75 6:.25 -6 6 7 -7:2', '6:.75 6:.25 -6 6 -8 7:2', '6:.75 6:.25 9 8 7 -7 -6', '-9:.75 -9:.25 8 7 -8 7:2']),
];

/** A practice made from the single notes that took more than one try in Test my notes. */
export function tricky(takes: Iterable<Meta>): Step | null {
  const score = new Map<string, number>();
  for (const t of takes) {
    const m = /^(blow|draw)_(\d+)$/.exec(t.item), extra = (t.tries ?? 1) - 1;
    if (m && extra > 0) { const k = (m[1] === 'draw' ? '-' : '') + m[2]; score.set(k, (score.get(k) ?? 0) + extra); }
  }
  const worst = [...score].sort((a, b) => b[1] - a[1]).slice(0, 4).map(([k]) => k);
  if (!worst.length) return null;
  const song = make('Practice', 'tricky', 'My tricky notes', [Array(Math.ceil(12 / worst.length)).fill(worst.join(' ')).join(' ').split(' ').slice(0, 12).join(' ')]);
  return { ...song, holdMs: 1000, holdWords: '1 second', level: 'For you', label: 'For you', how: 'The notes that took you more than one try in Test my notes.' };
}

const SARGAM: Record<string, number> = { S: 0, r: 1, R: 2, g: 3, G: 4, M: 5, m: 5, 'M#': 6, P: 7, d: 8, D: 9, n: 10, N: 11 };
const LETTERS: Record<string, number> = { C: 0, D: 2, E: 4, F: 5, G: 7, A: 9, B: 11 };
const HOLE = new Map<number, string>();
for (const b of ['draw', 'blow'] as Breath[]) LAYOUT[b].forEach((m, i) => HOLE.set(m, `${b === 'draw' ? '-' : ''}${i + 1}`));

/** Moves a tune to where this harmonica has all its notes, close to the easy middle holes. */
function fit(tune: number[]): { holes: string[]; changed: number } {
  let best: { cost: number; holes: string[]; changed: number } | null = null;
  for (let shift = 36; shift <= 96; shift++) {
    let changed = 0, far = 0;
    const holes = tune.map((n) => {
      let m = n + shift;
      if (!HOLE.has(m)) { changed++; m = HOLE.has(m - 1) ? m - 1 : HOLE.has(m + 1) ? m + 1 : NaN; }
      far += Math.abs(m - 76);
      return HOLE.get(m) ?? '';
    });
    if (holes.includes('')) continue;
    const cost = changed * 1000 + far / tune.length;
    if (!best || cost < best.cost) best = { cost, holes, changed };
  }
  if (!best) throw new Error('These notes spread wider than a 10-hole harmonica can play.');
  return best;
}

/**
 * Reads a song someone typed or pasted: hole numbers (4 -4 5), sargam (S R G) or letters (C D E), one line per row.
 * A number after a colon is how many beats to hold.
 */
export function parseSong(id: string, name: string, text: string): { song: Song; changed: number } {
  const rows = text.split(/\r?\n/).map((r) => r.replace(/[|~,]/g, (c) => (c === ',' ? ' ,' : ' ')).replace(/\s+,\s+/g, ' ').replace(/[−–—]/g, '-').trim()).filter(Boolean);
  const cells = rows.map((r) => r.split(/\s+/).map((t) => { const [note, beats = '1'] = t.split(':'); return { note, beats }; }));
  const all = cells.flat();
  if (!all.length) throw new Error('Type at least one note.');
  for (const c of all) if (!(+c.beats > 0 && +c.beats <= 16)) throw new Error(`I can't read the length in "${c.note}:${c.beats}".`);
  let holes: string[], changed = 0;
  if (all.some((c) => /\d/.test(c.note) && !/^[.,]?[A-Za-z]/.test(c.note))) {
    holes = all.map(({ note }) => {
      const m = /^\(?([+-]?)(\d+)(?:\+(\d+))?\)?$/.exec(note);
      if (!m) throw new Error(/^[+-]?\d+['"b]/.test(note) ? `"${note}" is a bent note, which this app can't hear yet.` : `I can't read "${note}". Use numbers like 4 for blow and -4 for draw.`);
      if (+m[2] < 1 || +m[2] > 10) throw new Error(`"${note}" is not a hole. Holes go from 1 to 10.`);
      if (m[3] && (+m[3] !== +m[2] + 1 || +m[3] > 10)) throw new Error(`"${note}" can't be played together. Use two holes side by side, like 4+5.`);
      return `${m[1] === '-' ? '-' : ''}${m[2]}${m[3] ? `+${m[3]}` : ''}`;
    });
  } else {
    const western = all.some((c) => /^[.,]?[CEFAB]/.test(c.note));
    ({ holes, changed } = fit(all.map(({ note }) => {
      const m = /^([.,]*)([A-Za-z])(#|b|\^)?(\d)?(['*]*)$/.exec(note), base = m && (western ? LETTERS[m[2]] : SARGAM[m[2]]);
      if (!m || base === undefined) throw new Error(`I can't read "${note}".`);
      const octave = m[4] ? +m[4] - 5 : m[5].length - m[1].length;
      return base! + (m[3] === 'b' ? -1 : m[3] ? 1 : 0) + 12 * octave;
    })));
  }
  let k = 0;
  const tabs = cells.flatMap((row) => {
    const out = row.map((c) => `${holes[k++]}:${c.beats}`), cut: string[] = [];
    while (out.length) cut.push(out.splice(0, out.length > 15 && out.length < 30 ? Math.ceil(out.length / 2) : 15).join(' '));
    return cut;
  });
  return { song: make('My songs', id, name, tabs), changed };
}
