// Shows the app at an address only this Mac can reach, and saves recordings beside itself.
// Uses only what comes with Node.js.
import http from 'node:http';
import fs from 'node:fs/promises';
import path from 'node:path';
import { spawn } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const here = path.dirname(fileURLToPath(import.meta.url));
const PORT = Number(process.env.HARMONICA_PORT ?? 4747); // fixed, so Safari remembers the permission
const APP = process.env.HARMONICA_APP ?? path.join(here, 'web');
const HOME = process.env.HARMONICA_HOME ?? path.dirname(here);
const RECORDINGS = path.join(HOME, 'Recordings');
const IDLE_MS = Number(process.env.HARMONICA_IDLE ?? 120000);
const URL_ = `http://localhost:${PORT}/`;
const HOSTS = new Set([`localhost:${PORT}`, `127.0.0.1:${PORT}`]);
const TYPES = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript', '.css': 'text/css', '.woff2': 'font/woff2' };
const PROGRESS = 'practice-progress.json';
const SONGS = path.join(HOME, 'My songs');
const SONG = /^[^/\\\0.][^/\\\0]{0,60}\.txt$/;
// The only names the app may read or write.
const NAME = /^(labels\.json|misses\/\d{4}-\d{2}-\d{2}_\d{6}_wanted_[a-z0-9_-]+_heard_[a-z0-9_-]+\.wav|harmonica-recordings\.zip|\d{4}-\d{2}-\d{2}\/[a-z]+_[a-z0-9-]+_take\d\.wav)$/;
const LIMIT = 300e6;

const send = (res, code, text = '') => { res.writeHead(code, { 'content-type': 'text/plain; charset=utf-8' }); res.end(text); };

async function save(folder, name, req) {
  const parts = [];
  let size = 0;
  for await (const p of req) { size += p.length; if (size > LIMIT) throw Object.assign(new Error('too big'), { code: 'TOO_BIG' }); parts.push(p); }
  await fs.access(HOME); // fails when the drive is unplugged, instead of writing somewhere else
  const to = path.join(folder, name);
  await fs.mkdir(path.dirname(to), { recursive: true });
  const tmp = `${to}.part`;
  await fs.writeFile(tmp, Buffer.concat(parts));
  await fs.rename(tmp, to); // never leaves a half-written file under the real name
}

const open = new Set();
let idle;
const maybeStop = () => {
  clearTimeout(idle);
  if (!open.size) idle = setTimeout(() => { console.log('The app was closed, so the helper stopped.'); process.exit(0); }, IDLE_MS);
};

async function handle(req, res) {
  // Other websites must not be able to reach the helper through the browser.
  if (!HOSTS.has(req.headers.host)) return send(res, 403);
  if (req.headers.origin && !HOSTS.has(req.headers.origin.replace('http://', ''))) return send(res, 403);
  const url = decodeURIComponent(new URL(req.url, URL_).pathname);
  if (url === '/alive') {
    res.writeHead(200, { 'content-type': 'text/event-stream', 'cache-control': 'no-store', 'x-harmonica': '1' });
    res.write('data: hello\n\n');
    open.add(res); clearTimeout(idle);
    req.on('close', () => { open.delete(res); maybeStop(); });
    return;
  }
  if (url.startsWith('/recordings/')) {
    const name = url.slice('/recordings/'.length);
    if (!NAME.test(name)) return send(res, 400);
    if (req.method === 'PUT') {
      if (!req.headers.origin) return send(res, 403);
      await save(RECORDINGS, name, req);
      return send(res, 204);
    }
    if (req.method !== 'GET') return send(res, 405);
    await fs.access(HOME);
    const data = await fs.readFile(path.join(RECORDINGS, name));
    res.writeHead(200, { 'content-type': 'application/octet-stream', 'cache-control': 'no-store' });
    return res.end(data);
  }
  if (url === '/progress') {
    if (req.method === 'PUT') {
      if (!req.headers.origin) return send(res, 403);
      await save(HOME, PROGRESS, req);
      return send(res, 204);
    }
    if (req.method !== 'GET') return send(res, 405);
    const data = await fs.readFile(path.join(HOME, PROGRESS));
    res.writeHead(200, { 'content-type': 'application/json', 'cache-control': 'no-store' });
    return res.end(data);
  }
  if (url === '/songs' && req.method === 'GET') {
    const names = (await fs.readdir(SONGS).catch(() => [])).filter((n) => SONG.test(n)).sort();
    const songs = await Promise.all(names.map(async (n) => ({ name: n.slice(0, -4), text: (await fs.readFile(path.join(SONGS, n), 'utf8')).slice(0, 20000) })));
    res.writeHead(200, { 'content-type': 'application/json', 'cache-control': 'no-store' });
    return res.end(JSON.stringify(songs));
  }
  if (url.startsWith('/songs/')) {
    const name = url.slice('/songs/'.length);
    if (!SONG.test(name)) return send(res, 400);
    if (req.method !== 'PUT') return send(res, 405);
    if (!req.headers.origin) return send(res, 403);
    await save(SONGS, name, req);
    return send(res, 204);
  }
  if (req.method !== 'GET') return send(res, 405);
  const file = path.join(APP, url === '/' ? 'index.html' : url);
  if (!file.startsWith(APP + path.sep)) return send(res, 404);
  const data = await fs.readFile(file);
  res.writeHead(200, { 'content-type': TYPES[path.extname(file)] ?? 'application/octet-stream', 'cache-control': 'no-cache' });
  res.end(data);
}

const listener = (req, res) => handle(req, res).catch((e) => {
  const code = e.code === 'ENOENT' || e.code === 'EISDIR' ? 404 : e.code === 'TOO_BIG' ? 413 : 500;
  if (code === 500) console.error('Problem:', e.message);
  if (!res.headersSent) send(res, req.method === 'PUT' ? (code === 404 ? 507 : code) : code, e.code ?? ''); else res.end();
});

const show = () => { if (process.platform === 'darwin' && !process.env.HARMONICA_NO_OPEN) spawn('open', ['-a', 'Safari', URL_], { stdio: 'ignore' }); };

const server = http.createServer(listener);
server.on('error', async (e) => {
  if (e.code !== 'EADDRINUSE') throw e;
  const ours = await fetch(`${URL_}alive`).then((r) => { const h = r.headers.get('x-harmonica'); void r.body?.cancel(); return h; }, () => null);
  if (ours) { console.log('Harmonica trainer is already running. Opening it in Safari.'); show(); setTimeout(() => process.exit(0), 500); return; }
  console.error(`Another program is using address ${PORT}. Close it, then start again.`);
  process.exit(1);
});
server.listen(PORT, '127.0.0.1', () => {
  // "localhost" can also mean the newer address style, so answer there when it exists.
  http.createServer(listener).on('error', () => {}).listen(PORT, '::1');
  console.log(`Harmonica trainer is open in Safari: ${URL_}\nRecordings are saved in: ${RECORDINGS}\nClose this window to stop it.`);
  show(); maybeStop();
});
