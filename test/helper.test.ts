import { afterAll, beforeAll, expect, test } from 'vitest';
import { spawn, type ChildProcess } from 'node:child_process';
import http from 'node:http';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';

const PORT = 4791, base = `http://localhost:${PORT}`;
const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'harp-')), home = path.join(dir, 'drive'), app = path.join(dir, 'web');
let helper: ChildProcess;
const env = { ...process.env, HARMONICA_PORT: String(PORT), HARMONICA_HOME: home, HARMONICA_APP: app, HARMONICA_NO_OPEN: '1' };
/** Plain requests, so the test can send headers a browser would not allow. */
const ask = (method: string, url: string, headers: Record<string, string> = {}, body = '') => new Promise<{ code: number; text: string }>((ok, no) => {
  const r = http.request({ host: '127.0.0.1', port: PORT, method, path: url, headers: { host: `localhost:${PORT}`, ...headers } }, (res) => {
    let text = ''; res.on('data', (d) => (text += d)); res.on('end', () => ok({ code: res.statusCode!, text }));
  });
  r.on('error', no); r.end(body);
});
const mine = { origin: base };

beforeAll(async () => {
  fs.mkdirSync(home); fs.mkdirSync(app);
  fs.writeFileSync(path.join(app, 'index.html'), 'the app'); fs.writeFileSync(path.join(dir, 'secret.txt'), 'private');
  helper = spawn('node', ['helper/helper.mjs'], { env });
  await new Promise((ok) => helper.stdout!.once('data', ok));
});
afterAll(() => { helper.kill(); fs.rmSync(dir, { recursive: true, force: true }); });

test('serves the app and nothing outside it', async () => {
  expect((await ask('GET', '/')).text).toBe('the app');
  for (const u of ['/../secret.txt', '/%2e%2e/secret.txt', '/..%2fsecret.txt', '/recordings/..%2f..%2fsecret.txt'])
    expect((await ask('GET', u)).text).not.toContain('private');
});
test('saves a take and reads it back', async () => {
  const name = '/recordings/2026-12-24/hole_1-blow_take1.wav';
  expect((await ask('GET', '/recordings/labels.json')).code).toBe(404);
  expect((await ask('PUT', name, mine, 'sound')).code).toBe(204);
  expect((await ask('GET', name)).text).toBe('sound');
  expect(fs.readdirSync(path.join(home, 'Recordings/2026-12-24'))).toEqual(['hole_1-blow_take1.wav']);
});
test('keeps missed notes', async () => {
  expect((await ask('PUT', '/recordings/misses/2026-12-24_120000_wanted_blow_1_heard_blow_2-3.wav', mine, 'x')).code).toBe(204);
});
test('keeps songs in their own folder', async () => {
  expect((await ask('GET', '/songs')).text).toBe('[]');
  expect((await ask('PUT', `/songs/${encodeURIComponent('Bade Achhe.txt')}`, mine, '4 -4')).code).toBe(204);
  expect(JSON.parse((await ask('GET', '/songs')).text)).toEqual([{ name: 'Bade Achhe', text: '4 -4' }]);
  expect((await ask('PUT', '/songs/a.txt', {}, 'x')).code).toBe(403);
  for (const n of ['..%2fx.txt', '.x.txt', 'x.js', 'a%2fb.txt']) expect((await ask('PUT', `/songs/${n}`, mine, 'x')).code).not.toBe(204);
});
test('keeps practice progress', async () => {
  expect((await ask('GET', '/progress')).code).toBe(404);
  expect((await ask('PUT', '/progress', {}, '{}')).code).toBe(403);
  expect((await ask('PUT', '/progress', mine, '{"b-breath":1}')).code).toBe(204);
  expect((await ask('GET', '/progress')).text).toBe('{"b-breath":1}');
});
test('refuses other websites, other addresses and other file names', async () => {
  const name = '/recordings/labels.json';
  expect((await ask('PUT', name, { origin: 'https://example.com' }, 'x')).code).toBe(403);
  expect((await ask('PUT', name, {}, 'x')).code).toBe(403);
  expect((await ask('GET', '/', { host: `example.com:${PORT}` })).code).toBe(403);
  for (const n of ['../app.js', '%2e%2e%2fx.wav', 'notes.txt', '2026-12-24/../../x_y_take1.wav']) expect((await ask('PUT', `/recordings/${n}`, mine, 'x')).code).not.toBe(204);
});
test('an unplugged drive is reported, never written around', async () => {
  fs.renameSync(home, `${home}-gone`);
  expect((await ask('PUT', '/recordings/labels.json', mine, 'x')).code).toBe(507);
  expect(fs.existsSync(home)).toBe(false);
  fs.renameSync(`${home}-gone`, home);
});
test('starting twice does not start a second copy', async () => {
  const second = spawn('node', ['helper/helper.mjs'], { env });
  let out = ''; second.stdout!.on('data', (d) => (out += d));
  expect(await new Promise((ok) => second.on('exit', ok))).toBe(0);
  expect(out).toContain('already running');
});
