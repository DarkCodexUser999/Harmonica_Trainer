import { detect, FRAME, loudest, spectrum, Steady, type Detection } from './detect';
import type { Model } from './model';

/** Listens to one microphone and turns it into steady hole detections. */
export class Listener {
  rate = 48000;
  level = 0;
  noiseRms = 0.002;
  hit: Detection | null = null;
  /** Something clearly louder than the room is making a tone. */
  sounding = false;
  calibrating = false;
  settings: MediaTrackSettings = {};
  /** Steps in when the detector goes blank. Null when there is no model file. */
  model: Model | null = null;
  onChunk: (x: Float32Array, now: number) => void = () => {};
  private ctx: AudioContext | null = null;
  private source: MediaStreamAudioSourceNode | null = null;
  private tap: AudioWorkletNode | null = null;
  private recent = new Float32Array(FRAME);
  private noise: Float32Array | null = null;
  private room: { frames: { mag: Float32Array; rms: number }[]; until: number } | null = null;
  private steady = new Steady();

  /** Safari only lets sound start from a click, so call this directly in the click. */
  wake() {
    this.ctx ??= new AudioContext();
    void this.ctx.resume();
    return this.ctx;
  }

  async connect(stream: MediaStream) {
    this.wake();
    const ctx = this.ctx!;
    if (!this.tap) {
      await ctx.audioWorklet.addModule('tap.js');
      this.tap = new AudioWorkletNode(ctx, 'tap', { numberOfOutputs: 1, channelCount: 1, channelCountMode: 'explicit' });
      this.tap.port.onmessage = (e: MessageEvent<Float32Array>) => this.take(e.data);
      // Its output is silent. Being connected keeps every browser calling it.
      this.tap.connect(ctx.destination);
      this.rate = ctx.sampleRate;
      // Safari pauses sound after a call or sleep.
      ctx.onstatechange = () => { if (ctx.state !== 'running') void ctx.resume(); };
    }
    this.source?.disconnect();
    this.source = ctx.createMediaStreamSource(stream);
    this.source.connect(this.tap);
    this.settings = stream.getAudioTracks()[0].getSettings();
    this.calibrate();
  }

  /** Learns the quiet room for a second and a half. */
  calibrate() {
    this.noise = null;
    this.calibrating = true;
    this.room = { frames: [], until: performance.now() + 1500 };
  }

  private take(x: Float32Array) {
    const now = performance.now();
    this.recent.copyWithin(0, x.length);
    this.recent.set(x, FRAME - x.length);
    let e = 0;
    for (const v of x) e += v * v;
    this.level = Math.sqrt(e / x.length);
    const mag = spectrum(this.recent);
    if (this.room) this.learn(mag, now);
    else {
      this.hit = this.steady.push(detect(mag, this.rate, this.noise) ?? this.model?.hear(mag, this.rate) ?? null, now);
      this.sounding = loudest(mag, this.rate, this.noise) > 0.006;
    }
    this.onChunk(x, now);
  }

  private learn(mag: Float32Array, now: number) {
    const r = this.room!;
    // Someone already playing must not become part of the "room".
    if (!detect(mag, this.rate)) r.frames.push({ mag, rms: this.level });
    if (now < r.until) return;
    // The quieter half is the room itself, even if a note slipped in.
    const quiet = r.frames.sort((a, b) => a.rms - b.rms).slice(0, Math.ceil(r.frames.length / 2));
    if (quiet.length > 5) {
      this.noise = quiet[0].mag.map((_, k) => quiet.reduce((s, q) => s + q.mag[k], 0) / quiet.length);
      this.noiseRms = quiet.reduce((s, q) => s + q.rms, 0) / quiet.length;
    }
    this.room = null;
    this.calibrating = false;
  }
}
