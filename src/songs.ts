import type { Breath } from './harp';
import type { Meta } from './recordings';
export interface Note { hole: number; breath: Breath; beats: number }
export interface Song { id: string; name: string; kind: 'Practice' | 'Songs'; holdMs: number; holdWords: string; notes: Note[]; /** Where each line starts. */ lines: number[] }

/** "5 -4:2" means hole 5 blow for one beat, then hole 4 draw for two. */
const read = (tab: string): Note[] => tab.split(' ').map((t) => {
  const [hole, beats = '1'] = t.split(':');
  return { hole: Math.abs(+hole), breath: hole.startsWith('-') ? 'draw' : 'blow', beats: +beats };
});
const make = (kind: Song['kind'], id: string, name: string, tabs: string[]): Song => {
  const lines: number[] = [], notes: Note[] = [];
  for (const t of tabs) { lines.push(notes.length); notes.push(...read(t)); }
  return { id, name, kind, notes, lines, ...(kind === 'Practice' ? { holdMs: 1000, holdWords: '1 second' } : { holdMs: 350, holdWords: 'a moment' }) };
};

const odeEnd = '5 5 -5 6 6 -5 5 -4 4 4 -4 5 -4:1.5 4:.5 4:2';
const twinkle = ['4 4 6 6 -6 -6 6:2', '-5 -5 5 5 -4 -4 4:2'];
const jingle = '5 5 5:2 5 5 5:2 5 6 4:1.5 -4:.5 5:4';
/** Every tune here is old enough to be free for anyone to use. */
export const SONGS: Song[] = [
  make('Practice', 'hole1', 'Hole 1', ['1 1 1 1 1 -1 -1 -1 -1 -1']),
  make('Practice', 'low', 'Holes 1 to 4', ['1 -1 2 -2 3 -3 4 -4']),
  make('Practice', 'mid', 'Holes 4 to 6', ['4 -4 5 -5 6 -6 6 -5 5 -4 4']),
  make('Practice', 'high', 'Holes 7 to 10', ['7 -7 8 -8 9 -9 10 -10']),
  make('Songs', 'mary', 'Mary Had a Little Lamb', ['5 -4 4 -4 5 5 5:2', '-4 -4 -4:2 5 6 6:2', '5 -4 4 -4 5 5 5 5', '-4 -4 5 -4 4:4']),
  make('Songs', 'ode', 'Ode to Joy', ['5 5 -5 6 6 -5 5 -4 4 4 -4 5 5:1.5 -4:.5 -4:2', odeEnd, '-4 -4 5 4 -4 5:.5 -5:.5 5 4', '-4 5:.5 -5:.5 5 -4 4 -4 3:2', odeEnd]),
  make('Songs', 'jingle', 'Jingle Bells', [jingle, '-5 -5 -5:1.5 -5:.5 -5 5 5 5:.5 5:.5', '5 -4 -4 5 -4:2 6:2', jingle, '-5 -5 -5:1.5 -5:.5 -5 5 5 5:.5 5:.5', '6 6 -5 -4 4:4']),
  make('Songs', 'twinkle', 'Twinkle Twinkle', [...twinkle, '6 6 -5 -5 5 5 -4:2', '6 6 -5 -5 5 5 -4:2', ...twinkle]),
  make('Songs', 'saints', 'When the Saints', ['4 5 -5 6:5', '4 5 -5 6:5', '4 5 -5 6:2 5:2 4:2 5:2 -4:5', '5 5 -4 4:3 4 5:2 6:2 6 -5:5', '5 -5 6:2 5:2 4:2 -4:2 4:5']),
  make('Songs', 'frere', 'Frère Jacques', ['4 -4 5 4 4 -4 5 4', '5 -5 6:2 5 -5 6:2', '6:.5 -6:.5 6:.5 -5:.5 5 4 6:.5 -6:.5 6:.5 -5:.5 5 4', '4 3 4:2 4 3 4:2']),
  make('Songs', 'birthday', 'Happy Birthday', ['6:.75 6:.25 -6 6 7 -7:2', '6:.75 6:.25 -6 6 -8 7:2', '6:.75 6:.25 9 8 7 -7 -6', '-9:.75 -9:.25 8 7 -8 7:2']),
];

/** A practice made from the single notes that took more than one try in Test my notes. */
export function tricky(takes: Iterable<Meta>): Song | null {
  const score = new Map<string, number>();
  for (const t of takes) {
    const m = /^(blow|draw)_(\d+)$/.exec(t.item), extra = (t.tries ?? 1) - 1;
    if (m && extra > 0) { const k = (m[1] === 'draw' ? '-' : '') + m[2]; score.set(k, (score.get(k) ?? 0) + extra); }
  }
  const worst = [...score].sort((a, b) => b[1] - a[1]).slice(0, 4).map(([k]) => k);
  if (!worst.length) return null;
  return make('Practice', 'tricky', 'My tricky notes', [Array(Math.ceil(12 / worst.length)).fill(worst.join(' ')).join(' ').split(' ').slice(0, 12).join(' ')]);
}
