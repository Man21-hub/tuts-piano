import { SONGS } from './songs.js';
import { PianoInput } from './piano-input.js';
import { parseMidiFile, suggestRoles, buildNotes } from './midi-file.js';
import { Engine } from './engine.js';
import { Stage, rangeFor } from './stage.js';
import { fullName, noteName } from './notes.js';
import * as sound from './sound.js';
import { arrange, difficulty, levelOf } from './arrange.js';
import { POPULAR_BUILTIN, POPULAR_ONLINE } from './popular.js';
import { searchOnline, fetchSongs, byline } from './mutopia-client.js';
import { load, save, mySongs, addSong, removeSong } from './store.js';

const $ = id => document.getElementById(id);
const el = (tag, text, cls) => { const e = document.createElement(tag); if (text != null) e.textContent = text; if (cls) e.className = cls; return e; };
const setup = $('setup');
const LEVEL = { 1: 'Mudah', 2: 'Sederhana', 3: 'Susah' };
const TIER = { easy: 'Mudah', medium: 'Sederhana', hard: 'Susah' };
const TIER_INFO = { easy: 'Melodi sahaja, satu not pada satu masa', medium: 'Melodi dengan bass ringkas', hard: 'Semua not asal' };
const MODE = { wait: 'Tunggu saya', rhythm: 'Ikut rentak', demo: 'Dengar dulu' };
const starText = n => '★'.repeat(n) + '☆'.repeat(3 - n);

const prefs = { tier: 'easy', tab: 'all', sort: 'easy', mode: 'wait', hand: 'R', speed: 1, solfa: false, anyOctave: false, full: false, echo: false, song: 'mary', ...load('prefs', {}) };
let best = load('best', {});
let own = [];
let engine = null, paused = false, seeking = false;
const pressed = new Set();
const mini = new Stage($('mini')), stage = new Stage($('stage'));
mini.setRange([36, 96]);

// ---------- Input: piano, tetikus, papan kekunci ----------
function onNote(m, vel, source = 'piano') {
  if (!vel) {
    pressed.delete(m);
    if (source !== 'piano' || prefs.echo) sound.noteOff(m);
    return;
  }
  pressed.add(m);
  if (source !== 'piano' || prefs.echo) sound.noteOn(m, vel);
  if (!engine) { $('heard').textContent = `Dikesan: ${fullName(m)} (${noteName(m, true)})`; return; }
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
const version = (s, tier = prefs.tier) => ({ ...s, notes: arrange(s.notes, tier) });
const bestKey = s => prefs.tier === 'hard' ? s.id : `${s.id}:${prefs.tier}`; // rekod berasingan bagi setiap tahap
const scores = new Map();
const scoreOf = s => { if (!scores.has(s.id)) scores.set(s.id, difficulty(s.notes)); return scores.get(s.id); };
const length = s => s.notes.reduce((m, n) => Math.max(m, n.t + n.d), 0);
const clock = s => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, '0')}`;

function catalogue() {
  const sources = new Set(own.map(s => s.source).filter(Boolean)), famous = new Set(POPULAR_ONLINE.map(p => p.path));
  const entries = allSongs().map(s => ({ song: s, title: s.title, by: s.by, score: scoreOf(s), own: own.includes(s), popular: POPULAR_BUILTIN.has(s.id) || famous.has(s.source) }));
  for (const p of POPULAR_ONLINE) if (!sources.has(p.path)) entries.push({ item: p, title: p.title, by: byline(p), score: p.score, popular: true });
  return entries;
}
function renderList() {
  const query = $('search').value.trim().toLowerCase(), cur = current();
  const order = { easy: (a, b) => a.score - b.score, hard: (a, b) => b.score - a.score, name: (a, b) => a.title.localeCompare(b.title, undefined, { numeric: true }) }[prefs.sort];
  const found = catalogue()
    .filter(e => prefs.tab === 'all' || e[prefs.tab])
    .filter(e => `${e.title} ${e.by}`.toLowerCase().includes(query)).sort(order);
  $('list').replaceChildren(...found.map(e => {
    const li = el('li'), b = el('button'), name = el('span'), by = el('small', e.by), level = levelOf(e.score);
    b.type = 'button';
    b.setAttribute('aria-pressed', e.song === cur);
    if (e.popular && prefs.tab !== 'popular') by.append(el('i', 'Pilihan ramai'));
    name.append(el('b', e.title), by);
    b.append(name, el('small', LEVEL[level], `level l${level}`));
    if (e.song) {
      const n = best[bestKey(e.song)] || 0, stars = el('span', starText(n), n ? 'stars' : 'stars none');
      stars.setAttribute('aria-label', n ? `${n} bintang` : 'Belum dimainkan');
      b.append(stars);
      b.onclick = () => { select(e.song); [...$('list').querySelectorAll('button')].forEach(o => o.setAttribute('aria-pressed', o === b)); };
    } else {
      const act = el('em', 'Tambah');
      b.append(act);
      b.onclick = () => acquire(e.item, b, act);
    }
    li.append(b); return li;
  }));
  if (!found.length) $('list').append(el('p', prefs.tab === 'own' && !own.length ? 'Belum ada. Cari online atau tambah fail MIDI.' : 'Tiada dalam senarai ini. Tekan Enter untuk cari online.'));
  for (const t of $('tabs').children) t.setAttribute('aria-pressed', t.dataset.tab === prefs.tab);
  $('sort').value = prefs.sort;
}
function select(s) { prefs.song = s.id; savePrefs(); renderSetup(); }
$('tabs').onclick = e => { if (e.target.dataset.tab) { prefs.tab = e.target.dataset.tab; savePrefs(); renderList(); $('scroll').scrollTop = 0; } };
$('sort').onchange = e => { prefs.sort = e.target.value; savePrefs(); renderList(); $('scroll').scrollTop = 0; };

function renderSetup() {
  const s = current(), v = version(s);
  const hands = new Set(v.notes.map(n => n.hand));
  for (const r of setup.elements.hand) r.disabled = r.value !== 'both' && !hands.has(r.value);
  $('s-title').textContent = s.title;
  $('s-info').textContent = `${clock(length(v) / prefs.speed)} minit, ${v.notes.length} not. Versi asal: ${LEVEL[levelOf(scoreOf(s))].toLowerCase()}`;
  setup.elements.tier.value = prefs.tier;
  $('s-tier').textContent = TIER_INFO[prefs.tier];
  setup.elements.mode.value = prefs.mode;
  setup.elements.hand.value = hands.has(prefs.hand) ? prefs.hand : 'both';
  setup.elements.speed.value = prefs.speed;
  for (const k of ['solfa', 'anyOctave', 'full', 'echo']) setup.elements[k].checked = prefs[k];
  $('s-speed').textContent = `${Math.round(prefs.speed * 100)}%`;
  $('remove').hidden = !own.includes(s);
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
$('remove').onclick = async () => {
  const s = current();
  if (!confirm(`Buang “${s.title}” daripada senarai?`)) return;
  await removeSong(s.id);
  own = own.filter(o => o !== s);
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
  const run = online.run + 1;
  online = { q, start, run };
  if (!start) $('results').replaceChildren();
  $('more').hidden = true;
  $('on-msg').textContent = `Mencari “${q}”…`;
  if (!start) $('online').scrollIntoView({ block: 'start' });
  let found;
  try { found = await searchOnline(q, start, $('piano-only').checked); }
  catch { if (run === online.run) $('on-msg').textContent = 'Tak dapat hubungi Mutopia. Semak internet dan cuba lagi.'; return; }
  if (run !== online.run) return; // ada carian lebih baru
  $('results').append(...found.items.map(resultRow));
  $('more').hidden = !found.more;
  const n = $('results').children.length;
  $('on-msg').textContent = n ? `${n}${found.more ? '+' : ''} lagu untuk “${q}”` : `Tiada “${q}” di Mutopia. Cuba nama komposer, atau tajuk dalam bahasa Inggeris.`;
}
function resultRow(item) {
  const li = el('li'), b = el('button'), name = el('span');
  b.type = 'button';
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
    toast(songs.length > 1 ? `${songs.length} bahagian ditambah ke senarai awak.` : `“${item.title}” ditambah ke senarai awak.`);
  }
  act.textContent = 'Sudah ada';
  prefs.song = songs[0].id; savePrefs();
  const was = b.getBoundingClientRect().top; // kekalkan kedudukan skrol walaupun senarai di atas bertambah
  renderList(); renderSetup();
  // Baris dalam senarai utama dibina semula; ikut baris baru jika yang lama sudah tiada.
  const row = b.isConnected ? b : $('list').querySelector('[aria-pressed=true]');
  if (row) $('scroll').scrollTop += row.getBoundingClientRect().top - was;
}
$('find').onsubmit = e => { e.preventDefault(); const q = $('search').value.trim(); if (q) findOnline(q); else $('search').focus(); };
$('more').onclick = () => findOnline(online.q, online.start + 10);
$('piano-only').onchange = () => { if (online.q) findOnline(online.q); };

// ---------- Permainan ----------
function start() {
  const s = current();
  sound.unlockSound(); sound.allOff();
  engine = new Engine(version(s), { mode: prefs.mode, hand: setup.elements.hand.value, speed: prefs.speed, anyOctave: prefs.anyOctave }, {
    auto: n => { sound.noteOn(n.m, engine.mode === 'demo' ? 85 : 55, n.d / engine.speed); stage.flash(n.m, engine.mode === 'demo' ? n.hand : 'auto'); },
    miss: n => stage.pop(n.m, 'Terlepas', 'bad'),
    end: finish,
  });
  stage.setRange(rangeFor(engine.notes, prefs.full));
  $('library').hidden = true; $('game').hidden = false;
  stage.resize();
  $('g-title').textContent = s.title;
  $('g-mode').textContent = `${TIER[prefs.tier]}, ${MODE[prefs.mode].toLowerCase()}, ${Math.round(prefs.speed * 100)}%`;
  document.querySelector('.stats').hidden = prefs.mode === 'demo';
  document.activeElement?.blur();
  pause(false);
}
function pause(on, why = 'Dijeda. Tekan Space untuk sambung') {
  paused = on;
  $('pause').textContent = on ? 'Sambung' : 'Jeda';
  $('hint').textContent = on ? why : '';
  if (on) sound.allOff();
}
function restart() { $('d-end').close(); engine.seek(0); pause(false); }
function leave() {
  $('d-end').close(); sound.allOff(); engine = null;
  $('game').hidden = true; $('library').hidden = false;
  mini.resize(); renderList();
}
function finish() {
  if (engine.mode === 'demo') { leave(); return; }
  const stars = engine.stars(), s = current();
  // Rekod hanya untuk lagu yang dimainkan dari awal sampai habis.
  if (engine.total === engine.notes.filter(n => n.mine).length && stars > (best[bestKey(s)] || 0)) { best[bestKey(s)] = stars; save('best', best); }
  $('e-stars').textContent = starText(stars);
  $('e-stars').setAttribute('aria-label', `${stars} daripada 3 bintang`);
  $('e-title').textContent = stars === 3 ? 'Hebat!' : stars === 2 ? 'Bagus!' : 'Cuba lagi, perlahankan dulu kelajuan';
  $('e-score').textContent = engine.score;
  $('e-acc').textContent = `${Math.round(engine.accuracy() * 100)}%`;
  $('e-combo').textContent = engine.maxCombo;
  $('e-wrong').textContent = engine.wrong + engine.missed;
  $('d-end').showModal();
}
$('back').onclick = leave;
$('pause').onclick = e => { pause(!paused); e.currentTarget.blur(); };
$('restart').onclick = e => { restart(); e.currentTarget.blur(); };
$('e-again').onclick = restart;
$('e-lib').onclick = leave;
$('d-end').addEventListener('cancel', e => { e.preventDefault(); leave(); });
$('seek').oninput = () => { seeking = true; };
$('seek').onchange = e => { seeking = false; sound.allOff(); engine.seek(e.target.value / 1000 * engine.duration); e.target.blur(); };
document.addEventListener('visibilitychange', () => { if (document.hidden && engine && !engine.finished) pause(true); });

let last = performance.now();
function frame(now) {
  const dt = Math.min(0.1, (now - last) / 1000);
  last = now;
  if (engine) {
    if (!paused) engine.tick(dt);
  }
  if (engine) { // tick boleh menamatkan demo
    stage.draw({ engine, pressed, solfa: prefs.solfa });
    if (!seeking) $('seek').value = Math.max(0, engine.time / engine.duration * 1000);
    $('g-score').textContent = engine.score;
    $('g-combo').textContent = engine.combo;
    $('g-acc').textContent = `${Math.round(engine.accuracy() * 100)}%`;
  } else mini.draw({ pressed, solfa: prefs.solfa });
  requestAnimationFrame(frame);
}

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
addEventListener('drop', e => { e.preventDefault(); if (!engine) { queue.push(...e.dataTransfer.files); nextImport(); } });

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
  const notes = buildNotes(pending.parts, pending.selects.map(s => s.value));
  if (!notes.length) { $('i-msg').textContent = 'Pilih sekurang-kurangnya satu bahagian.'; return; }
  const song = { id: `own-${crypto.randomUUID()}`, title: $('i-name').value.trim() || 'Lagu tanpa nama', by: 'Fail MIDI', notes };
  try { await addSong(song); } catch { toast('Lagu boleh dimainkan sekarang, tetapi tidak dapat disimpan.'); }
  own.unshift(song); prefs.song = song.id; savePrefs();
  $('search').value = ''; renderList(); renderSetup(); $('d-import').close();
};

renderList(); renderSetup();
mySongs().then(s => { own = s.reverse(); renderList(); renderSetup(); }).catch(() => {});
piano.autoUsb();
requestAnimationFrame(frame);
