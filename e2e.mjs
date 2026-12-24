// Plays the whole app in Chrome with a pretend microphone and the real helper.
import { chromium } from 'playwright-core';
import { build } from 'vite';
import { spawn } from 'node:child_process';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';

const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'harp-e2e-')), home = path.join(dir, 'drive'), shots = process.env.SHOTS ?? dir;
fs.mkdirSync(home); fs.mkdirSync(shots, { recursive: true });
await build({ logLevel: 'silent', build: { lib: { entry: 'test/tones.ts', formats: ['es'], fileName: 't' }, outDir: dir + '/t', emptyOutDir: true }, configFile: false });
const { tone, chord } = await import(dir + '/t/t.js');
const sr = 48000, S = (s, n) => [s, n];
function mic(name, script) {
  const pcm = Int16Array.from(script.flatMap(([s, n]) => [...tone(n ? chord(...n) : [], { n: Math.round(s * sr), noise: 0.002 })]), (v) => Math.max(-1, Math.min(1, v * 0.8)) * 32767);
  const h = Buffer.alloc(44); h.write('RIFF', 0); h.writeUInt32LE(36 + pcm.length * 2, 4); h.write('WAVEfmt ', 8); h.writeUInt32LE(16, 16); h.writeUInt16LE(1, 20); h.writeUInt16LE(1, 22); h.writeUInt32LE(sr, 24); h.writeUInt32LE(sr * 2, 28); h.writeUInt16LE(2, 32); h.writeUInt16LE(16, 34); h.write('data', 36); h.writeUInt32LE(pcm.length * 2, 40);
  fs.writeFileSync(`${dir}/${name}.wav`, Buffer.concat([h, Buffer.from(pcm.buffer)])); return `${dir}/${name}.wav`;
}
const PORT = 4792, url = `http://localhost:${PORT}/`;
const helper = spawn('node', ['release/Harmonica Trainer/app/helper.mjs'], { env: { ...process.env, HARMONICA_PORT: PORT, HARMONICA_HOME: home, HARMONICA_NO_OPEN: '1' }, stdio: ['ignore', 'pipe', 'inherit'] });
await new Promise((ok) => helper.stdout.once('data', ok));
const problems = [];
async function open(wav) {
  const b = await chromium.launch({ executablePath: process.env.CHROME ?? '/usr/bin/google-chrome', args: ['--use-fake-device-for-media-stream', '--use-fake-ui-for-media-stream', `--use-file-for-fake-audio-capture=${wav}`] });
  const p = await (await b.newContext({ viewport: { width: 1440, height: 790 } })).newPage();
  p.on('pageerror', (e) => problems.push(e.message));
  p.on('request', (r) => { if (!r.url().startsWith(url) && !r.url().startsWith('data:')) problems.push('left this Mac: ' + r.url()); });
  await p.goto(url); await p.click('#startBtn');
  return [b, p];
}
const text = (p, s) => p.textContent(s);
async function lesson() {
  const [b, p] = await open(mic('play', [S(3.2), S(1.4, [[1], 'blow']), S(0.4), S(1.2, [[2, 3], 'blow']), S(0.4), S(1.2, [[1], 'draw']), S(0.4), S(1.4, [[1], 'blow']), S(3)]) + '%noloop');
  const seen = [], end = Date.now() + 13500;
  while (Date.now() < end) { const s = await text(p, '#card strong'); if (s !== seen.at(-1)) { seen.push(s); if (s.includes('2 + 3')) await p.screenshot({ path: `${shots}/play.png` }); } await p.waitForTimeout(25); }
  console.log('lesson heard:', seen.join(' > '));
  for (const s of ['Heard: hole 1, blow', 'Heard: holes 2 + 3, blow', 'Heard: hole 1, draw']) assert(seen.includes(s), s);
  assert(await p.evaluate(() => document.documentElement.scrollHeight <= innerHeight), 'fits the window');
  await b.close();
}
async function recorder() {
  const [b, p] = await open(mic('takes', [S(3), ...Array.from({ length: 14 }, () => [S(1.2), S(3, [[1], 'blow'])]).flat()]));
  await p.waitForTimeout(2200); await p.click('#toRecord'); await p.waitForTimeout(200);
  for (let i = 0; i < 3; i++) await p.click('[data-act=next]');
  const wait = (fn, arg) => p.waitForFunction(fn, arg, { timeout: 30000 });
  await p.click('[data-act=start]');
  await wait(() => document.querySelector('#recNow').textContent.includes('3 of 123 done'));
  await wait(() => document.querySelector('#recMsg').textContent.startsWith('That sounded like hole 1, blow'));
  console.log('wrong hole noticed:', await text(p, '#recNow'), '/', await text(p, '#recMsg'));
  await p.screenshot({ path: `${shots}/record.png` });
  fs.renameSync(home, home + '-gone');
  await p.click('[data-act=keep]'); await wait(() => document.querySelector('#recMsg').textContent.includes('could not be saved'));
  assert((await text(p, '#recNow')).includes('3 of 123')); assert(!fs.existsSync(home));
  fs.renameSync(home + '-gone', home);
  await p.click('[data-act=keep]'); await wait(() => document.querySelector('#recNow').textContent.includes('4 of 123'));
  await p.click('[data-act=pause]').catch(() => {});
  await p.click('#save'); await wait(() => document.querySelector('#notice').textContent.includes('.zip is now'));
  await p.reload(); await p.click('#startBtn'); await p.waitForTimeout(2200); await p.click('#toRecord'); await wait(() => document.querySelector('#recNow').textContent.includes('4 of 123'));
  const files = fs.readdirSync(home, { recursive: true }).filter((f) => /\.\w+$/.test(f) && !f.includes('tests')).map((f) => `${f} ${fs.statSync(path.join(home, f)).size}`);
  console.log(files.join('\n')); assert.equal(files.length, 6);
  await b.close();
}
async function trial() {
  const holes = [...Array.from({ length: 10 }, (_, i) => [i + 1]), [1, 2], [2, 3], [4, 5]];
  const wavFile = mic('test', [S(7), ...holes.flatMap((h) => ['blow', 'draw'].flatMap((b) => [S(1.8), S(3, [h, b]), S(0.2)])), S(12)]);
  const [b, p] = await open(wavFile + '%noloop');
  await p.waitForTimeout(1900); await p.click('#toRecord'); await p.click('#test'); await p.waitForTimeout(150);
  await p.screenshot({ path: `${shots}/test-start.png` });
  await p.click('[data-act=testStart]'); await p.waitForTimeout(12000); await p.screenshot({ path: `${shots}/test-run.png` });
  await p.waitForFunction(() => document.querySelector('#recNow').textContent.includes('Test saved'), null, { timeout: 170000 });
  await p.screenshot({ path: `${shots}/test-saved.png` });
  const at = path.join(home, 'Recordings/tests'), files = fs.readdirSync(at).sort(); assert.equal(files.length, 2);
  const log = JSON.parse(fs.readFileSync(path.join(at, files[0]), 'utf8')), size = fs.statSync(path.join(at, files[1])).size;
  assert(Math.abs((size - 44) / 2 / log.rate - 142) < 1, 'length');
  let right = 0;
  log.asked.forEach((a, i) => { const end = log.asked[i + 1]?.at ?? 1e9; if (log.shown.some((s) => s.at >= a.at && s.at < end && (s.hit === a.want || [s.hit, a.want].every((x) => ['blow_3', 'draw_2'].includes(x))))) right++; });
  console.log('quick test: asked for', log.asked.length - 2, 'and showed', right); assert.equal(right, 26);
  await b.close();
}
try { await Promise.all([lesson(), trial(), recorder()]); assert.deepEqual(problems, []); console.log('all good'); }
finally { helper.kill(); }
process.exit(0);
