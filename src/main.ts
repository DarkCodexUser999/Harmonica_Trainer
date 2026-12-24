import '@fontsource-variable/outfit';
import './style.css';
import { Listener } from './audio';
import { breathWord, isSharedG, SHARED_G, type Breath, type Hit } from './harp';
import { Lesson, matches } from './lesson';
import { MAX_ROUNDS, Store } from './recordings';
import { Recorder } from './recorder';
import { Player } from './player';
import { Flow } from './flow';
import { parseSong, SONGS, tricky, type Song } from './songs';

const $ = <T extends HTMLElement = HTMLElement>(id: string) => document.getElementById(id) as T;
const arrow = (b: Breath, s: number) =>
  `<svg aria-hidden="true" width="${s}" height="${s}" viewBox="0 0 24 24"${b === 'draw' ? ' style="transform:rotate(180deg)"' : ''}><path d="M12 20V5M5 12l7-7 7 7" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round"/></svg>`;
/** Writes only when something changed: this runs on every animation frame. */
const last = new WeakMap<Element, string>();
const put = (el: Element, html: string) => { if (last.get(el) !== html) { last.set(el, html); el.innerHTML = html; } };
const cls = (el: Element, c: string) => { if (el.className !== c) el.className = c; };

const listener = new Listener();
const store = new Store();
const player = new Player();
let flow: Flow | null = null; // set while a whole song flows
let result = '';
/** The app is making sound itself, so what the mic hears is not you. */
const sounding = () => player.on && !player.muted;
let stream: MediaStream | null = null;
let recorder: Recorder;
let recording = false;

const remembered = (() => { try { return localStorage.getItem('song'); } catch { return null; } })();
let lesson = new Lesson(SONGS.find((s) => s.id === remembered) ?? SONGS[0]);
let miss: { head: string; tip: string; until: number } | null = null;

// ---------- drawing ----------
const harp = (cell: (n: number) => { c?: string; tag?: string }) =>
  `<div class="holes">${Array.from({ length: 10 }, (_, i) => {
    const { c = '', tag } = cell(i + 1);
    return `<div class="hole ${c}">${i + 1}${tag ? `<small>${tag}</small>` : ''}</div>`;
  }).join('')}</div>`;
const say = (h: Hit) => `${h.holes.length > 1 ? 'holes' : 'hole'} ${h.holes.join(' + ')}, ${h.breath}`;

/** Which holes to light. The shared G follows the lesson when it can, else shows both. */
function lit(): Hit[] {
  const h = listener.hit;
  if (!h || sounding()) return [];
  if (!isSharedG(h)) return [h];
  const want = recording ? recorder.item.hit : lesson.note && { holes: [lesson.note.hole], breath: lesson.note.breath };
  return want && isSharedG(want) ? [want] : SHARED_G;
}

function advice(h: Hit, want: Hit): string {
  const word = breathWord[want.breath], has = want.holes.every((x) => h.holes.includes(x));
  if (h.breath !== want.breath) return `${has ? 'Right hole, wrong breath. ' : ''}${word} instead.`;
  if (has) return want.holes.length > 1 ? `Cover only holes ${want.holes.join(' and ')}.` : `Make your lips a smaller circle, centred on hole ${want.holes[0]}.`;
  if (want.holes.length > 1 && h.holes.some((x) => want.holes.includes(x))) return `Open your lips a little wider, to cover holes ${want.holes.join(' and ')}.`;
  const side = h.holes[0] > want.holes[0] ? 'right' : 'left';
  return `Move the harmonica to your ${side}${h.holes.length > want.holes.length ? ', then make your lips a smaller circle' : ''}.`;
}

function drawPlaying(now: number) {
  const on = lit(), listen = sounding(), n = recording || listen ? null : flow ? lesson.song.notes[player.at ?? 0] : lesson.note, h = listen ? null : listener.hit;
  put($('live'), harp((x) => ({ c: `${on.find((o) => o.holes.includes(x))?.breath ?? ''}${n?.hole === x ? ' aim' : ''}` })));
  for (const [id, b] of [['lampBlow', 'blow'], ['lampDraw', 'draw']] as const) {
    put($(id), `${arrow(b, 22)}<span>${breathWord[b]}</span>`);
    cls($(id), `lamp ${b}${on.some((o) => o.breath === b) ? ' on' : ''}`);
  }
  let kind = '', head = 'Listening', tip = 'Play any hole.', goal = '';
  if (n) { tip = `Play hole ${n.hole}: ${breathWord[n.breath].toLowerCase()}.`; goal = flow ? `${flow.caught.size} notes caught so far` : `Goal: hole ${n.hole}, ${n.breath}, held for ${lesson.song.holdWords}`; }
  if (listen) { head = 'Listen first'; tip = flow ? 'Turn the sound off to play along yourself.' : 'Your turn comes when it stops.'; }
  else if (!stream) { head = 'Ready when you are'; tip = 'Turn on your camera and mic to begin.'; }
  else if (listener.calibrating) { head = 'Stay quiet for a moment'; tip = 'Learning what your room sounds like.'; }
  else if (h) {
    head = `Heard: ${on.map(say).join(' or ')}`; tip = '';
    if (!recording && !flow && lesson.carry) { kind = 'good'; tip = 'Clean note.'; }
    else if (n && matches(h, n)) { kind = 'good'; tip = h.cents < -30 ? 'Right hole, a little low. Relax your mouth.' : 'Right. Hold it there.'; }
    else if (n) { kind = 'miss'; tip = advice(on.find((o) => o.breath === n.breath) ?? on[0], { holes: [n.hole], breath: n.breath }); miss = { head, tip, until: now + 1500 }; }
    if (kind === 'good') miss = null;
  } else if (miss && now < miss.until && n) { kind = 'miss'; ({ head, tip } = miss); }
  else if (result && !flow && !recording && lesson.i === 0) { kind = 'good'; head = 'Song finished'; tip = result; }
  else if (lesson.done && !recording) {
    kind = 'good'; head = 'You finished it'; tip = 'Choose Play again, or pick something new.';
    goal = `${lesson.song.notes.length - lesson.retried.size} of ${lesson.song.notes.length} notes were clean first time`;
  }
  cls($('card'), kind);
  put($('card'), `<strong>${head}</strong><span>${tip}</span><small>${goal}</small>`);
}

function drawFlow() {
  flow!.draw();
  if (!player.on) return endFlow(true);
  const n = lesson.song.notes[player.at!], waiting = player.now! < 0;
  put($('guide'), harp((x) => (n.hole === x ? { c: waiting ? `next-${n.breath}` : n.breath, tag: n.breath === 'blow' ? 'out' : 'in' } : {})));
}

function drawNext() {
  const { notes, lines } = lesson.song, heard = player.at, at = heard ?? lesson.i, n = notes[at] ?? null, after = notes[at + 1], { line } = lesson;
  put($('hear'), heard === null ? 'Hear line' : 'Stop');
  put($('now'), n
    ? `<b class="${n.breath}-ink">${n.hole}</b><span class="${n.breath}-ink" style="display:contents">${arrow(n.breath, 46)}<span class="${n.breath}-ink">${breathWord[n.breath]}</span></span>` +
      (after ? `<span class="then ${after.breath}-ink"><i>then</i> ${after.hole} ${arrow(after.breath, 16)} ${breathWord[after.breath]}</span>` : '')
    : `<span class="done-ink">Finished</span><button class="main" data-again>Play again</button>`);
  $('hold').firstElementChild!.setAttribute('style', `transform:scaleX(${lesson.held.toFixed(2)})`);
  put($('guide'), harp((x) => n?.hole === x ? { c: n.breath, tag: n.breath === 'blow' ? 'out' : 'in' }
    : after?.hole === x && n ? { c: `next-${after.breath}`, tag: 'next' } : {}));
  const label = lines.length > 1 ? `<button class="line" data-i="${lines[(line.at + 1) % lines.length]}" aria-label="Line ${line.at + 1} of ${lines.length}. Go to the next line">Line ${line.at + 1}/${lines.length}</button>` : '';
  put($('track'), label + notes.slice(line.from, line.to).map((t, k) => {
    const i = line.from + k, state = i === at ? `cur ${t.breath}-ink` : i < lesson.i ? `past${lesson.retried.has(i) ? ' retry' : ''}` : `${t.breath}-ink`;
    return `<button data-i="${i}" class="${state}" aria-label="Note ${i + 1}: hole ${t.hole}, ${breathWord[t.breath]}">${t.hole}${arrow(t.breath, 12)}</button>`;
  }).join(''));
}

const bigHit = (hit: Hit) => `<b class="${hit.breath}-ink">${hit.holes.join(' + ')}</b><span class="${hit.breath}-ink" style="display:contents">${arrow(hit.breath, 40)}<span class="${hit.breath}-ink">${breathWord[hit.breath]}</span></span>`;

function drawRecorder() {
  const r = recorder, { phase, item } = r, hit = item.hit, done = phase === 'done';
  const place = r.part.indexOf(r.slot) + 1, short = `${r.slot.kind}: ${place} of ${r.part.length}`;
  put($('recTitle'), 'Test my notes');
  put($('recNow'), done ? `<span class="done-ink">Round ${r.rounds} is done</span>`
    : `${hit ? bigHit(hit) : `<b class="words">${item.title}</b>`}<span class="then">${short}${r.slot.take > 1 ? `, round ${r.slot.take}` : ''}</span>`);
  $('recHold').firstElementChild!.setAttribute('style', `transform:scaleX(${(phase === 'right' ? 1 : r.progress).toFixed(2)})`);
  put($('recHarp'), harp((x) => (hit?.holes.includes(x) && !done ? { c: hit.breath, tag: hit.breath === 'blow' ? 'out' : 'in' } : {})));
  let kind = '', msg = '';
  if (!store.ready) msg = 'This needs the helper. Close this page and double-click Start Harmonica.';
  else if (!stream) msg = 'Turn on your camera and mic first.';
  else if (done) msg = 'Everything is saved. To play more, start a new round. It begins at the first note.';
  else if (phase === 'unsaved') { kind = 'miss'; msg = 'That could not be saved. Check that your drive is plugged in and has space, then press Save again.'; }
  else if (phase === 'right' || phase === 'saving') { kind = 'good'; msg = hit ? 'Right! Next one coming up.' : 'Saved.'; }
  else if (!hit) msg = phase === 'room' ? 'Recording…' : item.tip;
  else if (r.progress > 0) { kind = 'good'; msg = 'That\'s it, keep holding.'; }
  else if (r.wrong) { kind = 'miss'; msg = `Try again. That was ${say(r.wrong)}. ${advice(r.wrong, hit)}`; }
  else if (r.unclear) msg = 'I can hear you, but not a clear note. Try a gentle, steady breath.';
  else msg = 'Listening. Take your time, then play it and hold.';
  cls($('recMsg'), kind);
  put($('recMsg'), msg);
  const b = (act: string, text: string, main = false, off = false) => `<button data-act="${act}"${main ? ' class="main"' : ''}${off ? ' disabled' : ''}>${text}</button>`;
  put($('recBtns'), !stream || !store.ready ? '' : done ? (r.rounds < MAX_ROUNDS ? b('round', `Start round ${r.rounds + 1}`, true) : '') :
    (phase === 'unsaved' ? b('save', 'Save again', true) : !hit && phase === 'listening' ? b('room', 'Start', true) : '') + b('back', 'Back', false, r.at === 0) + b('next', 'Next', phase !== 'unsaved' && !!hit));
  $<HTMLButtonElement>('save').disabled = !store.takes.size;
}

function frame() {
  const now = performance.now();
  $('meter').firstElementChild!.setAttribute('style', `transform:scaleX(${Math.min(1, Math.sqrt(listener.level) * 1.8).toFixed(2)})`);
  drawPlaying(now);
  if (recording) drawRecorder(); else if (flow) drawFlow(); else drawNext();
  requestAnimationFrame(frame);
}

// ---------- camera and microphone ----------
// Voice-call clean-up damages harmonica notes, so ask for the raw sound.
const audioWish = (deviceId?: string): MediaTrackConstraints =>
  ({ echoCancellation: false, noiseSuppression: false, autoGainControl: false, ...(deviceId ? { deviceId: { exact: deviceId } } : {}) });
const notice = (text: string) => { $('notice').textContent = text; $('notice').hidden = !text; };

function trouble(e: unknown) {
  const name = e instanceof DOMException ? e.name : '';
  const text = name === 'NotAllowedError'
    ? 'Safari was not allowed to use the microphone.\n1. In Safari\'s Settings, open Websites, then Microphone, and choose Allow for localhost. Do the same under Camera.\n2. On your Mac, check System Settings > Privacy & Security > Microphone, and switch on Safari if it is listed.\n3. Press Try again.'
    : name === 'NotFoundError' ? 'No microphone was found. Plug one in or turn it on, then try again.'
    : name === 'NotReadableError' ? 'Another app is using the microphone. Close it, then try again.'
    : `The microphone could not start${e instanceof Error ? ` (${e.message})` : ''}. Close this page and double-click Start Harmonica again.`;
  $('startText').textContent = text;
  $('start').hidden = false; $('pill').hidden = true;
  $('startBtn').textContent = 'Try again';
}

async function begin(deviceId?: string) {
  const btn = $<HTMLButtonElement>('startBtn');
  btn.disabled = true;
  listener.wake();
  try {
    if (!navigator.mediaDevices) throw new Error('this browser blocks it here');
    let next: MediaStream, camera = true;
    const video = { width: { ideal: 1280 }, height: { ideal: 960 }, facingMode: 'user' };
    const ask = (audio: MediaTrackConstraints | boolean) => navigator.mediaDevices.getUserMedia({ audio, video })
      .catch((e) => { if (e?.name === 'OverconstrainedError') throw e; camera = false; return navigator.mediaDevices.getUserMedia({ audio }); });
    try { next = await ask(audioWish(deviceId)); }
    catch (e) {
      if ((e as Error)?.name !== 'OverconstrainedError') throw e;
      camera = true; next = await ask(true); // this mic cannot do what was asked, so take it as it is
    }
    stream?.getTracks().forEach((t) => { t.onended = null; t.stop(); });
    await listener.connect(next);
    stream = next;
    const view = $<HTMLVideoElement>('video');
    view.srcObject = camera ? next : null;
    if (camera) void view.play().catch(() => {});
    next.getAudioTracks()[0].onended = () => { stream = null; trouble(new Error('it was disconnected')); };
    $('start').hidden = true; $('pill').hidden = false;
    notice(!camera ? 'The camera is off, but listening works. Allow the camera and reload to see yourself.'
      : listener.settings.noiseSuppression || listener.settings.echoCancellation ? 'Safari is cleaning up the sound for voice calls, which can hide notes. If holes are missed, choose the Mac\'s built-in microphone.' : '');
    const mics = (await navigator.mediaDevices.enumerateDevices()).filter((d) => d.kind === 'audioinput' && d.deviceId !== 'default');
    const pick = $<HTMLSelectElement>('mic');
    pick.replaceChildren(...mics.map((d, i) => new Option(d.label || `Microphone ${i + 1}`, d.deviceId, false, d.deviceId === listener.settings.deviceId)));
    pick.hidden = mics.length < 2;
  } catch (e) { trouble(e); } finally { btn.disabled = false; }
}

listener.onChunk = (x, now) => {
  if (listener.calibrating) return;
  if (sounding()) return; // never judge the app's own sound
  if (flow) { flow.hear(listener.hit); return; }
  if (recording) recorder.chunk(x, now); else lesson.push(listener.hit, now);
};

// ---------- controls ----------
const song = $<HTMLSelectElement>('song');
let songs = SONGS;
function choose(next: Song) {
  result = '';
  lesson = new Lesson(next); miss = null; player.stop();
  try { localStorage.setItem('song', next.id); } catch { /* private window */ }
}
const listSongs = () => song.replaceChildren(...(['Practice', 'My songs', 'Songs'] as const).filter((k) => songs.some((s) => s.kind === k)).map((kind) => {
  const g = document.createElement('optgroup');
  g.label = kind;
  g.append(...songs.filter((s) => s.kind === kind).map((s) => new Option(s.name, s.id, false, s.id === lesson.song.id)));
  return g;
}), new Option('+ Add a song…', 'add'));
/** Adds a practice made from the notes that were hard in Test my notes. */
function offerTricky() {
  const mine = tricky(store.takes.values());
  songs = [...(mine ? [mine] : []), ...own, ...SONGS];
  const back = songs.find((s) => s.id === remembered);
  if (back && back !== lesson.song && lesson.song === SONGS[0] && lesson.i === 0 && !stream) lesson = new Lesson(back);
  listSongs();
}
listSongs();
song.onchange = () => {
  if (song.value === 'add') { song.value = lesson.song.id; $('addMsg').textContent = ''; $<HTMLDialogElement>('addSong').showModal(); return; }
  choose(songs.find((s) => s.id === song.value)!);
};

// ---------- songs kept beside the app ----------
let own: Song[] = [];
async function loadOwn() {
  try {
    const list = (await (await fetch('songs')).json()) as { name: string; text: string }[];
    own = list.flatMap(({ name, text }) => { try { return [parseSong(`own:${name}`, name, text).song]; } catch { return []; } });
  } catch { own = []; }
  offerTricky();
}
$('addCancel').onclick = () => $<HTMLDialogElement>('addSong').close();
$('addSong').querySelector('form')!.onsubmit = async (e) => {
  e.preventDefault();
  const name = $<HTMLInputElement>('addName').value.replace(/[^\p{L}\p{M}\p{N} '()&!-]/gu, '').trim(), text = $<HTMLTextAreaElement>('addNotes').value;
  try {
    if (!name) throw new Error('Give the song a name.');
    const { song: added, changed } = parseSong(`own:${name}`, name, text);
    const r = await fetch(`songs/${encodeURIComponent(name)}.txt`, { method: 'PUT', body: text });
    if (!r.ok) throw new Error('It could not be saved. Check that your drive is plugged in.');
    await loadOwn();
    choose(songs.find((s) => s.id === added.id) ?? added); listSongs();
    $<HTMLDialogElement>('addSong').close();
    $<HTMLFormElement>('addSong').querySelector('form')!.reset();
    notice(changed ? `${name} is added. ${changed} of its notes need bending, so I used the nearest hole.` : '');
  } catch (err) { $('addMsg').textContent = err instanceof Error ? err.message : 'That did not work.'; }
};

// ---------- the whole song, flowing ----------
let muted = false;
function startFlow() {
  result = ''; miss = null;
  if (lesson.i || lesson.carry) lesson = new Lesson(lesson.song);
  flow = new Flow($<HTMLCanvasElement>('flow'), player);
  player.play(listener.wake(), lesson.song.notes, 0, { beat: +$<HTMLSelectElement>('speed').value, lead: 3, muted });
  flowView(true);
}
function endFlow(finished = false) {
  if (!flow) return;
  if (finished && player.muted) result = `You caught ${flow.caught.size} of ${lesson.song.notes.length} notes in time.`;
  flow = null; miss = null; player.stop(); flowView(false);
}
function flowView(on: boolean) {
  for (const id of ['learnTools', 'now', 'hold', 'track']) $(id).hidden = on;
  for (const id of ['flowBar', 'flow']) $(id).hidden = !on;
  $('learnTitle').textContent = on ? lesson.song.name : 'Play next';
  $('sound').textContent = muted ? 'Sound off' : 'Sound on';
  $('sound').setAttribute('aria-pressed', String(!muted));
}
$('play').onclick = startFlow;
$('stop').onclick = () => endFlow();
$('sound').onclick = () => {
  if (!muted && !stream) { notice('Turn on your camera and mic first, so the app can hear you play along.'); return; }
  muted = !muted; startFlow();
};
$('speed').onchange = startFlow;
$('hear').onclick = () => {
  result = '';
  if (player.on) return player.stop();
  if (lesson.done) lesson.jump(0);
  const { from, to } = lesson.line;
  lesson.jump(from); miss = null;
  player.play(listener.wake(), lesson.song.notes.slice(from, to), from);
};
$('startBtn').onclick = () => void begin();
$('recheck').onclick = () => listener.calibrate();
$('mic').onchange = () => void begin($<HTMLSelectElement>('mic').value);
$('now').onclick = (e) => { if ((e.target as Element).closest('[data-again]')) { lesson = new Lesson(lesson.song); } };
$('track').onclick = (e) => { const b = (e.target as Element).closest<HTMLElement>('[data-i]'); if (b) { player.stop(); lesson.jump(+b.dataset.i!); miss = null; } };

const show = (rec: boolean) => {
  recording = rec; miss = null; endFlow(); player.stop();
  if (!rec) recorder.close();
  $('learn').hidden = rec; $('record').hidden = !rec;
};
$('toRecord').onclick = () => { show(true); void store.load().then(() => { if (recording) recorder.open(); }); };
$('toLearn').onclick = () => { show(false); offerTricky(); };
$('recBtns').onclick = (e) => {
  const act = (e.target as Element).closest<HTMLElement>('[data-act]')?.dataset.act;
  if (act === 'room') recorder.startRoom(performance.now());
  if (act === 'save') void recorder.retrySave();
  if (act === 'round') recorder.newRound();
  if (act === 'back') recorder.move(-1);
  if (act === 'next') recorder.move(1);
};
$('save').onclick = async () => {
  const btn = $<HTMLButtonElement>('save');
  btn.textContent = 'Making zip…';
  try {
    await store.zip();
    notice('harmonica-recordings.zip is now in the Recordings folder, next to Start Harmonica.');
  } catch { notice('The zip could not be made. Check that your drive is plugged in and has space.'); }
  btn.textContent = 'Make one zip';
};

const d = new Date();
const today = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
recorder = new Recorder(listener, store, today);
void store.load().then(loadOwn);
new EventSource('alive'); // tells the helper the app is still open
requestAnimationFrame(frame);
