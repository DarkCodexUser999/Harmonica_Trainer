import '@fontsource-variable/outfit';
import './style.css';
import { Listener } from './audio';
import { breathWord, isSharedG, SHARED_G, type Breath, type Hit } from './harp';
import { Lesson, matches } from './lesson';
import { ITEMS, Store, TAKES } from './recordings';
import { Recorder } from './recorder';
import { SONGS } from './songs';
import { READY, STEPS, Trial } from './trial';

const $ = <T extends HTMLElement = HTMLElement>(id: string) => document.getElementById(id) as T;
const arrow = (b: Breath, s: number) =>
  `<svg aria-hidden="true" width="${s}" height="${s}" viewBox="0 0 24 24"${b === 'draw' ? ' style="transform:rotate(180deg)"' : ''}><path d="M12 20V5M5 12l7-7 7 7" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round"/></svg>`;
/** Writes only when something changed: this runs on every animation frame. */
const last = new WeakMap<Element, string>();
const put = (el: Element, html: string) => { if (last.get(el) !== html) { last.set(el, html); el.innerHTML = html; } };
const cls = (el: Element, c: string) => { if (el.className !== c) el.className = c; };

const listener = new Listener();
const store = new Store();
const trial = new Trial(store);
let testing = false;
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
  if (!h) return [];
  if (!isSharedG(h)) return [h];
  const want = testing ? (trial.phase === 'running' ? trial.step.hit : null) : recording ? recorder.item.hit : lesson.note && { holes: [lesson.note.hole], breath: lesson.note.breath };
  return want && isSharedG(want) ? [want] : SHARED_G;
}

function advice(h: Hit): string {
  const n = lesson.note!, near = h.holes.includes(n.hole);
  if (h.breath !== n.breath) return `${near ? 'Right hole, wrong breath. ' : ''}${breathWord[n.breath]} instead.`;
  if (near) return `Make your lips a smaller circle, centred on hole ${n.hole}.`;
  const side = h.holes[0] > n.hole ? 'right' : 'left';
  return `Move the harmonica to your ${side}${h.holes.length > 1 ? ', then make your lips a smaller circle' : ''}.`;
}

function drawPlaying(now: number) {
  const on = lit(), n = recording ? null : lesson.note, h = listener.hit;
  put($('live'), harp((x) => ({ c: `${on.find((o) => o.holes.includes(x))?.breath ?? ''}${n?.hole === x ? ' aim' : ''}` })));
  for (const [id, b] of [['lampBlow', 'blow'], ['lampDraw', 'draw']] as const) {
    put($(id), `${arrow(b, 22)}<span>${breathWord[b]}</span>`);
    cls($(id), `lamp ${b}${on.some((o) => o.breath === b) ? ' on' : ''}`);
  }
  let kind = '', head = 'Listening', tip = 'Play any hole.', goal = '';
  if (n) { tip = `Play hole ${n.hole}: ${breathWord[n.breath].toLowerCase()}.`; goal = `Goal: hole ${n.hole}, ${n.breath}, held for ${lesson.song.holdWords}`; }
  if (!stream) { head = 'Ready when you are'; tip = 'Turn on your camera and mic to begin.'; }
  else if (listener.calibrating) { head = 'Stay quiet for a moment'; tip = 'Learning what your room sounds like.'; }
  else if (h) {
    head = `Heard: ${on.map(say).join(' or ')}`; tip = '';
    if (!recording && lesson.carry) { kind = 'good'; tip = 'Clean note.'; }
    else if (n && matches(h, n)) { kind = 'good'; tip = h.cents < -30 ? 'Right hole, a little low. Relax your mouth.' : 'Right. Hold it there.'; }
    else if (n) { kind = 'miss'; tip = advice(on.find((o) => o.breath === n.breath) ?? on[0]); miss = { head, tip, until: now + 1500 }; }
    if (kind === 'good') miss = null;
  } else if (miss && now < miss.until && n) { kind = 'miss'; ({ head, tip } = miss); }
  else if (lesson.done && !recording) {
    kind = 'good'; head = 'You finished it'; tip = 'Choose Play again, or pick something new.';
    goal = `${lesson.song.notes.length - lesson.retried.size} of ${lesson.song.notes.length} notes were clean first time`;
  }
  cls($('card'), kind);
  put($('card'), `<strong>${head}</strong><span>${tip}</span><small>${goal}</small>`);
}

function drawNext() {
  const { notes } = lesson.song, n = lesson.note, after = notes[lesson.i + 1];
  put($('now'), n
    ? `<b class="${n.breath}-ink">${n.hole}</b><span class="${n.breath}-ink" style="display:contents">${arrow(n.breath, 46)}<span class="${n.breath}-ink">${breathWord[n.breath]}</span></span>` +
      (after ? `<span class="then ${after.breath}-ink"><i>then</i> ${after.hole} ${arrow(after.breath, 16)} ${breathWord[after.breath]}</span>` : '')
    : `<span class="done-ink">Finished</span><button class="main" data-again>Play again</button>`);
  $('hold').firstElementChild!.setAttribute('style', `transform:scaleX(${lesson.held.toFixed(2)})`);
  put($('guide'), harp((x) => n?.hole === x ? { c: n.breath, tag: n.breath === 'blow' ? 'out' : 'in' }
    : after?.hole === x && n ? { c: `next-${after.breath}`, tag: 'next' } : {}));
  put($('track'), notes.map((t, i) => {
    const state = i === lesson.i ? `cur ${t.breath}-ink` : i < lesson.i ? `past${lesson.retried.has(i) ? ' retry' : ''}` : `${t.breath}-ink`;
    return `<button data-i="${i}" class="${state}" aria-label="Note ${i + 1}: hole ${t.hole}, ${breathWord[t.breath]}">${t.hole}${arrow(t.breath, 12)}</button>`;
  }).join(''));
}

const bigHit = (hit: Hit) => `<b class="${hit.breath}-ink">${hit.holes.join(' + ')}</b><span class="${hit.breath}-ink" style="display:contents">${arrow(hit.breath, 40)}<span class="${hit.breath}-ink">${breathWord[hit.breath]}</span></span>`;

function drawTest() {
  const { phase, step } = trial, on = phase === 'running', hit = on ? step.hit : null, next = STEPS[trial.at + 1];
  put($('recTitle'), 'Quick test');
  put($('recNow'), on
    ? (hit ? bigHit(hit) : `<b class="words">${step.title}</b>`) + `<span class="then">${next ? `then ${next.hit ? `${next.hit.holes.join(' + ')} ${breathWord[next.hit.breath]}` : next.title}` : 'last one'}</span>`
    : phase === 'saved' ? '<span class="done-ink">Test saved</span>' : `<b class="words">${phase === 'failed' ? 'Not saved yet' : phase === 'saving' ? 'Saving' : 'Play along'}</b>`);
  put($('recHarp'), harp((x) => (hit?.holes.includes(x) ? { c: hit.breath } : {})));
  const time = `${Math.floor(trial.left / 60)}:${String(trial.left % 60).padStart(2, '0')} left`;
  put($('recMsg'), !store.ready ? 'This needs the helper. Close this page and double-click Start Harmonica.'
    : on ? `${!hit ? (trial.at ? 'Say anything, without playing.' : 'No playing yet.') : trial.into < READY ? 'Get ready…' : 'Play it and hold.'} ${time}`
    : phase === 'saved' ? 'Tell Claude in the project chat that the test is done.'
    : phase === 'failed' ? 'Check that your drive is plugged in and has space, then press Save again.'
    : phase === 'saving' ? 'One moment.' : 'It takes about 2 and a half minutes and moves on by itself. Wrong holes are fine, so just keep going. Only sound is recorded.');
  const b = (act: string, text: string) => `<button data-act="${act}" class="main">${text}</button>`;
  put($('recBtns'), !stream ? 'Turn on your camera and mic first.' : !store.ready || phase === 'saving' ? ''
    : on ? b('testStop', 'Stop without saving') : phase === 'failed' ? b('testSave', 'Save again') : b('testStart', phase === 'saved' ? 'Do it again' : 'Start the test'));
}

function drawRecorder() {
  const r = recorder;
  const { item, phase } = r, hit = item.hit, total = ITEMS.length * TAKES;
  put($('recTitle'), `Record your sounds, day ${r.day}`);
  put($('recNow'), phase === 'done' ? '<span class="done-ink">All recorded for today</span>' :
    (hit ? bigHit(hit) : `<b>${item.title}</b>`) +
    `<span class="then">Take ${r.take + 1} of ${TAKES} · ${r.count} of ${total} done</span>`);
  put($('recHarp'), harp((x) => (hit?.holes.includes(x) && phase !== 'done' ? { c: hit.breath } : {})));
  const msg = {
    idle: item.tip, quiet: 'Stop for a second…', armed: 'Play it now and hold for two seconds.', recording: `Recording ${Math.round(r.progress * 100)}%`,
    saving: 'Saving…',
    review: r.problem === 'disk' ? 'That take could not be saved. Check that your drive is plugged in and has space, then press Save again.'
      : r.problem === 'clipped' ? 'That was too loud for the mic. Move back a little and try again.'
      : `That sounded like ${r.heard ? say(r.heard) : 'no clear note'}. Keep it only if you're sure you played it right.`,
    done: 'Press Make one zip, then share that file in the project chat. Record a second set on another day.',
  }[phase];
  put($('recMsg'), store.ready ? msg : 'Recording needs the helper. Close this page and double-click Start Harmonica.');
  const b = (act: string, text: string, main = false, off = false) => `<button data-act="${act}"${main ? ' class="main"' : ''}${off ? ' disabled' : ''}>${text}</button>`;
  put($('recBtns'), !stream ? 'Turn on your camera and mic first.' : !store.ready ? '' : phase === 'done' || phase === 'saving' ? '' :
    phase === 'review' ? (r.problem ? (r.problem === 'disk' ? b('keep', 'Save again', true) : b('start', 'Try again', true) + b('keep', 'Keep it')) + b('next', 'Skip') : '') :
    (phase === 'idle' ? b('start', 'Start', true) : b('pause', 'Pause', true)) + b('back', 'Back', false, r.at === 0) + b('next', 'Skip', false, r.at === ITEMS.length - 1));
  $<HTMLButtonElement>('save').disabled = !store.takes.size;
}

function frame() {
  const now = performance.now();
  $('meter').firstElementChild!.setAttribute('style', `transform:scaleX(${Math.min(1, Math.sqrt(listener.level) * 1.8).toFixed(2)})`);
  drawPlaying(now);
  if (testing) drawTest(); else if (recording) drawRecorder(); else drawNext();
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
  if (testing) trial.chunk(x, listener.rate, listener.hit, { noiseRms: listener.noiseRms, mic: listener.settings });
  else if (recording) recorder.chunk(x, now); else lesson.push(listener.hit, now);
};

// ---------- controls ----------
const song = $<HTMLSelectElement>('song');
song.append(...SONGS.map((s) => new Option(s.name, s.id, false, s === lesson.song)));
song.onchange = () => {
  lesson = new Lesson(SONGS.find((s) => s.id === song.value)!); miss = null;
  try { localStorage.setItem('song', song.value); } catch { /* private window */ }
};
$('startBtn').onclick = () => void begin();
$('recheck').onclick = () => listener.calibrate();
$('mic').onchange = () => void begin($<HTMLSelectElement>('mic').value);
$('now').onclick = (e) => { if ((e.target as Element).closest('[data-again]')) { lesson = new Lesson(lesson.song); } };
$('track').onclick = (e) => { const b = (e.target as Element).closest<HTMLElement>('[data-i]'); if (b) { lesson.jump(+b.dataset.i!); miss = null; } };

const show = (rec: boolean, test = false) => {
  recording = rec; testing = test; miss = null; trial.stop();
  $('save').hidden = test; $('test').textContent = test ? 'Record sounds' : 'Quick test';
  if (rec) recorder.phase === 'done' || recorder.pause(); else recorder.pause();
  $('learn').hidden = rec; $('record').hidden = !rec;
};
$('toRecord').onclick = () => { show(true); void store.load().then(() => recorder.toFirstGap()); };
$('test').onclick = () => { show(true, !testing); void store.load().then(() => recorder.toFirstGap()); };
$('toLearn').onclick = () => { show(false); recorder.toFirstGap(); };
$('recBtns').onclick = (e) => {
  const act = (e.target as Element).closest<HTMLElement>('[data-act]')?.dataset.act;
  if (act === 'testStart') trial.start();
  if (act === 'testStop') trial.stop();
  if (act === 'testSave') void trial.save();
  if (act === 'start') recorder.start();
  if (act === 'pause') recorder.pause();
  if (act === 'keep') void recorder.keep();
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
void store.load().then(() => recorder.toFirstGap());
new EventSource('alive'); // tells the helper the app is still open
requestAnimationFrame(frame);
