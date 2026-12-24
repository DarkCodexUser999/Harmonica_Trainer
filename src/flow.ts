import type { Hit } from './harp';
import { matches } from './lesson';
import type { Player } from './player';

const AHEAD = 3.2; // seconds of music shown above the harmonica
const INK = { blow: '#7cc4ff', draw: '#ff9f7d' };

/** Notes fall towards the hole they belong to, and reach it when it is time to play them. */
export class Flow {
  caught = new Set<number>();
  constructor(private canvas: HTMLCanvasElement, private player: Player) {}

  /** Marks the notes you play in time. A little early or late still counts. */
  hear(hit: Hit | null) {
    const t = this.player.now;
    if (t === null || !hit) return;
    const heard = t - 0.12; // the listener needs a moment to be sure
    this.player.notes.forEach((n, i) => {
      const a = this.player.starts[i], b = a + n.beats * this.player.beat;
      if (heard > a - 0.15 && heard < b + 0.1 && matches(hit, n)) this.caught.add(i);
    });
  }

  draw() {
    const { canvas, player } = this, t = player.now, g = canvas.getContext('2d')!;
    const w = canvas.clientWidth, h = canvas.clientHeight, dpr = devicePixelRatio || 1;
    if (canvas.width !== Math.round(w * dpr) || canvas.height !== Math.round(h * dpr)) { canvas.width = Math.round(w * dpr); canvas.height = Math.round(h * dpr); }
    g.setTransform(dpr, 0, 0, dpr, 0, 0);
    g.clearRect(0, 0, w, h);
    // The same columns as the holes of the harmonica below.
    const cell = (w - 24 - 9 * 7) / 10, x = (hole: number) => 12 + (hole - 1) * (cell + 7), perSec = h / AHEAD;
    g.fillStyle = '#242127';
    for (let i = 1; i <= 10; i++) g.fillRect(x(i) + cell / 2 - 0.5, 0, 1, h);
    if (t === null) return;
    g.textAlign = 'center'; g.textBaseline = 'middle';
    player.notes.forEach((n, i) => {
      const a = player.starts[i], b = a + n.beats * player.beat, bottom = h - (a - t) * perSec, top = h - (b - t) * perSec + 4;
      if (top > h || bottom < 0) return;
      const left = x(n.holes[0]), wide = x(n.holes.at(-1)!) + cell - left, now = t >= a, got = this.caught.has(i);
      g.globalAlpha = now || got ? 1 : 0.82;
      g.fillStyle = got ? '#6fc48d' : INK[n.breath];
      g.beginPath(); g.roundRect(left, top, wide, bottom - top, Math.min(10, (bottom - top) / 2)); g.fill();
      if (bottom - top > 17) {
        g.fillStyle = '#151316'; g.font = "600 15px 'Outfit Variable', system-ui, sans-serif";
        g.fillText(`${n.holes.join(' + ')} ${n.breath === 'blow' ? 'out' : 'in'}`, left + wide / 2, Math.min(bottom - 10, h - 10));
      }
    });
    g.globalAlpha = 1;
  }
}
