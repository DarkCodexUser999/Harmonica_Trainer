import { zipSync, strToU8 } from 'fflate';
import { isSharedG, sameHit, type Breath, type Hit } from './harp';

export interface Item { id: string; hit: Hit | null; title: string; tip: string }
/** The most rounds in one day. The helper only accepts one digit in a file name. */
export const MAX_ROUNDS = 9;

const breaths: Breath[] = ['blow', 'draw'];
export const ITEMS: Item[] = [
  { id: 'room_quiet', hit: null, title: 'Quiet room', tip: 'Stay silent. No harmonica.' },
  { id: 'room_talking', hit: null, title: 'Talking', tip: 'Say anything in your normal voice.' },
  { id: 'room_handling', hit: null, title: 'Handling noise', tip: 'Move the harmonica in your hands and breathe near the mic, without playing.' },
  ...[1, 2].flatMap((size) => Array.from({ length: 11 - size }, (_, i) => i + 1).flatMap((h) => breaths.map((breath): Item => {
    const holes = size === 1 ? [h] : [h, h + 1];
    return {
      id: `${breath}_${holes.join('-')}`, hit: { holes, breath }, title: '',
      tip: '',
    };
  }))),
];

/** A round is single notes, then two holes together, then room sounds. */
export const PARTS = ['Single notes', 'Two holes together', 'Room sounds'];
const partOf = (i: Item) => (!i.hit ? 2 : i.hit.holes.length - 1);
export const sequence = (rounds: number) => Array.from({ length: rounds }, (_, t) => [0, 1, 2].flatMap((p) =>
  ITEMS.filter((i) => partOf(i) === p).map((item) => ({ item, take: t + 1, kind: PARTS[p], part: `${t}.${p}` })))).flat();

export interface Meta { file: string; session: string; item: string; take: number; rate: number; heard: string; agreed: boolean; tries?: number; noiseSuppression?: boolean; echoCancellation?: boolean | string }
export interface Take extends Meta { pcm: Int16Array }
export const takeFile = (session: string, item: string, take: number) => `${session}/${item}_take${take}.wav`;
export const hitName = (h: Hit | null) => (h ? `${h.breath}_${h.holes.join('-')}` : 'none');

export const agrees = (heard: Hit | null, want: Hit | null) =>
  want === null || sameHit(heard, want) || (!!heard && isSharedG(heard) && isSharedG(want));

export const toPcm = (x: Float32Array) => Int16Array.from(x, (v) => Math.max(-1, Math.min(1, v)) * 32767);

export function wav(pcm: Int16Array, rate: number): Uint8Array {
  const out = new Uint8Array(44 + pcm.length * 2), v = new DataView(out.buffer);
  const text = (at: number, s: string) => out.set(strToU8(s), at);
  text(0, 'RIFF'); v.setUint32(4, 36 + pcm.length * 2, true); text(8, 'WAVEfmt ');
  v.setUint32(16, 16, true); v.setUint16(20, 1, true); v.setUint16(22, 1, true);
  v.setUint32(24, rate, true); v.setUint32(28, rate * 2, true); v.setUint16(32, 2, true); v.setUint16(34, 16, true);
  text(36, 'data'); v.setUint32(40, pcm.length * 2, true);
  pcm.forEach((s, i) => v.setInt16(44 + i * 2, s, true));
  return out;
}

export const labelsJson = (takes: Meta[]) =>
  strToU8(JSON.stringify({ harmonica: '10-hole diatonic, C', takes }, null, 1));

const LABELS = 'labels.json', ZIP = 'harmonica-recordings.zip';

/** Sends every take straight to the helper, which writes it beside the app. Nothing is kept in the browser. */
export class Store {
  takes = new Map<string, Meta>();
  /** False when the page was opened without the helper, so nothing can be saved. */
  ready = false;

  async load() {
    try {
      const r = await fetch(`recordings/${LABELS}`);
      if (!r.ok && r.status !== 404) throw new Error(String(r.status));
      const list = r.ok ? ((await r.json()) as { takes: Meta[] }).takes : [];
      this.takes = new Map(list.map((m) => [m.file, m]));
      this.ready = true;
    } catch { this.ready = false; }
    return this.ready;
  }
  private async write(path: string, data: Uint8Array) {
    const r = await fetch(`recordings/${path}`, { method: 'PUT', body: data as Uint8Array<ArrayBuffer> });
    if (!r.ok) throw new Error(`not saved (${r.status})`);
  }
  /** Throws when the drive is unplugged or full, so the take is not counted as saved. */
  async put({ pcm, ...meta }: Take) {
    const next = new Map(this.takes).set(meta.file, meta);
    await this.write(meta.file, wav(pcm, meta.rate));
    await this.write(LABELS, labelsJson([...next.values()]));
    this.takes = next;
  }
  /** Keeps the sound of a missed or skipped note so it can be checked later. Losing one does not matter. */
  miss(item: string, heard: string, pcm: Int16Array, rate: number) {
    const d = new Date(), two = (n: number) => String(n).padStart(2, '0');
    const when = `${d.getFullYear()}-${two(d.getMonth() + 1)}-${two(d.getDate())}_${two(d.getHours())}${two(d.getMinutes())}${two(d.getSeconds())}`;
    void this.write(`misses/${when}_wanted_${item}_heard_${heard}.wav`, wav(pcm, rate)).catch(() => {});
  }
  /** One file to share, saved in the same folder. */
  async zip() {
    const files: Record<string, Uint8Array> = { [LABELS]: labelsJson([...this.takes.values()]) };
    for (const path of this.takes.keys()) {
      const r = await fetch(`recordings/${path}`);
      if (!r.ok) throw new Error(`missing ${path}`);
      files[path] = new Uint8Array(await r.arrayBuffer());
    }
    await this.write(ZIP, zipSync(files, { level: 0 }));
  }
}
