export type Breath = 'blow' | 'draw';
export interface Hit { holes: number[]; breath: Breath }

/** Standard 10-hole diatonic in C, as MIDI note numbers (C4 = 60). */
export const LAYOUT: Record<Breath, number[]> = {
  blow: [60, 64, 67, 72, 76, 79, 84, 88, 91, 96],
  draw: [62, 67, 71, 74, 77, 81, 83, 86, 89, 93],
};

export const hz = (midi: number) => 440 * 2 ** ((midi - 69) / 12);
export const holeHz = (hole: number, breath: Breath) => hz(LAYOUT[breath][hole - 1]);
export const sameHit = (a: Hit | null, b: Hit | null) =>
  a === b || (!!a && !!b && a.breath === b.breath && a.holes.join() === b.holes.join());

/** Hole 2 draw and hole 3 blow are both G4, so sound alone cannot separate them. */
export const isSharedG = (h: Hit) =>
  h.holes.length === 1 && ((h.breath === 'draw' && h.holes[0] === 2) || (h.breath === 'blow' && h.holes[0] === 3));
export const SHARED_G: Hit[] = [{ holes: [2], breath: 'draw' }, { holes: [3], breath: 'blow' }];

export const breathWord = { blow: 'Blow out', draw: 'Breathe in' } as const;
