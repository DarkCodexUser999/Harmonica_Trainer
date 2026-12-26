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
  await p.click('[data-step=b-hole1]'); await p.click('[data-start]');
  const seen = [], end = Date.now() + 13500;
  while (Date.now() < end) { const s = await text(p, '#card strong'); if (s !== seen.at(-1)) { seen.push(s); if (s.includes('2 + 3')) await p.screenshot({ path: `${shots}/play.png` }); } await p.waitForTimeout(25); }
  console.log('lesson heard:', seen.join(' > '));
  for (const s of ['Heard: hole 1, blow', 'Heard: holes 2 + 3, blow', 'Heard: hole 1, draw']) assert(seen.includes(s), s);
  assert(await p.evaluate(() => document.documentElement.scrollHeight <= innerHeight), 'fits the window');
  await b.close();
}
async function noteTest() {
  // Hole 1 right; then a wrong pair before the right note; then the note that sounds like hole 3.
  const [b, p] = await open(process.env.MIC ?? mic('notes', [S(5), S(2, [[1], 'blow']), S(2.5), S(1.5, [[2, 3], 'draw']), S(2), S(2, [[1], 'draw']), S(2), S(2, [[2], 'blow']), S(2), S(2, [[2], 'draw']), S(2), S(2, [[3], 'blow']), S(30)]) + '%noloop');
  const start = Date.now();
  await p.waitForTimeout(2200); await p.click('#toRecord');
  const seen = [], stop = Date.now() + Number(process.env.LISTEN ?? 27000);
  while (Date.now() < stop) {
    const s = `${(await text(p, '#recNow')).replace(/Single.*/, '')}: ${await text(p, '#recMsg')}`;
    if (s !== seen.at(-1)) { seen.push(s); console.log(((Date.now() - start) / 1000).toFixed(1), s, '/', await text(p, '#card strong')); if (/Try again|keep holding/.test(s)) await p.screenshot({ path: `${shots}/${/Try/.test(s) ? 'again' : 'hold'}.png` }); }
    await p.waitForTimeout(25);
  }
  if (process.env.MIC) return b.close();
  assert(seen.some((s) => s.startsWith('1Breathe in') && s.includes('Try again. That was holes 2 + 3, draw')));
  assert((await text(p, '#recNow')).startsWith('3Breathe in'), 'five notes passed on their own');
  await p.click('[data-act=next]'); await p.waitForTimeout(100); assert((await text(p, '#recNow')).startsWith('4Blow out'));
  await p.click('[data-act=back]'); await p.waitForTimeout(100); assert((await text(p, '#recNow')).startsWith('3Breathe in'));
  await p.click('#save'); await p.waitForFunction(() => document.querySelector('#notice').textContent.includes('.zip is now'));
  await p.reload(); await p.click('#startBtn'); await p.waitForTimeout(2000); await p.click('#toRecord'); await p.waitForTimeout(300);
  assert((await text(p, '#recNow')).includes('6 of 20'), 'carries on where it stopped');
  assert(await p.evaluate(() => document.documentElement.scrollHeight <= innerHeight), 'fits the window');
  const files = fs.readdirSync(home, { recursive: true }).filter((f) => /\.\w+$/.test(f)); console.log(files.join('\n'));
  assert.equal(files.filter((f) => /take1/.test(f)).length, 5); assert(files.some((f) => /wanted_draw_1_heard_draw_2-3/.test(f)));
  await b.close();
}
async function songs() {
  // The first line of Mary Had a Little Lamb, with the first note repeated properly.
  const line = [[5, 'blow'], [4, 'draw'], [4, 'blow'], [4, 'draw'], [5, 'blow'], [5, 'blow'], [5, 'blow']];
  const [b, p] = await open(mic('mary', [S(11), ...line.flatMap(([h, d]) => [S(0.6, [[h], d]), S(0.3)]), S(20)]) + '%noloop');
  await p.waitForTimeout(1900); await p.click('#tabSongs'); await p.selectOption('#song', 'mary'); await p.waitForTimeout(100);
  assert.equal(await p.locator('#track button:not(.line)').count(), 7);
  await p.click('#hear'); await p.waitForTimeout(1200); await p.screenshot({ path: `${shots}/hear.png` });
  assert.equal(await text(p, '#card strong'), 'Listen first'); assert.equal(await p.locator('#live .blow, #live .draw').count(), 0);
  await p.waitForFunction(() => document.querySelector('#hear').textContent === 'Hear line', null, { timeout: 9000 });
  assert((await text(p, '#now')).startsWith('5Blow out'), 'back to the first note');
  await p.waitForFunction(() => document.querySelector('#track .line').textContent === 'Line 2/4', null, { timeout: 15000 });
  await p.screenshot({ path: `${shots}/song.png` });
  await p.click('.line'); await p.screenshot({ path: `${shots}/sheet.png` }); assert.equal(await p.locator('#sheetLines button').count(), 4); await p.click('#sheetLines button >> nth=2'); await p.waitForTimeout(60); assert.equal(await text(p, '#track .line'), 'Line 3/4');
  for (const [id, n] of [['ode', 15], ['frere', 8]]) { await p.selectOption('#song', id); await p.waitForTimeout(60); assert.equal(await p.locator('#track button:not(.line)').count(), n); assert(await p.evaluate(() => document.documentElement.scrollHeight <= innerHeight && document.querySelector('#track').scrollWidth <= document.querySelector('#track').clientWidth), `${id} fits`); await p.screenshot({ path: `${shots}/${id}.png` }); }
  console.log('songs: played a line, moved to the next'); await b.close();
}
async function practice() {
  // Beginner 1 from start to end, then Intermediate 6 in time.
  const steps = [1, 0, 1, 0, 1, 0, 1, 0].map((out) => [[4], out ? 'blow' : 'draw']);
  const row = [[6, 'blow', 1], [5, 'blow', 1], [5, 'blow', 2], [5, 'draw', 1], [4, 'draw', 1], [4, 'draw', 2], [4, 'blow', 1], [4, 'draw', 1], [5, 'blow', 1], [5, 'draw', 1], [6, 'blow', 1], [6, 'blow', 1], [6, 'blow', 2],
    ...'6 5 5:2 -5 -4 -4:2 4 5 6 6 5:4 -4 -4 -4 -4 -4 5 -5:2 5 5 5 5 5 -5 6:2 6 5 5:2 -5 -4 -4:2 4 5 6 6 5:4'.split(' ').map((t) => { const [h, n = 1] = t.split(':'); return [Math.abs(h), h < 0 ? 'draw' : 'blow', +n]; })];
  const [b, p] = await open(mic('practice', [S(4), ...steps.flatMap((n) => [S(1.4, n), S(0.4)]), S(6), ...row.flatMap(([h, d, n]) => [S(0.62 * n - 0.08, [[h], d]), S(0.08)]), S(30)]) + '%noloop');
  const t0 = Date.now(); await p.waitForTimeout(1500); await p.screenshot({ path: `${shots}/path.png` });
  const fits = () => p.evaluate(() => document.documentElement.scrollHeight <= innerHeight); assert(await fits(), 'path fits');
  await p.click('[data-start]'); await p.waitForSelector('[data-up]', { timeout: 20000 });
  assert.equal(await text(p, '[data-up]'), 'Next: Beginner 2'); await p.screenshot({ path: `${shots}/step-done.png` });
  await p.waitForTimeout(200); assert.deepEqual(JSON.parse(fs.readFileSync(`${home}/practice-progress.json`, 'utf8')), { 'b-breath': 1 });
  await p.click('#toPath'); await p.waitForTimeout(150); assert.equal(await text(p, '[data-step=b-breath]'), '✓'); assert(await p.locator('[data-step=b-hole1].next').count());
  await p.click('[data-step=i-pairs]'); await p.click('[data-start]'); await p.waitForTimeout(80); await p.screenshot({ path: `${shots}/pairs.png` }); await p.click('#toPath');
  await p.click('[data-step=i-time]'); await p.waitForTimeout(4000 + 14400 + 6000 - 3000 - (Date.now() - t0)); await p.click('[data-start]');
  await p.waitForFunction(() => document.querySelector('#card strong').textContent === 'Song finished', null, { timeout: 60000 });
  await p.waitForTimeout(150); console.log('practice in time:', await text(p, '#card span')); assert.equal(await text(p, '[data-step=i-time]'), '✓', 'timed step finished');
  await p.screenshot({ path: `${shots}/path-later.png` }); assert(await fits(), 'path still fits');
  await p.reload(); await p.waitForTimeout(500); assert.equal(await text(p, '[data-step=i-time]'), '✓', 'remembered'); await b.close();
}
async function coached() {
  // Hole 5 instead of hole 4 twice, then right: the coach must say so, then the lesson goes on.
  const [b, p] = await open(mic('coach', [S(4), S(1, [[5], 'blow']), S(1.2), S(1, [[5], 'blow']), S(1.2), S(1.4, [[4], 'blow']), S(30)]) + '%noloop');
  await p.waitForTimeout(1500); await p.click('[data-start]');
  assert(await p.isDisabled('#prev')); assert.equal(await text(p, '#learnTitle'), 'Beginner 1');
  const said = new Set(), end = Date.now() + 9500;
  while (Date.now() < end) { const s = await text(p, '#card span'); if (!said.has(s) && s.includes('Still')) await p.screenshot({ path: `${shots}/coach.png` }); said.add(s); await p.waitForTimeout(25); }
  for (const s of ["You're too far right", 'Still too far right']) assert([...said].some((x) => x.startsWith(s)), s);
  assert((await text(p, '#now')).startsWith('4Breathe in'), 'moved on');
  await p.click('#next'); assert.equal(await text(p, '#learnTitle'), 'Beginner 2'); await p.click('#prev'); assert.equal(await text(p, '#learnTitle'), 'Beginner 1');
  for (let i = 0; i < 17; i++) { if (await p.isVisible('#stop')) await p.click('#stop').then(() => p.click('[data-start]').catch(() => {})); await p.click('#next'); assert(await p.evaluate(() => document.documentElement.scrollHeight <= innerHeight && document.getElementById('titleBar').parentElement.scrollWidth <= document.getElementById('titleBar').parentElement.clientWidth), 'lesson fits'); if (i === 10) await p.screenshot({ path: `${shots}/lesson.png` }); }
  assert(await p.isDisabled('#next'), 'the last lesson'); await b.close();
  console.log('coach: corrected twice, lessons go both ways');
}
async function flow() {
  const tune = [[4, 'blow'], [4, 'draw'], [5, 'blow'], [5, 'draw'], [6, 'blow']];
  const [b, p] = await open(mic('flow', [S(12), ...tune.map(([h, d]) => S(1.24, [[h], d])), S(30)]) + '%noloop');
  const t0 = Date.now();
  await p.waitForTimeout(1500); await p.click('#tabSongs');
  // Adding a song: a clear message for a bend, then sargam that lands on natural holes.
  await p.selectOption('#song', 'add'); await p.fill('#addName', 'My tune'); await p.fill('#addNotes', "4 -3' 5"); await p.click('#addSave');
  await p.waitForFunction(() => document.querySelector('#addMsg').textContent.includes('bent note'));
  await p.screenshot({ path: `${shots}/add.png` });
  await p.fill('#addNotes', 'S:2 R:2 G:2 M:2 P:2'); await p.click('#addSave');
  await p.waitForFunction(() => !document.querySelector('#addSong').open);
  assert.equal(fs.readFileSync(`${home}/My songs/My tune.txt`, 'utf8'), 'S:2 R:2 G:2 M:2 P:2');
  assert.equal(await p.locator('#song option:checked').textContent(), 'My tune');
  // The whole song with sound: the app must not count itself.
  await p.click('#play'); await p.waitForTimeout(3700);
  assert.equal(await text(p, '#card strong'), 'Listen first'); assert(await p.evaluate(() => document.documentElement.scrollHeight <= innerHeight), 'flow fits');
  await p.click('#stop'); assert(await p.isVisible('#now'));
  // Playing along with the sound off, in time.
  await p.click('#play'); await p.click('#sound'); 
  await p.waitForTimeout(Math.max(0, 12000 - 3000 - (Date.now() - t0))); await p.selectOption('#speed', '0.45'); await p.selectOption('#speed', '0.62');
  await p.waitForTimeout(6300); await p.screenshot({ path: `${shots}/flow.png` });
  await p.waitForFunction(() => document.querySelector('#card strong').textContent === 'Song finished', null, { timeout: 9000 });
  const got = await text(p, '#card span'); console.log('flow:', got); assert.equal(got, 'You caught 5 of 5 notes in time.');
  await p.selectOption('#song', 'silent'); await p.click('#play'); await p.waitForTimeout(5600); await p.screenshot({ path: `${shots}/flow2.png` });
  await p.reload(); await p.waitForTimeout(500); await p.click('#tabSongs'); assert((await p.locator('#song option').allTextContents()).includes('My tune'), 'still there next time');
  await b.close();
}
try { await Promise.all(process.env.MIC ? [noteTest()] : [lesson(), noteTest(), songs(), flow(), practice(), coached()]); assert.deepEqual(problems, []); console.log('all good'); }
finally { helper.kill(); }
process.exit(0);
