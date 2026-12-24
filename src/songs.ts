import type { Breath } from './harp';
export interface Note { hole: number; breath: Breath }
export interface Song { id: string; name: string; holdMs: number; holdWords: string; notes: Note[] }

/** "5 -4" means hole 5 blow, then hole 4 draw. */
const line = (tab: string): Note[] =>
  tab.split(' ').map((t) => ({ hole: Math.abs(+t), breath: t.startsWith('-') ? 'draw' : 'blow' }));

const practice = { holdMs: 1000, holdWords: '1 second' };
const song = { holdMs: 350, holdWords: 'a moment' };
export const SONGS: Song[] = [
  { id: 'hole1', name: 'Practice: hole 1', ...practice, notes: line('1 1 1 1 1 -1 -1 -1 -1 -1') },
  { id: 'low', name: 'Practice: holes 1 to 4', ...practice, notes: line('1 -1 2 -2 3 -3 4 -4') },
  { id: 'mid', name: 'Practice: holes 4 to 6', ...practice, notes: line('4 -4 5 -5 6 -6 6 -5 5 -4 4') },
  { id: 'ode', name: 'Ode to Joy, first line', ...song, notes: line('5 5 -5 6 6 -5 5 -4 4 4 -4 5 5 -4 -4') },
];
