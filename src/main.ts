import '@fontsource-variable/outfit';
import './style.css';
import { Listener } from './audio';
import { breathWord, isSharedG, SHARED_G, type Breath, type Hit } from './harp';
import { Coach, Voice } from './coach';
import { Lesson, matches } from './lesson';
import { Model } from './model';
import { MAX_ROUNDS, Store } from './recordings';
import { Recorder } from './recorder';
import { Player } from './player';
import { Flow } from './flow';
import { LEVELS, PASS, PATH, Progress, type Step } from './practice';
import { make, parseSong, SONGS, tricky, type Note, type Song } from './songs';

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
const recall = (key: string) => { try { return localStorage.getItem(key); } catch { return null; } };
const keep = (key: string, value: string) => { try { localStorage.setItem(key, value); } catch { /* private window */ } };
let coaching = recall('coach') !== 'off';
let coach = new Coach();
const voice = new Voice();
voice.on = recall('voice') === 'on';
let stream: MediaStream | null = null;
let recorder: Recorder;
let recording = false;

const remembered = recall('song');
let lesson = new Lesson(SONGS.find((s) => s.id === remembered) ?? SONGS[0]);
const progress = new Progress();
/** What the lower half shows: the practice path, one practice step, or a song. */
let view: 'path' | 'step' | 'song' = 'path';
let picked: Step = PATH[0]; // the step chosen on the path
let mine: Step | null = null; // made from the notes that were hard in Test my notes
/** The note to play now, when something is being played. */
const wanted = (): Note | null => (recording || view === 'path' ? null : flow ? lesson.song.notes[player.at ?? 0] : lesson.note);
let miss: { head: string; tip: string; until: number } | null = null;

// ---------- drawing ----------
const harp = (cell: (n: number) => { c?: string; tag?: string }) =>
  `<div class="holes">${Array.from({ length: 10 }, (_, i) => {
    const { c = '', tag } = cell(i + 1);
    return `<div class="hole ${c}">${i + 1}${tag ? `<small>${tag}</small>` : ''}</div>`;
  }).join('')}</div>`;
const named = (h: { holes: number[] }) => `${h.holes.length > 1 ? 'holes' : 'hole'} ${h.holes.join(' + ')}`;
const say = (h: Hit) => `${named(h)}, ${h.breath}`;

/** Which holes to light. The shared G follows the lesson when it can, else shows both. */
function lit(): Hit[] {
  const h = listener.hit;
  if (!h || sounding() || voice.busy(performance.now())) return [];
  if (!isSharedG(h)) return [h];
  const want: Hit | null = recording ? recorder.item.hit : wanted();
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
  const on = lit(), listen = sounding(), n = listen ? null : wanted(), h = listen || !on.length ? null : listener.hit;
  put($('live'), harp((x) => ({ c: `${on.find((o) => o.holes.includes(x))?.breath ?? ''}${n?.holes.includes(x) ? ' aim' : ''}` })));
  for (const [id, b] of [['lampBlow', 'blow'], ['lampDraw', 'draw']] as const) {
    put($(id), `${arrow(b, 22)}<span>${breathWord[b]}</span>`);
    cls($(id), `lamp ${b}${on.some((o) => o.breath === b) ? ' on' : ''}`);
  }
  let kind = '', head = 'Listening', tip = 'Play any hole.', goal = '';
  if (n) { tip = `Play ${named(n)}: ${breathWord[n.breath].toLowerCase()}.`; goal = flow ? `${flow.caught.size} notes caught so far` : `Goal: ${say(n)}, held for ${lesson.song.holdWords}`; }
  if (listen) { head = 'Listen first'; tip = flow ? 'Turn the sound off to play along yourself.' : 'Your turn comes when it stops.'; }
  else if (!stream) { head = 'Ready when you are'; tip = 'Turn on your camera and mic to begin.'; }
  else if (listener.calibrating) { head = 'Stay quiet for a moment'; tip = 'Learning what your room sounds like.'; }
  else if (h) {
    head = `Heard: ${on.map(say).join(' or ')}`; tip = '';
    if (view !== 'path' && !recording && !flow && lesson.carry) { kind = 'good'; tip = 'Clean note.'; }
    else if (n && matches(h, n)) { kind = 'good'; tip = h.cents < -30 ? 'Right hole, a little low. Relax your mouth.' : 'Right. Hold it there.'; }
    else if (n) { kind = 'miss'; tip = advice(on.find((o) => o.breath === n.breath) ?? on[0], n); miss = { head, tip, until: now + 1500 }; }
    if (kind === 'good') miss = null;
  } else if (miss && now < miss.until && n) { kind = 'miss'; ({ head, tip } = miss); }
  else if (result && !flow && !recording && (view === 'path' || lesson.i === 0)) { kind = 'good'; head = 'Song finished'; tip = result; }
  else if (lesson.done && !recording && view !== 'path') {
    kind = 'good'; head = 'You finished it'; tip = coaching ? coach.report : view === 'step' ? 'Go to the next lesson, or play it again.' : 'Choose Play again, or pick something new.';
    goal = `${lesson.song.notes.length - lesson.retried.size} of ${lesson.song.notes.length} notes were clean first time`;
  }
  if (n && coaching && !flow && !recording && coach.words && kind !== 'good') { kind = 'miss'; tip = coach.words; if (!h) head = 'Coach'; }
  cls($('card'), kind);
  put($('card'), `<strong>${head}</strong><span>${tip}</span><small>${goal}</small>`);
}

function drawFlow() {
  flow!.draw();
  if (!player.on) return endFlow(true);
  const n = lesson.song.notes[player.at ?? 0], waiting = player.now! < 0;
  put($('guide'), harp((x) => (n.holes.includes(x) ? { c: waiting ? `next-${n.breath}` : n.breath, tag: n.breath === 'blow' ? 'out' : 'in' } : {})));
}

/** The step after this one on the path, if there is one. */
const after = (s: Song): Step | undefined => { const i = PATH.findIndex((p) => p.id === s.id); return i < 0 ? undefined : PATH[i + 1]; };

function drawPath() {
  const next = progress.next, s = picked, best = progress.best[s.id];
  const rows = [...LEVELS.map((l) => [l, PATH.filter((p) => p.level === l)] as const), ...(mine ? [['For you', [mine]] as const] : [])];
  put($('path'), `<div id="steps">${rows.map(([name, steps]) => `<div class="level"><span>${name}</span><div class="chain">${steps.map((p, i) => {
    const done = progress.has(p.id);
    return `<button data-step="${p.id}" class="${done ? 'done' : ''}${p === next ? ' next' : ''}" aria-pressed="${p === s}" aria-label="${p.label}: ${p.name}${done ? ', finished' : p === next ? ', next' : ''}">${done ? '✓' : p === mine ? '★' : i + 1}</button>`;
  }).join('')}</div></div>`).join('')}</div>
  <div id="stepInfo"><div><strong>${s.label}${s === mine ? '' : `: ${s.name}`}</strong><p>${s.how}</p>${best === undefined ? '' : `<small>Finished. Best: ${Math.round(best * s.notes.length)} of ${s.notes.length} notes ${s.timed ? 'in time' : 'clean first time'}</small>`}</div>
  <div class="go"><button class="main" data-start>${best === undefined ? 'Start' : 'Play again'}</button>${s.lesson ? `<a href="${s.lesson}" target="_blank" rel="noreferrer">Web lesson</a>` : ''}</div></div>`);
}

function drawNext() {
  const { notes, lines } = lesson.song, heard = player.at, at = heard ?? lesson.i, n = notes[at] ?? null, then = notes[at + 1], { line } = lesson, up = view === 'step' ? after(lesson.song) : undefined;
  put($('hear'), heard === null ? 'Hear line' : 'Stop');
  put($('now'), n
    ? `<b class="${n.breath}-ink">${n.holes.join('+')}</b><span class="${n.breath}-ink" style="display:contents">${arrow(n.breath, 46)}<span class="${n.breath}-ink">${breathWord[n.breath]}</span></span>` +
      (then ? `<span class="then ${then.breath}-ink"><i>then</i> ${then.holes.join('+')} ${arrow(then.breath, 16)} ${breathWord[then.breath]}</span>` : '')
    : `<span class="done-ink">Finished</span>${up ? `<button class="main" data-up>Next: ${up.label}</button>` : ''}<button${up ? '' : ' class="main"'} data-again>Play again</button>${coaching && coach.hard.length ? '<button data-hard>Practise the hard notes</button>' : ''}`);
  $('hold').firstElementChild!.setAttribute('style', `transform:scaleX(${lesson.held.toFixed(2)})`);
  put($('guide'), harp((x) => n?.holes.includes(x) ? { c: n.breath, tag: n.breath === 'blow' ? 'out' : 'in' }
    : then?.holes.includes(x) && n ? { c: `next-${then.breath}`, tag: 'next' } : {}));
  const label = lines.length > 1 ? `<button class="line" data-sheet aria-label="Line ${line.at + 1} of ${lines.length}. Show the whole song">Line ${line.at + 1}/${lines.length}</button>` : '';
  put($('track'), label + notes.slice(line.from, line.to).map((t, k) => {
    const i = line.from + k, state = i === at ? `cur ${t.breath}-ink` : i < lesson.i ? `past${lesson.retried.has(i) ? ' retry' : ''}` : `${t.breath}-ink`;
    return `<button data-i="${i}" class="${state}" aria-label="Note ${i + 1}: ${named(t)}, ${breathWord[t.breath]}">${t.holes.join('+')}${arrow(t.breath, 12)}</button>`;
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
  if (recording) drawRecorder(); else if (flow) drawFlow(); else if (view === 'path') drawPath(); else drawNext();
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

/** Lets the coach listen, speak, and play a note that keeps going wrong. */
function guide(now: number) {
  coach.push(listener.hit, lesson.note!, lesson.i, now, lesson.song.holdMs);
  if (listener.hit) return; // wait for the player to stop
  if (coach.demo) { player.play(listener.wake(), [{ ...coach.demo, beats: 2 }], lesson.i); coach.demo = null; return; }
  voice.say(coach.words, now);
}
const known = (id: string) => id === 'tricky' || PATH.some((p) => p.id === id);
listener.onChunk = (x, now) => {
  if (listener.calibrating) return;
  if (sounding() || voice.busy(now)) return; // never judge the app's own sound
  if (flow) { flow.hear(listener.hit); return; }
  if (recording) { recorder.chunk(x, now); return; }
  if (view === 'path' || lesson.done) return;
  if (coaching && !lesson.carry && lesson.note) guide(now);
  lesson.push(listener.hit, now);
  if (lesson.done && coaching) voice.say(coach.report, now);
  if (view === 'step' && lesson.done && !lesson.skipped && known(lesson.song.id)) progress.finish(lesson.song.id, lesson.score);
};

// ---------- controls ----------
const song = $<HTMLSelectElement>('song');
let songs = SONGS;
function choose(next: Song) {
  result = '';
  restart(next); player.stop();
  keep('song', next.id);
}
const listSongs = () => song.replaceChildren(...(['My songs', 'Songs'] as const).filter((k) => songs.some((s) => s.kind === k)).map((kind) => {
  const g = document.createElement('optgroup');
  g.label = kind;
  g.append(...songs.filter((s) => s.kind === kind).map((s) => new Option(s.name, s.id, false, s.id === lesson.song.id)));
  return g;
}), new Option('+ Add a song…', 'add'));
/** Puts the songs from the drive and the tricky notes in their places. */
function refresh() {
  mine = tricky(store.takes.values());
  if (picked.id === 'tricky') picked = mine ?? PATH[0];
  songs = [...own, ...SONGS];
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
  refresh();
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
  voice.stop();
  if (lesson.i || lesson.carry) restart(lesson.song);
  flow = new Flow($<HTMLCanvasElement>('flow'), player);
  player.play(listener.wake(), lesson.song.notes, 0, { beat: +$<HTMLSelectElement>('speed').value, lead: 3, muted });
  arrange();
}
function endFlow(finished = false) {
  if (!flow) return;
  const got = flow.caught.size, all = lesson.song.notes.length, lost = lesson.song.notes.filter((_, i) => !flow!.caught.has(i));
  if (finished && player.muted) {
    result = `You caught ${got} of ${all} notes in time.`;
    if (coaching && got && lost.length) result += ` First one missed: ${say(lost[0])}.`;
    if (view === 'step' && picked.timed) {
      const need = Math.ceil(all * PASS);
      if (got >= need) { progress.finish(picked.id, got / all); picked = after(picked) ?? picked; } else result += ` Catch ${need} to finish this step.`;
    }
  }
  flow = null; miss = null; player.stop();
  if (view === 'step' && (lesson.song as Step).timed) view = 'path'; // the result shows above the path
  arrange();
}
/** Shows the parts that belong to what is on screen. */
function arrange() {
  const on = !!flow, path = view === 'path', shown: Record<string, boolean> = {
    tabs: !on && view !== 'step', titleBar: on || view === 'step', toPath: view === 'step', prev: view === 'step', next: view === 'step',
    pathTools: path, path, learnTools: !path && !on, song: view === 'song', flowBar: on, flow: on,
    now: !path && !on, hold: !path && !on, track: !path && !on, guide: !path,
  };
  for (const [id, yes] of Object.entries(shown)) $(id).hidden = !yes;
  $('learnTitle').textContent = view === 'step' ? (lesson.song as Step).label : lesson.song.name;
  $<HTMLButtonElement>('prev').disabled = !beside(-1) || !PATH.includes(picked); $<HTMLButtonElement>('next').disabled = !beside(1);
  $('play').textContent = view === 'step' ? 'Play all' : 'Play song';
  $('tabPractice').setAttribute('aria-pressed', String(path));
  $('tabSongs').setAttribute('aria-pressed', String(view === 'song'));
  $('sound').textContent = muted ? 'Sound off' : 'Sound on';
  $('sound').setAttribute('aria-pressed', String(!muted));
}
let lastSong: Song | null = null;
function restart(s: Song) { lesson = new Lesson(s); coach = new Coach(); voice.stop(); miss = null; }
/** The lesson before or after the one on screen. */
const beside = (step: number) => PATH[PATH.indexOf(picked) + step] as Step | undefined;
function startStep(s: Step) {
  if (known(s.id)) picked = s;
  result = ''; miss = null; player.stop();
  muted = !!s.timed && !!stream;
  if (s.timed) {
    if (!stream) notice('Your camera and mic are off, so this plays the tune for you. Turn them on to play along.');
  }
  if (view === 'song') lastSong = lesson.song;
  restart(s); view = 'step';
  if (s.timed) startFlow(); else arrange();
}
function openPath() {
  result = ''; miss = null; flow = null; player.stop(); voice.stop();
  if (view === 'song') lastSong = lesson.song;
  view = 'path'; arrange();
}
$('tabPractice').onclick = openPath;
$('toPath').onclick = openPath;
for (const [id, step] of [['prev', -1], ['next', 1]] as const) $(id).onclick = () => { flow = null; const s = beside(step); if (s) startStep(s); };
/** A short lesson made from what the coach had to correct. */
function hardNotes(): Step {
  const tabs = coach.hard.slice(0, 4).map((n) => (n.breath === 'draw' ? '-' : '') + n.holes.join('+')), rounds = Math.ceil(12 / tabs.length);
  return { ...make('Practice', 'hard', 'Hard notes', [Array(rounds).fill(tabs.join(' ')).join(' ').split(' ').slice(0, 12).join(' ')]), holdMs: 1000, holdWords: '1 second', level: 'For you', label: 'Hard notes', how: '' };
}
const showCoach = () => {
  for (const [id, on, name] of [['coach', coaching, 'Coach'], ['voice', voice.on, 'Voice']] as const) { $(id).textContent = `${name} ${on ? 'on' : 'off'}`; $(id).setAttribute('aria-pressed', String(on)); }
  $('voice').hidden = !coaching;
};
$('coach').onclick = () => { coaching = !coaching; keep('coach', coaching ? 'on' : 'off'); coach = new Coach(); voice.stop(); showCoach(); };
$('voice').onclick = () => { voice.on = !voice.on; keep('voice', voice.on ? 'on' : 'off'); voice.stop(); if (voice.on) voice.say('I will tell you what to change.', performance.now()); showCoach(); };
showCoach();
$('sheetClose').onclick = () => $<HTMLDialogElement>('sheet').close();
$('sheetLines').onclick = (e) => {
  const b = (e.target as Element).closest<HTMLElement>('[data-i]');
  if (b) { player.stop(); lesson.jump(+b.dataset.i!); miss = null; $<HTMLDialogElement>('sheet').close(); }
};
function openSheet() {
  const { name, notes, lines } = lesson.song;
  $('sheetTitle').textContent = name;
  $('sheetLines').innerHTML = lines.map((from, i) => `<button data-i="${from}"${i === lesson.line.at ? ' aria-current="true"' : ''} aria-label="Line ${i + 1}"><small>${i + 1}</small>${notes.slice(from, lines[i + 1] ?? notes.length).map((n) => `<span class="${n.breath}-ink">${n.holes.join('+')}${arrow(n.breath, 12)}</span>`).join('')}</button>`).join('');
  $<HTMLDialogElement>('sheet').showModal();
}
$('tabSongs').onclick = () => {
  muted = false;
  view = 'song'; choose(lastSong ?? songs.find((s) => s.id === remembered) ?? SONGS[0]); listSongs(); arrange();
};
$('path').onclick = (e) => {
  const t = e.target as Element, id = t.closest<HTMLElement>('[data-step]')?.dataset.step;
  if (id) picked = [...PATH, ...(mine ? [mine] : [])].find((s) => s.id === id)!;
  if (t.closest('[data-start]')) startStep(picked);
};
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
$('now').onclick = (e) => { if ((e.target as Element).closest('[data-up]')) startStep(after(lesson.song)!); else if ((e.target as Element).closest('[data-hard]')) startStep(hardNotes()); else if ((e.target as Element).closest('[data-again]')) restart(lesson.song); };
$('track').onclick = (e) => {
  if ((e.target as Element).closest('[data-sheet]')) return openSheet();
  const b = (e.target as Element).closest<HTMLElement>('[data-i]'); if (b) { player.stop(); lesson.jump(+b.dataset.i!); miss = null; } };

const show = (rec: boolean) => {
  recording = rec; miss = null; voice.stop(); endFlow(); player.stop();
  if (!rec) recorder.close();
  $('learn').hidden = rec; $('record').hidden = !rec;
};
$('toRecord').onclick = () => { show(true); void store.load().then(() => { if (recording) recorder.open(); }); };
$('toLearn').onclick = () => { show(false); refresh(); };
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
void Model.load().then((m) => { listener.model = m; });
arrange();
void progress.load().then(() => { picked = progress.next ?? PATH[0]; });
void store.load().then(loadOwn);
new EventSource('alive'); // tells the helper the app is still open
requestAnimationFrame(frame);
