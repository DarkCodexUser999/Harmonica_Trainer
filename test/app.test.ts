import { describe, expect, test } from 'vitest';
import { unzipSync, zipSync } from 'fflate';
import { Coach, slip } from '../src/coach';
import { Lesson } from '../src/lesson';
import { Model, type Weights } from '../src/model';
import { PATH } from '../src/practice';
import { make, parseSong, SONGS, tricky } from '../src/songs';
import { LAYOUT } from '../src/harp';
import type { Hit } from '../src/harp';
(globalThis as { window?: unknown }).window ??= {};
const { ITEMS, sequence, toPcm, wav } = await import('../src/recordings');
const { Recorder } = await import('../src/recorder');
import type { Meta, Take } from '../src/recordings';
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
  const l = new Lesson(make('Songs', 'g', 'g', ['1 -2'])); l.jump(1);
  for (let t = 0; t < 1200; t += 20) l.push(hit([3], 'blow'), t);
  expect(l.i).toBe(2);
});
test('recording plan has 20 singles, 18 pairs, 3 room sounds', () => {
  expect(ITEMS.filter((i) => i.hit?.holes.length === 1).length).toBe(20);
  expect(ITEMS.filter((i) => i.hit?.holes.length === 2).length).toBe(18);
  expect(new Set(ITEMS.map((i) => i.id)).size).toBe(41);
});
test('a take is written as a valid wav', () => {
  const w = unzipSync(zipSync({ a: wav(toPcm(tone(chord([1, 2], 'draw'), { n: 48000 })), 48000) })).a;
  expect(new TextDecoder().decode(w.slice(0, 4))).toBe('RIFF'); expect(w.length).toBe(44 + 96000);
});

describe('note test', () => {
  const setup = () => {
    const saved: Take[] = [], missed: string[] = [];
    const listener = { rate: 48000, hit: null as Hit | null, sounding: false, settings: {} };
    const store = { takes: new Map<string, Meta>(), fail: false, put: async (t: Take) => { if (store.fail) throw new Error('disk'); saved.push(t); store.takes.set(t.file, t); }, miss: (item: string, heard: string) => { missed.push(`${item} ${heard}`); } };
    const r = new Recorder(listener as never, store, '2026-01-01');
    let t = performance.now();
    const play = async (h: Hit | null, ms: number, sounding = !!h) => { listener.hit = h as never; listener.sounding = sounding; for (let i = 0; i < ms; i += 20) { r.chunk(new Float32Array(960), (t += 20)); await Promise.resolve(); await Promise.resolve(); await Promise.resolve(); } };
    r.open();
    return { r, saved, missed, store, play };
  };
  const want = (r: InstanceType<typeof Recorder>) => r.item.id;
  test('waits as long as it takes, then moves on by itself when the note is right', async () => {
    const { r, saved, play } = setup();
    await play(null, 20000); expect(want(r)).toBe('blow_1'); expect(r.phase).toBe('listening');
    await play(hit([1], 'blow'), 1300); expect(r.phase).toBe('right'); expect(saved.length).toBe(1);
    expect(saved[0].pcm.length / 48000).toBeGreaterThan(1.1);
    await play(null, 1200); expect(want(r)).toBe('draw_1');
  });
  test('asks again after a wrong note, once per try, and still accepts the right one', async () => {
    const { r, saved, missed, play } = setup();
    await play(null, 100); await play(hit([2, 3], 'blow'), 3000);
    expect(r.wrong?.holes).toEqual([2, 3]); expect(r.tries).toBe(1); expect(missed).toEqual(['blow_1 blow_2-3']); expect(saved.length).toBe(0);
    await play(null, 300); expect(r.wrong).not.toBeNull();
    await play(hit([1], 'blow'), 1300); expect(saved[0].tries).toBe(2);
  });
  test('a short slip or wobble does not count against you', async () => {
    const { r, play } = setup();
    await play(null, 100); await play(hit([2], 'blow'), 400); expect(r.wrong).toBeNull();
    await play(hit([1], 'blow'), 600); await play(null, 120); await play(hit([1], 'blow'), 560); expect(r.phase).toBe('right');
  });
  test('2 breathing in and 3 blowing out are the same note, so neither gets stuck', async () => {
    const { r, play } = setup();
    r.move(3); expect(want(r)).toBe('draw_2'); await play(null, 100);
    await play(hit([3], 'blow'), 1300 + 1000 + 1500); expect(want(r)).toBe('blow_3'); // still holding does not pass hole 3
    expect(r.phase).toBe('listening'); await play(null, 100); await play(hit([2], 'draw'), 1300); expect(r.phase).toBe('right');
  });
  test('Next always works and keeps the sound that was missed', async () => {
    const { r, missed, play } = setup();
    await play(null, 1500, true); expect(r.unclear).toBe(true);
    r.move(1); expect(want(r)).toBe('draw_1'); expect(missed).toEqual(['blow_1 skipped']);
  });
  test('a drive that is unplugged keeps the take until it can be saved', async () => {
    const { r, saved, store, play } = setup();
    store.fail = true; await play(null, 100); await play(hit([1], 'blow'), 1300); expect(r.phase).toBe('unsaved');
    store.fail = false; await r.retrySave(); expect(saved.length).toBe(1); expect(r.phase).toBe('right');
  });
  test('a new round starts at the first note and keeps the earlier rounds', async () => {
    const { r, store, saved, play } = setup();
    for (const x of sequence(3)) { const file = `2026-01-01/${x.item.id}_take${x.take}.wav`; store.takes.set(file, { file, session: '2026-01-01', take: x.take } as Meta); }
    r.open(); expect(r.phase).toBe('done'); expect(r.rounds).toBe(3);
    r.newRound(); expect([want(r), r.slot.take, r.phase]).toEqual(['blow_1', 4, 'listening']);
    await play(null, 100); await play(hit([1], 'blow'), 1300);
    expect(saved.map((t) => t.file)).toEqual(['2026-01-01/blow_1_take4.wav']); expect(store.takes.size).toBe(124);
    r.open(); expect([want(r), r.slot.take]).toEqual(['draw_1', 4]); // carries on after a break
  });
  test('every take in the plan has its own place', () => {
    expect(sequence(1).length).toBe(41); expect(sequence(3).length).toBe(123); expect(sequence(3).slice(0, 20).every((s) => s.item.hit?.holes.length === 1 && s.take === 1)).toBe(true);
  });
});

describe('songs', () => {
  const NAMES = ['C', 'C#', 'D', 'D#', 'E', 'F', 'F#', 'G', 'G#', 'A', 'A#', 'B'];
  const spell = (id: string) => [...SONGS, ...PATH].find((s) => s.id === id)!.notes.map((n) => NAMES[LAYOUT[n.breath][n.holes.at(-1)! - 1] % 12]).join('');
  test('the holes play the right tunes', () => {
    expect(spell('mary')).toBe('EDCDEEE' + 'DDDEGG' + 'EDCDEEEE' + 'DDEDC');
    expect(spell('twinkle')).toBe('CCGGAAG' + 'FFEEDDC' + 'GGFFEED' + 'GGFFEED' + 'CCGGAAG' + 'FFEEDDC');
    expect(spell('ode')).toBe('EEFGGFEDCCDEEDD' + 'EEFGGFEDCCDEDCC' + 'DDECDEFEC' + 'DEFEDCDG' + 'EEFGGFEDCCDEDCC');
    expect(spell('jingle')).toBe('EEEEEEEGCDE' + 'FFFFFEEEE' + 'EDDEDG' + 'EEEEEEEGCDE' + 'FFFFFEEEE' + 'GGFDC');
    expect(spell('saints')).toBe('CEFG' + 'CEFG' + 'CEFGECED' + 'EEDCCEGGF' + 'EFGECDC');
    expect(spell('frere')).toBe('CDECCDEC' + 'EFGEFG' + 'GAGFECGAGFEC' + 'CGCCGC');
    expect(spell('london')).toBe('GAGFEFG' + 'DEFEFG' + 'GAGFEFG' + 'DGEC');
    expect(spell('susanna')).toBe('CDEGGAGECDEEDCD' + 'CDEGGAGECDEEDDC' + 'CDEGGAGECDEEDCD' + 'CDEGGAGECDEEDDC' + 'FFAAAGGECD' + 'CDEGGAGECDEEDDC');
    expect(spell('yankee')).toBe('CCDECEDG' + 'CCDECBG' + 'CCDEFEDC' + 'BGABCC' + 'ABAGABC' + 'GAGFEFG' + 'ABAGABCA' + 'GCBDCC');
    expect(spell('jingle-all')).toBe('GEDCGGG' + 'GEDCA' + 'AFEDB' + 'GGFDE' + 'GEDCG' + 'GEDCA' + 'AFEDGGGG' + 'AGFDC' + 'EEEEEEEGCDE' + 'FFFFFEEEE' + 'EDDEDG' + 'EEEEEEEGCDE' + 'FFFFFEEEE' + 'GGFDC');
    expect(spell('silent')).toBe('GAGEGAGE' + 'DDBCCG' + 'AACBAGAGE' + 'AACBAGAGE' + 'DDFDBCE' + 'CGEGFDC');
    expect(spell('b-tune')).toBe('EDC' + 'EDC' + 'CCCCDDDD' + 'EDC');
    expect(spell('b-scale')).toBe('CDEFGABC' + 'CBAGFEDC');
    expect(spell('i-zigzag')).toBe('CEDFEGFAGBAC' + 'CABGAFGEFDEC');
    expect(spell('i-time')).toBe('GEEFDD' + 'CDEFGGG' + 'GEEFDD' + 'CEGGE' + 'DDDDDEF' + 'EEEEEFG' + 'GEEFDD' + 'CEGGE');
    expect(spell('a-second')).toBe('GBCDEFG' + 'GFEDCBG');
    expect(spell('a-double')).toBe('EEFGGFED' + 'CCDEEDD');
    expect(spell('birthday')).toBe('GGAGCB' + 'GGAGDC' + 'GGGECBA' + 'FFECDC');
  });
  test('every line fits on one row, and whole songs fill whole bars', () => {
    for (const s of [...SONGS, ...PATH]) s.lines.forEach((from, i) => expect((s.lines[i + 1] ?? s.notes.length) - from).toBeLessThanOrEqual(15));
    for (const [id, bar] of [['mary', 4], ['ode', 4], ['jingle', 4], ['twinkle', 4], ['frere', 4], ['birthday', 3], ['london', 4], ['susanna', 4], ['yankee', 4], ['jingle-all', 4], ['silent', 3], ['saints', 4]] as const)
      expect(SONGS.find((s) => s.id === id)!.notes.reduce((n, x) => n + x.beats, 0) % bar, id).toBe(0);
  });
  test('my tricky notes come from the ones that took more tries', () => {
    const take = (item: string, tries: number) => ({ file: item, session: '', item, take: 1, rate: 48000, heard: '', agreed: true, tries });
    expect(tricky([take('blow_1', 1), take('blow_2-3', 4)])).toBeNull();
    const s = tricky([take('draw_5', 2), take('draw_5', 2), take('blow_8', 2), take('blow_1', 1)])!;
    expect(s.notes.slice(0, 4).map((n) => (n.breath === 'draw' ? -n.holes[0] : n.holes[0]))).toEqual([-5, 8, -5, 8]); expect(s.notes.length).toBe(12);
  });
});

describe('added songs', () => {
  const holes = (t: string) => parseSong('x', 'x', t).song.notes.map((n) => (n.breath === 'draw' ? -1 : 1) * n.holes[0]);
  test('hole numbers, with lengths and brackets', () => {
    const { song } = parseSong('x', 'x', '4 -4:2 (5)\n+6');
    expect(song.notes.map((n) => [n.holes[0], n.breath, n.beats])).toEqual([[4, 'blow', 1], [4, 'draw', 2], [5, 'blow', 1], [6, 'blow', 1]]);
    expect(song.lines).toEqual([0, 3]);
  });
  test('sargam and letters land on the middle holes, with no bends', () => {
    expect(holes('S R G M P D N S\'')).toEqual([4, -4, 5, -5, 6, -6, -7, 7]);
    expect(holes('C4 D4 E4 F4 G4 A4 B4 C5')).toEqual([4, -4, 5, -5, 6, -6, -7, 7]);
  });
  test('a tune in another key moves to where the harmonica has the notes', () => {
    const r = parseSong('x', 'x', 'D E F# G A B C#5');
    expect(r.changed).toBe(0);
  });
  test('says which notes were changed or cannot be read', () => {
    expect(parseSong('x', 'x', 'C C# D D# E F F# G').changed).toBeGreaterThan(0);
    for (const [t, why] of [["4 -3'", /bent/], ['4 11', /not a hole/], ['4+6', /side by side/], ['4 hello', /can't read/], ['4:99', /length/], ['  ', /at least one/]] as const) expect(() => parseSong('x', 'x', t)).toThrow(why);
  });
  test('long rows are cut to fit the screen', () => {
    const { song } = parseSong('x', 'x', Array(40).fill('4').join(' '));
    expect(song.notes.length).toBe(40);
    song.lines.forEach((a, i) => expect((song.lines[i + 1] ?? 40) - a).toBeLessThanOrEqual(15));
  });
});

describe('practice path', () => {
  test('three levels in order, each step with its own name and only holes that sit side by side', () => {
    expect(PATH.map((p) => p.label.split(' ')[0]).filter((l, i, a) => l !== a[i - 1])).toEqual(['Beginner', 'Intermediate', 'Advanced']);
    expect(new Set(PATH.map((p) => p.id)).size).toBe(PATH.length);
    for (const n of PATH.flatMap((p) => p.notes)) { expect(n.holes.every((h, i) => h >= 1 && h <= 10 && (!i || h === n.holes[i - 1] + 1))).toBe(true); }
  });
  test('two holes together must both sound', () => {
    const l = new Lesson(PATH.find((p) => p.id === 'i-pairs')!);
    for (let t = 0; t < 1000; t += 20) l.push(hit([1], 'blow'), t); expect(l.i).toBe(0);
    for (let t = 1000; t < 1800; t += 20) l.push(hit([1, 2], 'blow'), t); expect(l.i).toBe(1);
  });
  test('jumping over notes does not count as finishing', () => {
    const l = new Lesson(PATH[0]); l.jump(3); expect(l.skipped).toBe(true); l.jump(0); expect(l.skipped).toBe(false);
  });
});

describe('coach', () => {
  const four = make('Songs', 'x', 'x', ['4 -4 4+5']).notes;
  const run = () => {
    const c = new Coach(); let t = 0;
    return { c, play: (h: Hit | null, ms: number, n = four[0], at = 0) => { for (let i = 0; i < ms; i += 20) c.push(h, n, at, (t += 20), 1000); return c.words; } };
  };
  test('knows each kind of mistake', () => {
    const at = (h: Hit, i = 0) => slip(h, four[i]);
    expect([at(hit([4], 'blow')), at(hit([4], 'draw')), at(hit([5], 'blow')), at(hit([3], 'blow')), at(hit([4, 5], 'blow')), at(hit([4], 'blow'), 2)]).toEqual([null, 'breath', 'left', 'right', 'wide', 'narrow']);
  });
  test('says what to change, then says it another way', () => {
    const { play } = run();
    expect(play(hit([5], 'blow'), 300)).toBe(''); expect(play(hit([5], 'blow'), 100)).toContain('too far right');
    play(null, 200); expect(play(hit([5], 'blow'), 500)).toContain('Still too far right');
  });
  test('a note let go too early, and a long silence', () => {
    const { play } = run();
    play(hit([4], 'blow'), 400); expect(play(null, 100)).toContain('hold it longer'); expect(play(null, 9000)).toContain('Find hole 4');
  });
  test('plays the note after three tries, and sums up at the end', () => {
    const { c, play } = run();
    expect(c.report).toContain('clean');
    for (let i = 0; i < 3; i++) { play(hit([4, 5], 'blow'), 500); play(null, 200); }
    expect(c.demo).toBe(four[0]); expect(c.report).toContain('neighbouring hole (3 times)'); expect(c.hard).toEqual([four[0]]);
  });
});
test('the model only speaks when it is sure', () => {
  const outputs = ['blow', 'draw'].flatMap((b) => Array.from({ length: 10 }, (_, i) => `${b[0]}${i + 1}`)).filter((o) => o !== 'd2').map((o) => (o === 'b3' ? 'b3/d2' : o));
  const zero = Array(116).fill(0), w: Weights = { mean: zero, scale: zero.map(() => 1), w1: zero.map(() => [0]), b1: [0], w2: [Array(19).fill(0)], b2: outputs.map((o) => (o === 'b1' ? 5 : -5)), outputs };
  const quiet = new Float32Array(4096);
  expect(new Model(w).hear(quiet, 48000)).toMatchObject({ holes: [1], breath: 'blow', guess: true });
  w.b2[1] = 1; expect(new Model(w).hear(quiet, 48000)).toBeNull(); // not sure about hole 2
  w.b2[1] = -5; w.b2[8] = 5; expect(new Model(w).hear(quiet, 48000)).toBeNull(); // no mouth covers 1 and 9
});
