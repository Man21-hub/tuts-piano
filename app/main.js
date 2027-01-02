import { SONGS } from './songs.js';
import { PianoInput } from './piano-input.js';
import { parseMidiFile, suggestRoles, buildNotes, buildBars } from './midi-file.js';
import { Engine } from './engine.js';
import { sections, sectionAt, startSpeed, nextSpeed } from './loop.js';
import { report } from './report.js';
import { Stage, rangeFor, setStageTheme } from './stage.js';
import { fullName, noteName } from './notes.js';
import * as sound from './sound.js';
import { arrange, backing, difficulty, levelOf } from './arrange.js';
import { Learn } from './learn.js';
import { POPULAR_BUILTIN, POPULAR_ONLINE } from './popular.js';
import { searchOnline, fetchSongs, byline } from './mutopia-client.js';
import { log, mondayOf, weekDays, weeks, change, KINDS } from './minutes.js';
import { columns, minText } from './chart.js';
import { played, scored, forget, whenText, MONTH } from './history.js';
import { PLAN_XP, planFor, addTime, fill, isDone, steps, allDone, nextStep, recordWeak, clearWeak, forgetWeak, practised, pickWeak } from './plan.js';
import { dateOf } from './progress.js';
import { storyOf } from './stories.js';
import * as backup from './backup.js';
import { load, save, saveAll, mySongs, addSong, addSongs, removeSong } from './store.js';

const $ = id => document.getElementById(id);
const el = (tag, text, cls) => { const e = document.createElement(tag); if (text != null) e.textContent = text; if (cls) e.className = cls; return e; };
const setup = $('setup');
const LEVEL = { 1: 'Mudah', 2: 'Sederhana', 3: 'Susah' };
const TIER = { easy: 'Mudah', medium: 'Sederhana', hard: 'Susah' };
const TIER_INFO = { easy: 'Melodi sahaja, satu not pada satu masa', medium: 'Melodi dengan bass ringkas', hard: 'Semua not asal' };
const MODE = { wait: 'Tunggu saya', rhythm: 'Ikut rentak', demo: 'Dengar dulu' };
const THEMES = ['ungu', 'merah', 'vinil'];
const artOf = s => [...s].reduce((h, c) => (h * 31 + c.charCodeAt(0)) >>> 0, 7) % 6; // kulit lagu tetap sama setiap kali
const starText = n => '★'.repeat(n) + '☆'.repeat(3 - n);

const prefs = { tier: 'easy', tab: 'all', side: true, theme: 'ungu', sort: 'easy', mode: 'wait', hand: 'R', speed: 1, bass: true, solfa: false, anyOctave: false, full: false, echo: false, story: true, song: 'mary', ...load('prefs', {}) };
let best = load('best', {});
let own = [];
const favs = new Set(load('favs', [])); // id lagu, atau alamat Mutopia jika belum dimuat turun
let history = load('history', []);
const saveHistory = list => { history = list; save('history', history); };
let engine = null, paused = false, seeking = false;
let weakBars = load('weak', []), planning = false, take = null, lastPress = 0; // take = { id, tier, hand } lagu yang sedang dimainkan
let parts = null, loop = null; // bahagian lagu semasa; { from, to } jika sedang mengulang
const pressed = new Set();
const mini = new Stage($('mini')), stage = new Stage($('stage'));
mini.setRange([36, 96]);
const learn = new Learn({
  path: $('l-path'), stats: $('l-stats'), lesson: $('l-lesson'), quit: $('d-quit'), solfa: () => prefs.solfa, anyOctave: () => prefs.anyOctave,
  onProgress: () => { $('n-learn').textContent = learn.progress; },
  onLesson: on => { $('library').classList.toggle('in-lesson', on); if (!on) planning = false; },
  onRound: secs => readRound(secs),
});

// ---------- Input: piano, tetikus, papan kekunci ----------
function onNote(m, vel, source = 'piano') {
  if (!vel) {
    pressed.delete(m);
    if (source !== 'piano' || prefs.echo) sound.noteOff(m);
    return;
  }
  pressed.add(m); lastPress = performance.now();
  if (source !== 'piano' || prefs.echo) sound.noteOn(m, vel);
  if (!engine) { $('heard').textContent = `Dikesan: ${fullName(m)} (${noteName(m, true)})`; const f = learn.note(m); if (f) mini.flash(m, f); return; }
  if (paused) return;
  const r = engine.press(m);
  if (!r) return;
  if (r.type === 'wrong') { stage.flash(m, 'bad'); stage.pop(m, 'Salah', 'bad'); }
  else {
    stage.flash(r.note.m, 'ok');
    if (engine.mode === 'rhythm') stage.pop(r.note.m, r.type === 'perfect' ? 'Tepat!' : 'Bagus', r.type === 'perfect' ? 'ok' : 'R');
  }
}

function setStatus(state, text) {
  $('status').dataset.state = state;
  $('status').querySelector('span').textContent =
    state === 'off' ? 'Sambung piano' : state === 'connecting' ? `Menyambung ke ${text}…` : text;
  $('c-off').hidden = state === 'off';
  if (state !== 'connected') { pressed.clear(); if (engine && !paused && engine.mode !== 'demo' && wasConnected) pause(true, 'Sambungan piano terputus'); }
  wasConnected = state === 'connected';
}
let wasConnected = false;
const piano = new PianoInput({ onNote, onStatus: setStatus });

for (const s of [mini, stage]) {
  const held = new Map();
  const up = e => { if (held.has(e.pointerId)) { onNote(held.get(e.pointerId), 0, 'mouse'); held.delete(e.pointerId); } };
  s.canvas.addEventListener('pointerdown', e => {
    sound.unlockSound();
    const m = s.keyAt(e.offsetX, e.offsetY);
    if (m == null) return;
    s.canvas.setPointerCapture(e.pointerId);
    held.set(e.pointerId, m); onNote(m, 90, 'mouse');
  });
  s.canvas.addEventListener('pointerup', up);
  s.canvas.addEventListener('pointercancel', up);
}

const KEYMAP = 'awsedftgyhujkolp;';
const heldKeys = new Map();
const typing = t => t.matches('input:not([type=range]):not([type=radio]):not([type=checkbox]), select');
addEventListener('keydown', e => {
  if (e.repeat || e.ctrlKey || e.metaKey || e.altKey || typing(e.target) || document.querySelector('dialog[open]')) return;
  if (engine && e.code === 'Space') { e.preventDefault(); pause(!paused); return; }
  if (engine && e.key === 'Escape') { leave(); return; }
  if (!engine && e.key === '/' && !$('v-songs').hidden) { e.preventDefault(); $('search').focus(); return; }
  const i = KEYMAP.indexOf(e.key.toLowerCase());
  if (i >= 0 && e.key.length === 1) { sound.unlockSound(); heldKeys.set(e.code, 60 + i); onNote(60 + i, 90, 'keyboard'); }
});
const lift = code => { if (heldKeys.has(code)) { onNote(heldKeys.get(code), 0, 'keyboard'); heldKeys.delete(code); } };
addEventListener('keyup', e => lift(e.code));
addEventListener('blur', () => [...heldKeys.keys()].forEach(lift));
addEventListener('pointerdown', sound.unlockSound, { capture: true });

// ---------- Senarai lagu ----------
const allSongs = () => [...own, ...SONGS];
const current = () => allSongs().find(s => s.id === prefs.song) || SONGS[0];
// `played` = not untuk pengguna; `notes` termasuk iringan yang dibunyikan komputer.
const version = s => {
  const played = arrange(s.notes, prefs.tier);
  return { ...s, played, notes: [...played, ...backing(s.notes, played)].sort((a, b) => a.t - b.t || a.m - b.m) };
};
const bestKey = s => prefs.tier === 'hard' ? s.id : `${s.id}:${prefs.tier}`; // rekod berasingan bagi setiap tahap
const scores = new Map();
const scoreOf = s => { if (!scores.has(s.id)) scores.set(s.id, difficulty(s.notes)); return scores.get(s.id); };
const length = s => s.notes.reduce((m, n) => Math.max(m, n.t + n.d), 0);
const clock = s => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, '0')}`;

function catalogue() {
  const sources = new Set(own.map(s => s.source).filter(Boolean)), famous = new Set(POPULAR_ONLINE.map(p => p.path));
  const past = new Map(history.map(h => [h.id, h]));
  const entries = allSongs().map(s => ({ song: s, history: past.get(s.id), title: s.title, by: s.by, score: scoreOf(s), own: own.includes(s), fav: favs.has(s.id), popular: POPULAR_BUILTIN.has(s.id) || famous.has(s.source) }));
  for (const p of POPULAR_ONLINE) if (!sources.has(p.path)) entries.push({ item: p, title: p.title, by: byline(p), score: p.score, popular: true, fav: favs.has(p.path) });
  return entries;
}
function renderList() {
  renderPlan();
  const query = $('search').value.trim().toLowerCase(), cur = current();
  const order = { easy: (a, b) => a.score - b.score, hard: (a, b) => b.score - a.score, name: (a, b) => a.title.localeCompare(b.title, undefined, { numeric: true }) }[prefs.sort];
  const log = prefs.tab === 'history';
  const found = catalogue()
    .filter(e => prefs.tab === 'all' || e[prefs.tab])
    .filter(e => `${e.title} ${e.by}`.toLowerCase().includes(query)).sort(log ? (a, b) => b.history.at - a.history.at : order);
  $('list').replaceChildren(...found.map(e => {
    const li = el('li'), b = el('button', null, 'pick'), name = el('span'), by = el('small', e.by), end = el('span', null, 'end'), art = el('span', null, 'art'), level = levelOf(e.score);
    b.type = 'button';
    b.setAttribute('aria-pressed', e.song === cur);
    if (log) by.textContent = [whenText(e.history.at), `${e.history.n} kali`, e.history.score != null && `skor ${e.history.score}, tepat ${e.history.acc}%`].filter(Boolean).join(' · ');
    if (!log && e.popular && prefs.tab !== 'popular') by.append(el('i', 'Pilihan ramai'));
    name.append(el('b', e.title), by);
    b.title = e.title; art.dataset.k = artOf(e.title);
    end.append(el('small', LEVEL[level], `level l${level}`));
    b.append(art, name, end);
    if (e.song) {
      const n = best[bestKey(e.song)] || 0, stars = el('span', starText(n), n ? 'stars' : 'stars none');
      stars.setAttribute('aria-label', n ? `${n} bintang` : 'Belum dimainkan');
      end.append(stars);
      b.onclick = () => { select(e.song); [...$('list').querySelectorAll('.pick')].forEach(o => o.setAttribute('aria-pressed', o === b)); };
    } else {
      const act = el('em', 'Tambah');
      end.append(act);
      b.onclick = () => acquire(e.item, b, act);
    }
    li.append(b, heart(e.song?.id ?? e.item.path, e.title)); return li;
  }));
  if (!found.length) {
    const box = el('li', null, 'empty'), blank = prefs.tab === 'own' ? !own.length : log ? !history.length : prefs.tab === 'fav' && !favs.size;
    const act = el('button', blank ? 'Ke Utama' : 'Kosongkan carian'); act.type = 'button';
    act.onclick = blank ? () => showView('all') : clearSearch;
    box.append(el('p', !blank ? `Tiada lagu sepadan dengan “${$('search').value.trim()}”. Tekan Enter untuk cari online.` : prefs.tab === 'own' ? 'Cari online atau tambah fail MIDI, dan lagu awak akan muncul di sini.' : log ? 'Lagu yang awak mainkan akan muncul di sini.' : 'Tekan ikon hati pada mana-mana lagu untuk menyimpannya di sini.'), act);
    $('list').append(box);
  }
  if (log && found.length) {
    const box = el('li', null, 'empty'), b = el('button', 'Padam sejarah', 'quiet'); b.type = 'button';
    b.onclick = () => { if (confirm('Padam semua sejarah main? Bintang dan lagu awak kekal.')) { saveHistory([]); renderList(); } };
    box.append(b); $('list').append(box);
  }
  $('sort').value = prefs.sort;
  $('n-fav').textContent = favs.size || '';
  $('n-history').textContent = history.length || '';
  $('n-own').textContent = own.length || '';
  $('n-learn').textContent = learn.progress;
}
function clearSearch() { $('search').value = ''; renderList(); $('search').focus(); }
function toggleFav(key) {
  if (!favs.delete(key)) favs.add(key);
  save('favs', [...favs]);
  renderList(); renderSetup();
}
function heart(key, title) {
  const on = favs.has(key), b = el('button', on ? '♥' : '♡', 'heart');
  b.type = 'button';
  b.title = on ? 'Buang dari kegemaran' : 'Tambah ke kegemaran';
  b.setAttribute('aria-label', `${b.title}: ${title}`);
  b.classList.toggle('on', on); b.setAttribute('aria-pressed', on);
  b.onclick = () => toggleFav(key);
  return b;
}
const VIEWS = { all: 'Semua lagu', popular: 'Pilihan ramai', fav: 'Kegemaran', history: 'Sejarah', own: 'Lagu saya', online: 'Cari online', learn: 'Teori muzik' };
function showView(tab) {
  if (!VIEWS[tab]) tab = 'all';
  prefs.tab = tab; savePrefs();
  const learning = tab === 'learn', web = tab === 'online';
  $('v-learn').hidden = !learning; $('v-songs').hidden = learning;
  $('import').hidden = learning; $('to-songs').hidden = !learning;
  $('list').hidden = web; $('sorting').hidden = web || tab === 'history'; $('online').hidden = !web;
  $('find').querySelector('button').hidden = !web;
  $('search').placeholder = web ? 'Nama lagu atau komposer' : 'Cari dalam senarai, Enter untuk cari online';
  $('songs-h').textContent = VIEWS[tab];
  for (const b of document.querySelectorAll('[data-tab]')) { if (b.dataset.tab === tab) b.setAttribute('aria-current', 'page'); else b.removeAttribute('aria-current'); }
  renderList();
  $('scroll').scrollTop = 0;
  const card = $('tabs').querySelector('[aria-current]');
  if (card) $('tabs').scrollLeft += card.getBoundingClientRect().left - $('tabs').getBoundingClientRect().left - 8;
  if (learning) learn.show(); else learn.hide();
}
function select(s) { prefs.song = s.id; savePrefs(); renderSetup(); }
$('nav').onclick = $('tabs').onclick = e => { const b = e.target.closest('[data-tab]'); if (b) showView(b.dataset.tab); };
$('home').onclick = $('to-songs').onclick = () => showView('all');

function renderShell() {
  if (!THEMES.includes(prefs.theme)) prefs.theme = 'ungu'; // termasuk 'dark'/'light' daripada versi lama
  document.documentElement.dataset.t = prefs.theme;
  setStageTheme();
  for (const b of $('themes').children) b.setAttribute('aria-pressed', b.dataset.t === prefs.theme);
  $('library').classList.toggle('no-side', !prefs.side);
  $('side-toggle').title = prefs.side ? 'Sembunyikan sidebar' : 'Tunjukkan sidebar';
  $('side-toggle').setAttribute('aria-label', $('side-toggle').title);
  $('side-toggle').setAttribute('aria-expanded', prefs.side);
}
$('themes').onclick = e => {
  const t = e.target.closest('[data-t]')?.dataset.t;
  if (!t || t === prefs.theme) return;
  prefs.theme = t; savePrefs();
  if (document.startViewTransition && !matchMedia('(prefers-reduced-motion: reduce)').matches) document.startViewTransition(renderShell).ready.catch(() => {});
  else renderShell();
};
// Kad rak condong ikut penunjuk, maksimum 8 darjah.
$('tabs').onpointermove = e => {
  const b = e.pointerType === 'mouse' && e.target.closest('button');
  if (!b) return;
  const r = b.getBoundingClientRect();
  b.style.setProperty('--ry', `${((e.clientX - r.left) / r.width - .5) * 16}deg`);
  b.style.setProperty('--rx', `${(.5 - (e.clientY - r.top) / r.height) * 16}deg`);
};
$('tabs').onpointerout = e => { const b = e.target.closest('button'); if (b && !b.contains(e.relatedTarget)) { b.style.removeProperty('--rx'); b.style.removeProperty('--ry'); } };
$('side-toggle').onclick = () => { prefs.side = !prefs.side; savePrefs(); renderShell(); };
$('sort').onchange = e => { prefs.sort = e.target.value; savePrefs(); renderList(); };

function renderSetup() {
  const s = current(), v = version(s);
  const hands = new Set(v.played.map(n => n.hand));
  for (const r of setup.elements.hand) r.disabled = r.value !== 'both' && !hands.has(r.value);
  $('s-title').textContent = $('s-now').textContent = $('h-song').textContent = s.title;
  $('s-art').dataset.k = $('g-art').dataset.k = artOf(s.title);
  $('s-left').textContent = clock(length(v) / prefs.speed);
  $('s-info').textContent = `${clock(length(v) / prefs.speed)} minit, ${v.played.length} not. Versi asal: ${LEVEL[levelOf(scoreOf(s))].toLowerCase()}`;
  const story = storyOf(s), [head, text] = $('s-story').children;
  head.textContent = story ? `${story.about} · ${story.year}` : 'Kisah lagu ini';
  text.textContent = story ? story.text : 'Belum ada kisah untuk lagu ini.';
  $('s-story').open = prefs.story;
  setup.elements.tier.value = prefs.tier;
  $('s-tier').textContent = TIER_INFO[prefs.tier];
  setup.elements.mode.value = prefs.mode;
  setup.elements.hand.value = hands.has(prefs.hand) ? prefs.hand : 'both';
  setup.elements.speed.value = prefs.speed;
  for (const k of ['bass', 'solfa', 'anyOctave', 'full', 'echo']) setup.elements[k].checked = prefs[k];
  $('s-speed').textContent = `${Math.round(prefs.speed * 100)}%`;
  $('remove').hidden = !own.includes(s);
  const fav = favs.has(s.id);
  $('s-fav').textContent = fav ? '♥' : '♡';
  $('s-fav').classList.toggle('on', fav); $('s-fav').setAttribute('aria-pressed', fav);
  $('s-fav').title = fav ? 'Buang dari kegemaran' : 'Tambah ke kegemaran';
  $('s-fav').setAttribute('aria-label', $('s-fav').title);
  $('s-credit').hidden = !s.info;
  if (s.info) Object.assign($('s-credit').firstChild, { href: s.info, textContent: `Mutopia, ${s.license}` });
}
const savePrefs = () => save('prefs', prefs);
setup.addEventListener('input', e => {
  const t = e.target;
  prefs[t.name] = t.type === 'checkbox' ? t.checked : t.name === 'speed' ? Number(t.value) : t.value;
  savePrefs(); renderSetup();
  if (t.name === 'tier') renderList(); // bintang mengikut tahap
});
setup.addEventListener('submit', e => { e.preventDefault(); start(); });
$('search').oninput = renderList;
$('s-story').ontoggle = e => { prefs.story = e.target.open; savePrefs(); };
$('s-fav').onclick = () => toggleFav(current().id);
$('remove').onclick = async () => {
  const s = current();
  if (!confirm(`Buang “${s.title}” daripada senarai?`)) return;
  await removeSong(s.id);
  own = own.filter(o => o !== s);
  if (favs.delete(s.id)) save('favs', [...favs]);
  saveHistory(forget(history, s.id));
  saveWeak(forgetWeak(weakBars, s.id));
  for (const k of [s.id, `${s.id}:easy`, `${s.id}:medium`]) delete best[k];
  save('best', best);
  prefs.song = SONGS[0].id; savePrefs(); renderList(); renderSetup();
};

// ---------- Carian Mutopia ----------
let online = { q: '', start: 0, run: 0 };
for (const name of ['Beethoven', 'Bach', 'Mozart', 'Chopin', 'Schumann', 'Satie', 'Joplin']) {
  const b = el('button', name); b.type = 'button';
  b.onclick = () => findOnline(name);
  $('composers').append(b);
}
async function findOnline(q, start = 0) {
  if (prefs.tab !== 'online') showView('online');
  const run = online.run + 1;
  online = { q, start, run };
  if (!start) $('results').replaceChildren();
  $('more').hidden = true;
  $('on-msg').textContent = `Mencari “${q}”…`;
  $('results').setAttribute('aria-busy', 'true');
  let found;
  try { found = await searchOnline(q, start, $('piano-only').checked); }
  catch { if (run === online.run) $('results').removeAttribute('aria-busy'), $('on-msg').textContent = 'Tak dapat hubungi Mutopia. Semak internet dan cuba lagi.'; return; }
  if (run !== online.run) return; // ada carian lebih baru
  $('results').removeAttribute('aria-busy');
  $('results').append(...found.items.map(resultRow));
  $('more').hidden = !found.more;
  const n = $('results').children.length;
  $('on-msg').textContent = n ? `${n}${found.more ? '+' : ''} lagu untuk “${q}”` : `Tiada “${q}” di Mutopia. Cuba nama komposer, atau tajuk dalam bahasa Inggeris.`;
}
function resultRow(item) {
  const li = el('li'), b = el('button'), name = el('span');
  b.type = 'button';
  b.className = 'pick';
  name.append(el('b', item.title), el('small', [item.by, item.opus, item.instrument].filter(Boolean).join(', ')));
  const act = el('em', own.some(s => s.source === item.path) ? 'Sudah ada' : 'Tambah');
  b.append(name, act);
  b.onclick = () => acquire(item, b, act);
  li.append(b); return li;
}
async function acquire(item, b, act) {
  let songs = own.filter(s => s.source === item.path);
  if (!songs.length) {
    b.disabled = true; act.textContent = 'Memuat turun…';
    try { songs = await fetchSongs(item); }
    catch { act.textContent = 'Gagal, cuba lagi'; return; }
    finally { b.disabled = false; }
    try { for (const s of songs) await addSong(s); } catch { toast('Lagu boleh dimainkan sekarang, tetapi tidak dapat disimpan.'); }
    own.unshift(...songs);
    if (favs.delete(item.path)) { songs.forEach(s => favs.add(s.id)); save('favs', [...favs]); }
    toast(songs.length > 1 ? `${songs.length} bahagian ditambah ke senarai awak.` : `“${item.title}” ditambah ke senarai awak.`);
  }
  act.textContent = 'Sudah ada';
  prefs.song = songs[0].id; savePrefs();
  const was = b.getBoundingClientRect().top; // kekalkan kedudukan skrol walaupun senarai di atas bertambah
  renderList(); renderSetup();
  // Baris dalam senarai utama dibina semula; ikut baris baru jika yang lama sudah tiada.
  const row = b.isConnected ? b : $('list').querySelector('.pick[aria-pressed=true]');
  const box = getComputedStyle($('scroll')).display === 'contents' ? document.scrollingElement : $('scroll'); // skrin sempit menatal seluruh halaman
  if (row) box.scrollTop += row.getBoundingClientRect().top - was;
}
$('find').onsubmit = e => { e.preventDefault(); const q = $('search').value.trim(); if (q) findOnline(q); else $('search').focus(); };
$('more').onclick = () => findOnline(online.q, online.start + 10);
$('piano-only').onchange = () => { if (online.q) findOnline(online.q); };

// ---------- Permainan ----------
function start(log = true) {
  const s = current();
  take = { id: s.id, tier: prefs.tier, hand: setup.elements.hand.value };
  sound.unlockSound(); sound.allOff(); learn.hide();
  engine = new Engine(version(s), { mode: prefs.mode, hand: setup.elements.hand.value, speed: prefs.speed, anyOctave: prefs.anyOctave }, {
    auto: n => { if (prefs.bass || engine.mode === 'demo') sound.noteOn(n.m, engine.mode === 'demo' ? 85 : 75, n.d / engine.speed); stage.flash(n.m, engine.mode === 'demo' && !n.backing ? n.hand : 'auto'); },
    miss: n => stage.pop(n.m, 'Terlepas', 'bad'),
    end: () => loop ? lap() : finish(),
  });
  setupLoop(s);
  if (log) saveHistory(played(history, s.id));
  stage.setRange(rangeFor(engine.notes, prefs.full));
  $('library').hidden = true; $('game').hidden = false;
  stage.resize();
  $('g-title').textContent = s.title;
  showMode();
  document.querySelector('.stats').hidden = prefs.mode === 'demo';
  document.activeElement?.blur();
  showPlanStrip();
  pause(false);
}
function pause(on, why = 'Dijeda. Tekan Space untuk sambung') {
  paused = on;
  $('game').classList.toggle('playing', !on);
  $('pause').textContent = on ? 'Sambung' : 'Jeda';
  $('hint').textContent = on ? why : '';
  if (on) { sound.allOff(); flush(); }
}
const showMode = () => { $('g-mode').textContent = `${TIER[prefs.tier]}, ${MODE[engine.mode].toLowerCase()}, ${percent(engine.speed)}`; };
function restart() { $('d-end').close(); sound.allOff(); engine.seek(loop ? engine.range[0] : 0); pause(false); }

// ---------- Ulang bahagian ----------
const percent = speed => `${Math.round(speed * 100)}%`;
function setupLoop(s) {
  parts = sections(s.bars, engine.duration); loop = null;
  $('lp-unit').textContent = parts.unit;
  for (const id of ['lp-from', 'lp-to']) $(id).replaceChildren(...parts.edges.slice(1).map((_, i) => new Option(i + 1, i)));
  showLoop();
}
function setLoop(from, to) {
  const last = parts.edges.length - 2;
  loop = { from: Math.min(from, last), to: Math.min(Math.max(from, to), last) };
  engine.range = [parts.edges[loop.from], parts.edges[loop.to + 1]];
  engine.speed = engine.mode === 'demo' ? prefs.speed : startSpeed(prefs.speed);
  $('lp-msg').textContent = engine.mode === 'demo' ? 'Dengar bahagian ini berulang kali.' : 'Main bersih untuk naik 5%.';
  showLoop(); restart();
}
function stopLoop() {
  const from = engine.range[0];
  loop = null; engine.range = null; engine.speed = prefs.speed;
  showLoop(); sound.allOff(); engine.seek(from); pause(false);
}
function showLoop() {
  showPlanStrip();
  $('loop').hidden = !loop; $('seek').disabled = !!loop;
  $('game').classList.toggle('looping', !!loop);
  $('loop-on').textContent = loop ? 'Tamat ulang' : 'Ulang bahagian';
  showMode();
  if (!loop) return;
  $('lp-from').value = loop.from; $('lp-to').value = loop.to;
  $('lp-next').disabled = loop.to >= parts.edges.length - 2;
  $('lp-speed').textContent = percent(engine.speed); $('lp-goal').textContent = `sasaran ${percent(prefs.speed)}`;
  $('lp-meter').style.setProperty('--v', engine.speed / prefs.speed);
  $('game').style.setProperty('--a', engine.range[0] / engine.duration);
  $('game').style.setProperty('--b', engine.range[1] / engine.duration);
}
// Satu pusingan tamat: kira kelajuan baru, kemudian ulang.
function lap() {
  const [a, b] = engine.range;
  if (engine.mode !== 'demo') {
    const r = nextSpeed(engine.speed, prefs.speed, { total: engine.total, accuracy: engine.accuracy(), waited: engine.waited, length: (b - a) / engine.speed });
    const now = percent(r.speed), acc = percent(engine.accuracy());
    engine.speed = r.speed;
    if (r.result === 'goal') saveWeak(clearWeak(weakBars, take, loop.from, loop.to));
    $('lp-msg').textContent = {
      up: `Bersih! Naik ke ${now}.`,
      goal: $('lp-next').disabled ? `Lancar pada ${now}!` : `Lancar pada ${now}! Cuba bahagian seterusnya.`,
      same: `${acc} tepat. Kekal ${now}, cuba tanpa silap.`,
      slow: `Semua betul, tetapi masih teragak-agak. Kekal ${now}.`,
      down: `${acc} tepat. Perlahan sedikit ke ${now}.`,
      weak: `${acc} tepat. Kekal ${now}, cuba bahagian yang lebih pendek.`,
      empty: 'Tiada not untuk tangan ini di sini. Pilih bahagian lain.',
    }[r.result];
  }
  engine.seek(a); showLoop();
}
$('loop-on').onclick = e => {
  e.currentTarget.blur();
  if (loop) { stopLoop(); return; }
  const i = sectionAt(parts.edges, engine.time);
  setLoop(i, i + 1);
};
$('lp-from').onchange = e => { e.target.blur(); const from = +e.target.value; setLoop(from, from > loop.to ? from + 1 : loop.to); };
$('lp-to').onchange = e => { e.target.blur(); const to = +e.target.value; setLoop(Math.min(loop.from, to), to); };
$('lp-next').onclick = e => { e.currentTarget.blur(); setLoop(loop.to + 1, loop.to + 1 + loop.to - loop.from); };
function leave() {
  flush();
  $('d-end').close(); sound.allOff(); engine = null; loop = null; planning = false;
  $('game').hidden = true; $('library').hidden = false;
  mini.resize(); renderList();
}
function finish() {
  flush();
  $('game').classList.remove('playing');
  if (engine.mode === 'demo') { leave(); return; }
  const stars = engine.stars(), s = current();
  // Rekod hanya untuk lagu yang dimainkan dari awal sampai habis.
  const whole = engine.total === engine.notes.filter(n => n.mine).length;
  if (whole) saveHistory(scored(history, s.id, engine.score, Math.round(engine.accuracy() * 100)));
  if (whole && stars > (best[bestKey(s)] || 0)) { best[bestKey(s)] = stars; save('best', best); }
  $('e-stars').textContent = starText(stars);
  $('e-stars').setAttribute('aria-label', `${stars} daripada 3 bintang`);
  $('e-title').textContent = stars === 3 ? 'Hebat!' : stars === 2 ? 'Bagus!' : 'Cuba lagi, perlahankan dulu kelajuan';
  $('e-score').textContent = engine.score;
  $('e-acc').textContent = `${Math.round(engine.accuracy() * 100)}%`;
  $('e-combo').textContent = engine.maxCombo;
  $('e-wrong').textContent = engine.wrong + engine.missed;
  const r = report(engine, parts.edges);
  saveWeak(recordWeak(weakBars, take, r, Date.now()));
  showReport(r);
  $('e-plan').textContent = planning ? planText('song') : '';
  $('d-end').showModal();
}
const SHOWN = 3; // bar lemah yang dipaparkan
function showReport({ weak, mixed, timing }) {
  $('e-report').hidden = !(engine.hits + engine.missed + engine.wrong); // lagu dilangkau tanpa dimainkan
  $('e-weak-h').textContent = weak.length ? `${parts.unit} yang perlu dilatih` : `Tiada ${parts.unit.toLowerCase()} yang lemah. Syabas!`;
  $('e-weak').replaceChildren(...weak.slice(0, SHOWN).map(b => {
    const why = [b.wrong && `${b.wrong} salah`, b.missed && `${b.missed} terlepas`, !b.wrong && !b.missed && `${Math.round(b.wait)} saat mencari key`];
    const li = el('li'), text = el('span'), go = el('button', 'Latih', 'quiet'), name = `${parts.unit} ${b.i + 1}`;
    text.append(el('b', name), el('small', why.filter(Boolean).join(', ')));
    go.setAttribute('aria-label', `Latih ${name.toLowerCase()}`);
    go.onclick = () => setLoop(b.i, b.i);
    li.append(text, go); return li;
  }));
  const more = weak.length - SHOWN, tips = [];
  if (more > 0) tips.push(`Ada ${more} ${parts.unit.toLowerCase()} lain yang juga ada masalah.`);
  if (mixed) {
    const octave = (mixed.want - mixed.got) % 12 === 0, name = octave ? fullName : m => noteName(m, prefs.solfa);
    tips.push(`Awak tekan ${name(mixed.got)} bila sepatutnya ${name(mixed.want)}, ${mixed.n} kali.`);
  }
  if (timing) tips.push(timing.lean === 'tepat' ? 'Rentak awak stabil.' : `Awak cenderung ${timing.lean}, sekitar ${timing.ms} ms.`);
  $('e-tips').replaceChildren(...tips.map(t => el('p', t)));
}
$('back').onclick = leave;
$('pause').onclick = e => { pause(!paused); e.currentTarget.blur(); };
$('restart').onclick = e => { restart(); e.currentTarget.blur(); };
$('e-again').onclick = () => { saveHistory(played(history, current().id)); restart(); };
$('e-lib').onclick = leave;
$('d-end').addEventListener('cancel', e => { e.preventDefault(); leave(); });
$('seek').oninput = () => { seeking = true; };
$('seek').onchange = e => { seeking = false; sound.allOff(); engine.seek(e.target.value / 1000 * engine.duration); e.target.blur(); };
$('seek').onkeydown = e => {
  const d = { ArrowLeft: -5, ArrowRight: 5 }[e.key];
  if (!d) return;
  e.preventDefault(); sound.allOff();
  engine.seek(Math.max(0, Math.min(engine.duration, engine.time + (d + 2.5) * engine.speed))); // 2.5 = kiraan masuk yang ditolak oleh Engine.seek
};
document.addEventListener('visibilitychange', () => { if (document.hidden && engine && !engine.finished) pause(true); });

// Gelombang dan objek player; ikut jari semasa diseret.
function showProgress() {
  const p = $('seek').value / 1000, total = engine.duration / engine.speed;
  $('game').style.setProperty('--p', p);
  $('g-left').textContent = clock(total * (1 - p));
  $('seek').setAttribute('aria-valuetext', `${clock(total * p)} daripada ${clock(total)}`);
}
let last = performance.now();
function frame(now) {
  const dt = Math.min(0.1, (now - last) / 1000);
  if (engine && !paused && !engine.finished && engine.mode !== 'demo' && lastPress && now - lastPress < IDLE) tally(loop ? 'weak' : 'song', Math.min(1, (now - last) / 1000));
  last = now;
  if (engine) {
    if (!paused) engine.tick(dt);
  }
  if (engine) { // tick boleh menamatkan demo
    stage.draw({ engine, pressed, solfa: prefs.solfa });
    if (!seeking) $('seek').value = Math.max(0, engine.time / engine.duration * 1000);
    showProgress();
    $('g-score').textContent = engine.score;
    $('g-combo').textContent = engine.combo;
    $('g-acc').textContent = `${Math.round(engine.accuracy() * 100)}%`;
  } else mini.draw({ pressed, solfa: prefs.solfa, marks: learn.inLesson ? learn.marks : null, names: !learn.inLesson });
  requestAnimationFrame(frame);
}

// ---------- Pelan harian ----------
const IDLE = 10000; // ms tanpa tekanan sebelum masa latihan berhenti dikira
const STEP = { read: 'Baca not', weak: 'Bar lemah', song: 'Main lagu' };
const songOf = id => allSongs().find(s => s.id === id);
const openWeak = () => weakBars.filter(e => songOf(e.id));
const planNow = () => planFor(load('plan', null), dateOf(), openWeak().length > 0);
const minutes = (plan, id) => `${Math.min(plan.goal[id] / 60, Math.floor(plan.secs[id] / 60 + 1e-6))}/${plan.goal[id] / 60} minit`;
const nextWeak = () => pickWeak(openWeak().filter(e => !(loop && take && e.id === take.id && e.tier === take.tier && e.hand === take.hand && e.bar >= loop.from && e.bar <= loop.to)), dateOf());

function savePlan(plan) {
  if (allDone(plan) && !plan.paid) { plan = { ...plan, paid: true }; learn.earn(PLAN_XP); }
  save('plan', plan); return plan;
}
function saveWeak(list) {
  const had = weakBars.length, plan = planNow();
  weakBars = list; save('weak', list);
  if (had && !openWeak().length && plan.goal.weak) savePlan(fill(plan, 'weak')); // semua bar lemah sudah lancar
}
// Masa dikumpul dan disimpan kira-kira sekali sesaat, bukan setiap bingkai.
const bank = { id: null, secs: 0 };
function tally(id, secs) {
  if (bank.id !== id) { flush(); bank.id = id; }
  bank.secs += secs;
  if (bank.secs >= 1) flush();
}
function flush() {
  const { id, secs } = bank;
  bank.secs = 0;
  if (secs > 0) practise(id, secs);
}
const keep = (id, secs) => { if (secs > 0) save('minutes', log(load('minutes', {}), dateOf(), id, secs)); };
function practise(id, secs) {
  keep(id, secs);
  const plan = planNow();
  // Pelan tidak perlukan masa lebihan; bar lemah yang muncul selepas pelan bermula dikira esok.
  if (!plan.goal[id] || isDone(plan, id)) return;
  const now = savePlan(addTime(plan, id, secs));
  if (planning && (isDone(now, id) || Math.floor(now.secs[id]) !== Math.floor(plan.secs[id]))) showPlanStrip();
}
function planText(id) {
  const plan = planNow();
  if (allDone(plan)) return `Pelan hari ini siap! +${PLAN_XP} XP`;
  return isDone(plan, id) ? `${STEP[id]} siap untuk hari ini.` : `Pelan: ${STEP[id].toLowerCase()}, ${minutes(plan, id)}.`;
}
// Selepas satu pusingan baca not.
function readRound(secs) {
  keep('read', secs);
  const plan = savePlan(isDone(planNow(), 'read') ? planNow() : addTime(planNow(), 'read', secs));
  if (!planning) return null;
  const next = nextStep(plan, 'read');
  return { text: planText('read'), label: next && `Teruskan: ${STEP[next].toLowerCase()}`, go: isDone(plan, 'read') && next ? () => goPlan(next) : null };
}

function goPlan(id) {
  $('d-end').close();
  if (id === 'read') {
    if (engine) leave();
    showView('learn'); learn.startReading(); planning = true; return;
  }
  const entry = id === 'weak' ? nextWeak() ?? pickWeak(openWeak(), dateOf()) : null;
  if (id === 'weak' && !entry) { savePlan(fill(planNow(), 'weak')); const next = nextStep(planNow(), 'weak'); if (next) goPlan(next); else if (engine) leave(); else renderPlan(); return; }
  if (entry) Object.assign(prefs, { song: entry.id, tier: entry.tier, hand: entry.hand });
  if (prefs.mode === 'demo') prefs.mode = 'wait';
  savePrefs(); showView('all'); renderSetup();
  planning = true; start(id === 'song');
  planning = true; showPlanStrip(); // start() menutup pelajaran, dan itu mematikan pelan
  if (!entry) return;
  saveWeak(practised(weakBars, entry, dateOf()));
  setLoop(entry.bar, entry.bar); showPlanStrip();
}

// Jalur pelan di atas tiles.
function planMove() {
  const now = loop ? 'weak' : 'song', plan = planNow();
  if (loop && !isDone(plan, 'weak') && nextWeak()) return { label: 'Bar lemah lain', go: () => goPlan('weak') };
  const next = nextStep(plan, now);
  return next ? { label: `Teruskan: ${STEP[next].toLowerCase()}`, go: () => goPlan(next) } : { label: allDone(plan) ? 'Tamat' : 'Keluar', go: () => { leave(); showView('all'); } };
}
function showPlanStrip() {
  $('g-plan').hidden = !planning;
  if (!planning || !engine) return;
  const id = loop ? 'weak' : 'song', text = planText(id), move = planMove();
  if ($('gp-text').textContent !== text) $('gp-text').textContent = text;
  if ($('gp-next').textContent !== move.label) $('gp-next').textContent = move.label;
}
$('gp-next').onclick = e => { e.currentTarget.blur(); planMove().go(); };

// Kad di skrin utama.
function renderPlan() {
  const plan = planNow(), done = steps(plan).filter(id => isDone(plan, id)).length, weak = pickWeak(openWeak(), dateOf());
  const info = { read: 'Satu minit setiap pusingan', weak: weak ? `${sections(songOf(weak.id).bars, 1).unit} ${weak.bar + 1}, ${songOf(weak.id).title}` : 'Semua sudah lancar', song: current().title };
  $('p-state').textContent = allDone(plan) ? 'Siap. Jumpa esok!' : `${done}/${steps(plan).length} siap`;
  $('p-go').hidden = allDone(plan);
  $('p-go').textContent = Object.values(plan.secs).some(s => s > 0) ? 'Sambung' : 'Mula';
  $('p-steps').replaceChildren(...steps(plan).map(id => {
    const li = el('li'), b = el('button'), ok = isDone(plan, id);
    b.type = 'button'; b.classList.toggle('done', ok);
    b.append(el('b', `${ok ? '✓ ' : ''}${STEP[id]}`), el('small', minutes(plan, id)));
    b.title = info[id]; b.setAttribute('aria-label', `${STEP[id]}, ${info[id]}, ${minutes(plan, id)}${ok ? ', siap' : ''}`);
    b.style.setProperty('--v', Math.min(1, plan.secs[id] / plan.goal[id]));
    b.onclick = () => goPlan(id);
    li.append(b); return li;
  }));
}
$('p-go').onclick = () => { const id = nextStep(planNow()); if (id) goPlan(id); };

// ---------- Kemajuan ----------
const DAY = ['Isnin', 'Selasa', 'Rabu', 'Khamis', 'Jumaat', 'Sabtu', 'Ahad'];
const dayText = date => { const [, m, d] = date.split('-').map(Number); return `${d} ${MONTH[m - 1]}`; };
function table(head, rows) {
  const t = el('table'), line = (cells, tag) => { const r = el('tr'); r.append(...cells.map(c => el(tag, c))); return r; };
  const top = el('thead'), body = el('tbody');
  top.append(line(head, 'th')); body.append(...rows.map(r => line(r, 'td'))); t.append(top, body); return t;
}
function showProgressDialog() {
  const data = load('minutes', {}), today = dateOf(), days = weekDays(data, mondayOf(today), today), past = weeks(data, today), now = past.at(-1), diff = change(data, today);
  const rows = parts => KINDS.map(k => [STEP[k], parts[k] || 0]);
  $('k-total').textContent = minText(now.secs);
  $('k-diff').textContent = !past.some(w => w.secs) ? 'Belum ada latihan direkodkan. Carta mula terisi selepas awak berlatih.'
    : diff == null ? `${now.days} hari berlatih. Perbandingan bermula minggu depan.`
    : Math.abs(diff) < 60 ? 'Sama seperti minggu lepas setakat hari ini.'
    : `${minText(Math.abs(diff))} ${diff > 0 ? 'lebih' : 'kurang'} daripada minggu lepas setakat hari yang sama.`;
  $('k-week').replaceChildren(columns(days.map((d, i) => ({ label: 'Isn Sel Rab Kha Jum Sab Ahd'.split(' ')[i], title: `${DAY[i]}, ${dayText(d.date)}`, secs: d.secs, rows: rows(d.parts), now: d.date === today, future: d.future })), { label: 'Minit latihan setiap hari minggu ini', mark: { at: 15, text: 'Pelan 15' } }));
  $('k-trend').replaceChildren(columns(past.map(w => ({ label: w === now ? 'Ini' : dayText(w.start), title: w === now ? 'Minggu ini, belum tamat' : `Minggu bermula ${dayText(w.start)}`, secs: w.secs, rows: rows(w.parts), now: w === now })), { label: 'Minit latihan setiap minggu, lapan minggu' }));
  const head = ['', ...KINDS.map(k => STEP[k]), 'Jumlah'], cells = x => [...KINDS.map(k => minText(x.parts[k] || 0)), minText(x.secs)];
  $('k-table').replaceChildren(table(['Hari', ...head.slice(1)], days.filter(d => !d.future).map((d, i) => [DAY[i], ...cells(d)])), table(['Minggu', ...head.slice(1)], past.map(w => [w === now ? 'Ini' : dayText(w.start), ...cells(w)])));
  $('d-progress').showModal();
}
$('p-stats').onclick = showProgressDialog;

// ---------- Sandaran ----------
let restoring = null; // hasil gabungan yang menunggu pengesahan
const stored = () => Object.fromEntries(backup.KEYS.map(k => [k, load(k, null)]).filter(([, v]) => v != null));
function showBackup(preview = false) {
  const at = load('exported', 0);
  if (!preview) restoring = null;
  $('b-menu').hidden = preview; $('b-preview').hidden = !preview; $('b-go').hidden = !preview || !restoring.changed;
  $('b-close').textContent = preview && restoring.changed ? 'Batal' : 'Tutup';
  $('b-last').textContent = at ? `Eksport terakhir: ${whenText(at)}` : 'Belum pernah dieksport.';
  $('b-msg').textContent = '';
  if (!$('d-backup').open) $('d-backup').showModal();
}
$('k-backup').onclick = () => { $('d-progress').close(); showBackup(); };
$('b-export').onclick = async () => {
  $('b-msg').textContent = '';
  let songs;
  try { songs = await mySongs(); } catch { $('b-msg').textContent = 'Lagu awak tidak dapat dibaca, jadi fail tidak dibuat. Muat semula app dan cuba lagi.'; return; }
  const now = Date.now(), url = URL.createObjectURL(new Blob([JSON.stringify(backup.pack(stored(), songs, now))], { type: 'application/json' }));
  Object.assign(document.createElement('a'), { href: url, download: backup.fileName(dateOf()) }).click();
  setTimeout(() => URL.revokeObjectURL(url), 60000);
  save('exported', now); showBackup();
  $('b-last').textContent = `${backup.fileName(dateOf())} dihantar ke folder muat turun.`;
};
$('b-import').onclick = () => $('b-file').click();
$('b-file').onchange = e => { const f = e.target.files[0]; e.target.value = ''; if (f) openBackup(f); };
async function openBackup(f) {
  showBackup();
  try {
    const file = backup.read(await f.text()), s = backup.summary(file);
    restoring = backup.merge({ data: stored(), songs: await mySongs() }, file);
    $('b-when').textContent = file.at ? `Fail dari ${whenText(file.at).toLowerCase()} mengandungi:` : 'Fail ini mengandungi:';
    $('b-list').replaceChildren(...[['Masa latihan', minText(s.secs)], ['XP', s.xp], ['Pelajaran siap', s.lessons], ['Lagu dimainkan', s.played], ['Lagu ditambah sendiri', s.songs]].map(([k, v]) => {
      const d = el('div'); d.append(el('dt', k), el('dd', v)); return d;
    }));
    $('b-note').textContent = (restoring.changed ? 'Ia akan digabungkan dengan kemajuan dalam browser ini. Tiada yang dipadam.' : 'Semuanya sudah ada dalam browser ini.')
      + (file.skipped ? ` ${file.skipped} lagu rosak dilangkau.` : '');
    showBackup(true);
  } catch (e) { $('b-msg').textContent = e.message; }
}
$('b-go').onclick = async () => {
  $('b-go').disabled = true;
  try { await addSongs(restoring.songs); saveAll(restoring.data); }
  catch { $('b-msg').textContent = 'Tidak dapat disimpan. Ruang browser mungkin penuh. Kemajuan awak tidak berubah.'; $('b-go').disabled = false; return; }
  try { sessionStorage.setItem('tuts.note', 'Sandaran digabungkan.'); } catch { /* mesej sahaja */ }
  location.reload(); // semua keadaan dibaca semula daripada simpanan
};

// ---------- Sambungan ----------
document.querySelectorAll('dialog .close').forEach(b => { b.onclick = () => b.closest('dialog').close(); });
$('status').onclick = () => { $('c-msg').textContent = ''; $('d-connect').showModal(); };
async function connect(job) {
  const buttons = [$('c-ble'), $('c-usb'), $('c-all')];
  buttons.forEach(b => { b.disabled = true; });
  $('c-msg').textContent = '';
  try { if (await job()) $('d-connect').close(); else return false; }
  catch (e) { $('c-msg').textContent = e.message; }
  finally { buttons.forEach(b => { b.disabled = false; }); }
  return true;
}
$('c-ble').onclick = () => connect(() => piano.connectBluetooth());
$('c-all').onclick = () => connect(() => piano.connectBluetooth(true));
$('c-usb').onclick = async () => {
  if (await connect(() => piano.connectUsb()) === false) $('c-msg').textContent = 'Belum nampak piano USB. Pasang kabel dan hidupkan piano; app akan sambung sendiri.';
};
$('c-off').onclick = () => { piano.disconnect(); $('d-connect').close(); };

// ---------- Import MIDI ----------
let pending = null, queue = [], toastTimer;
function toast(text) { $('toast').textContent = text; clearTimeout(toastTimer); toastTimer = setTimeout(() => { $('toast').textContent = ''; }, 5000); }
$('import').onclick = () => $('file').click();
$('file').onchange = e => { queue.push(...e.target.files); e.target.value = ''; nextImport(); };
addEventListener('dragover', e => e.preventDefault());
addEventListener('drop', e => {
  e.preventDefault();
  if (engine) return;
  const files = [...e.dataTransfer.files], json = files.find(f => /\.json$/i.test(f.name));
  if (json && !learn.inLesson && !document.querySelector('dialog[open]:not(#d-backup)')) openBackup(json);
  queue.push(...files.filter(f => !/\.json$/i.test(f.name))); nextImport();
});

async function nextImport() {
  if ($('d-import').open || !queue.length) return;
  const file = queue.shift();
  let parts;
  try { parts = parseMidiFile(await file.arrayBuffer()); }
  catch (err) { toast(`${file.name}: ${err instanceof RangeError ? 'Fail MIDI ini rosak.' : err.message}`); nextImport(); return; }
  const roles = suggestRoles(parts);
  $('i-name').value = file.name.replace(/\.midi?$/i, '').replace(/[_-]+/g, ' ');
  $('i-msg').textContent = '';
  const selects = parts.map((p, i) => {
    const s = el('select');
    s.setAttribute('aria-label', p.name);
    for (const [v, t] of [['R', 'Tangan kanan'], ['L', 'Tangan kiri'], ['split', 'Bahagi dua tangan'], ['off', 'Abaikan']]) s.add(new Option(t, v));
    s.value = roles[i]; return s;
  });
  $('i-parts').replaceChildren(...parts.map((p, i) => {
    const li = el('li'), t = el('span', p.name);
    t.append(el('small', `${p.notes.length} not`)); li.append(t, selects[i]); return li;
  }));
  pending = { parts, selects };
  $('d-import').showModal();
}
$('d-import').addEventListener('close', () => { pending = null; nextImport(); });
$('i-save').onclick = async () => {
  const roles = pending.selects.map(s => s.value), notes = buildNotes(pending.parts, roles);
  if (!notes.length) { $('i-msg').textContent = 'Pilih sekurang-kurangnya satu bahagian.'; return; }
  const song = { id: `own-${crypto.randomUUID()}`, title: $('i-name').value.trim() || 'Lagu tanpa nama', by: 'Fail MIDI', notes, bars: buildBars(pending.parts, roles) };
  try { await addSong(song); } catch { toast('Lagu boleh dimainkan sekarang, tetapi tidak dapat disimpan.'); }
  own.unshift(song); prefs.song = song.id; savePrefs();
  $('search').value = ''; renderList(); renderSetup(); $('d-import').close();
};

renderShell(); renderSetup(); showView(prefs.tab);
mySongs().then(s => { own = s.reverse(); renderList(); renderSetup(); }).catch(() => {});
try { const note = sessionStorage.getItem('tuts.note'); if (note) { sessionStorage.removeItem('tuts.note'); toast(note); } } catch { /* mesej sahaja */ }
piano.autoUsb();
requestAnimationFrame(frame);
