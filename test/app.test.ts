import { expect, test } from 'vitest';
import { unzipSync, zipSync } from 'fflate';
import { Lesson } from '../src/lesson';
import { SONGS } from '../src/songs';
import type { Hit } from '../src/harp';
(globalThis as { window?: unknown }).window ??= {};
const { agrees, ITEMS, majority, toPcm, wav } = await import('../src/recordings');
import { chord, tone } from './tones';

const hit = (h: number[], breath: 'blow' | 'draw'): Hit => ({ holes: h, breath });
test('a repeated note must be played again', () => {
  const l = new Lesson(SONGS.find((s) => s.id === 'ode')!);
  let t = 0; const play = (h: Hit | null, ms: number) => { for (let i = 0; i < ms; i += 20) l.push(h, (t += 20)); };
  play(hit([5], 'blow'), 2000); expect(l.i).toBe(1);
  play(null, 100); play(hit([5], 'blow'), 500); expect(l.i).toBe(2);
  play(hit([5, 6], 'draw'), 400); expect(l.i).toBe(2); expect([...l.retried]).toEqual([2]);
  play(hit([5], 'draw'), 500); expect(l.i).toBe(3);
});
test('shared G counts for hole 2 draw', () => {
  const l = new Lesson(SONGS.find((s) => s.id === 'low')!); l.jump(3);
  for (let t = 0; t < 1200; t += 20) l.push(hit([3], 'blow'), t);
  expect(l.i).toBe(4);
});
test('recording plan has 20 singles, 18 pairs, 3 room sounds', () => {
  expect(ITEMS.filter((i) => i.hit?.holes.length === 1).length).toBe(20);
  expect(ITEMS.filter((i) => i.hit?.holes.length === 2).length).toBe(18);
  expect(new Set(ITEMS.map((i) => i.id)).size).toBe(41);
});
test('a take is checked and written as a valid wav', () => {
  const x = tone(chord([1, 2], 'draw'), { n: 48000 });
  expect(agrees(majority(x, 48000), hit([1, 2], 'draw'))).toBe(true);
  expect(agrees(majority(x, 48000), hit([1], 'draw'))).toBe(false);
  const w = unzipSync(zipSync({ a: wav(toPcm(x), 48000) })).a;
  expect(new TextDecoder().decode(w.slice(0, 4))).toBe('RIFF'); expect(w.length).toBe(44 + 96000);
});
