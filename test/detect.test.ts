import { expect, test, describe } from 'vitest';
import { detect, spectrum, Steady } from '../src/detect';
import { isSharedG, type Breath, type Hit } from '../src/harp';
import { chord, rng, tone } from './tones';

const name = (h: Hit | null) => (h ? h.breath + h.holes.join('+') : 'none');
const same = (d: Hit | null, holes: number[], b: Breath) =>
  name(d) === name({ holes, breath: b }) || (!!d && isSharedG(d) && isSharedG({ holes, breath: b }));
const breaths: Breath[] = ['blow', 'draw'];

const variants = [44100, 48000].flatMap((sr) => [-35, 0, 35].flatMap((det) => [0.5, 0.9, 1.4].flatMap((tilt) => [0.35, 1].map((weak) => ({ sr, det, tilt, weak })))));
function rate(sizes: number, amps?: number[]) {
  let ok = 0, all = 0; const bad = new Set<string>();
  for (const b of breaths) for (let h = 1; h <= 11 - sizes; h++) variants.forEach((v, i) => {
    const holes = Array.from({ length: sizes }, (_, j) => h + j);
    const d = detect(spectrum(tone(chord(holes, b, v.det, amps), { ...v, seed: 11 + i * 31 + h })), v.sr);
    all++; if (same(d, holes, b)) ok++; else bad.add(`${b}${holes}→${name(d)}`);
  });
  console.log(`${sizes} hole(s) ${amps ?? ''}: ${ok}/${all}`, [...bad].slice(0, 12).join('  '));
  return ok / all;
}
describe('computer-made tones', () => {
  test('single holes', () => expect(rate(1)).toBeGreaterThan(0.97));
  test('two holes', () => expect(rate(2)).toBeGreaterThan(0.95));
  test('two holes, second one leaking', () => expect(rate(2, [1, 0.4])).toBeGreaterThan(0.9));
  test('three holes', () => expect(rate(3)).toBeGreaterThan(0.85));
});
describe('not a harmonica', () => {
  test('silence and hiss', () => {
    expect(detect(spectrum(new Float32Array(4096)), 48000)).toBeNull();
    let hits = 0; for (let s = 1; s < 60; s++) if (detect(spectrum(tone([], { noise: 0.2, seed: s * 97 })), 48000)) hits++;
    console.log('hiss false hits', hits, '/ 59'); expect(hits).toBeLessThan(3);
  });
  test('voice-like tones', () => {
    let hits = 0, all = 0; const r = rng(5);
    for (let f = 90; f < 235; f += 2.5) { all++; if (detect(spectrum(tone([{ f, a: 1 }], { tilt: 0.6 + r(), seed: Math.round(f * 10) })), 48000)) hits++; }
    console.log('voice false hits', hits, '/', all); expect(hits / all).toBeLessThan(0.05);
  });
  test('steady hum is removed by the room profile', () => {
    const hum = tone([{ f: 100, a: 1.5 }], { seed: 3 }), note = tone(chord([4], 'blow'), { seed: 4 });
    const noise = spectrum(hum), mix = note.map((v, i) => v + hum[i]);
    expect(name(detect(spectrum(mix), 48000, noise))).toBe('blow4');
  });
});
test('Steady ignores a one-frame flicker', () => {
  const s = new Steady(), d = { holes: [1], breath: 'blow' as const, fit: 1, cents: 0 };
  s.push(d, 0); expect(s.push(d, 70)).toBe(d); expect(s.push(null, 80)).toBe(d); expect(s.push(d, 100)).toBe(d);
  s.push(null, 120); expect(s.push(null, 240)).toBeNull();
});
