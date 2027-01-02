// Sandaran: satu fail JSON berisi semua kemajuan dan lagu import. Tanpa DOM.
// Import menggabung, tidak memadam. Mengimport fail yang sama dua kali tidak mengubah apa-apa.
import { shift, KINDS } from './minutes.js';
import { EMPTY } from './progress.js';

export const KEYS = ['prefs', 'best', 'favs', 'history', 'lessons', 'learn', 'sight', 'weak', 'plan', 'minutes'];
const VERSION = 1, HISTORY = 200;
const TIERS = ['easy', 'medium', 'hard'], HANDS = ['R', 'L', 'both'];

export const pack = (data, songs, at) => ({ app: 'tuts', version: VERSION, at, data, songs });
export const fileName = date => `tuts-sandaran-${date}.json`;

// ---------- Semakan fail. Nilai yang tidak sah dibuang, supaya fail rosak tidak merosakkan app. ----------
const num = (v, min = 0, max = Infinity) => Number.isFinite(v) && v >= min && v <= max;
const text = v => typeof v === 'string' && v.length > 0 && v.length < 500;
const date = v => typeof v === 'string' && /^\d{4}-\d\d-\d\d$/.test(v);
const obj = v => v && typeof v === 'object' && !Array.isArray(v) ? v : {};
const list = (v, ok) => Array.isArray(v) ? v.filter(ok) : [];
const only = (v, ok) => Object.fromEntries(Object.entries(obj(v)).filter(([k, x]) => ok(x, k)));
const take = (v, keys) => Object.fromEntries(keys.filter(k => v[k] !== undefined).map(k => [k, v[k]]));
const parts = v => only(v, (x, k) => KINDS.includes(k) && num(x));

const PREFS = {
  tier: v => TIERS.includes(v), hand: v => HANDS.includes(v), mode: v => ['wait', 'rhythm', 'demo'].includes(v), theme: v => ['ungu', 'merah', 'vinil'].includes(v),
  sort: v => ['easy', 'hard', 'name'].includes(v), speed: v => num(v, 0.3, 1.5), song: text,
  ...Object.fromEntries(['side', 'bass', 'solfa', 'anyOctave', 'full', 'echo', 'story'].map(k => [k, v => typeof v === 'boolean'])),
};
const CHECK = {
  prefs: v => only(v, (x, k) => Object.hasOwn(PREFS, k) && PREFS[k](x)),
  best: v => only(v, x => [1, 2, 3].includes(x)),
  favs: v => list(v, text),
  history: v => list(v, e => text(e?.id) && num(e.n, 1) && num(e.at, 0, 8e15))
    .map(e => ({ id: e.id, n: e.n, at: e.at, ...(num(e.score) && num(e.acc) ? { score: e.score, acc: e.acc } : {}) })),
  lessons: v => list(v, text),
  learn: v => { const s = { ...EMPTY, ...obj(v) }; return num(s.xp) && num(s.streak) && num(s.today) && date(s.last) ? take(s, Object.keys(EMPTY)) : { ...EMPTY }; },
  sight: v => ({
    ...(['treble', 'bass', 'both'].includes(obj(v).clef) ? { clef: v.clef } : {}), ...(typeof obj(v).ledger === 'boolean' ? { ledger: v.ledger } : {}),
    notes: only(obj(v).notes, (x, k) => /^(treble|bass):[A-G]\d$/.test(k) && num(x?.n) && num(x.miss, 0, 1) && (x.ms === null || num(x.ms))),
    best: only(obj(v).best, x => num(x)),
  }),
  weak: v => list(v, e => text(e?.id) && TIERS.includes(e.tier) && HANDS.includes(e.hand) && Number.isInteger(e.bar) && num(e.bar) && num(e.score) && num(e.at))
    .map(e => take(e, ['id', 'tier', 'hand', 'bar', 'score', 'at', 'on'])),
  plan: v => date(v?.date) && KINDS.every(k => num(v.goal?.[k]) && num(v.secs?.[k])) ? { date: v.date, goal: parts(v.goal), secs: parts(v.secs), paid: v.paid === true } : null,
  minutes: v => Object.fromEntries(Object.entries(only(v, (_, k) => date(k))).map(([k, x]) => [k, parts(x)])),
};
const note = n => num(n?.t) && num(n.d) && n.d > 0 && Number.isInteger(n.m) && num(n.m, 0, 127) && ['R', 'L'].includes(n.hand);
function song(s) {
  if (!/^own-[\w-]+$/.test(s?.id) || !text(s.title) || !Array.isArray(s.notes) || !s.notes.length || !s.notes.every(note)) return null;
  const out = { id: s.id, title: s.title, by: text(s.by) ? s.by : '', notes: s.notes, bars: list(s.bars, t => num(t)) };
  if (text(s.source)) out.source = s.source;
  if (text(s.info) && s.info.startsWith('https://')) Object.assign(out, { info: s.info, license: text(s.license) ? s.license : '' });
  return out;
}

// Pulangkan { at, data, songs, skipped }, atau baling Error dengan sebab yang boleh dipaparkan.
export function read(raw) {
  let f;
  try { f = JSON.parse(raw); } catch { throw new Error('Fail ini rosak atau bukan fail sandaran Tuts.'); }
  if (f?.app !== 'tuts' || !num(f.version, 1)) throw new Error('Ini bukan fail sandaran Tuts.');
  if (f.version > VERSION) throw new Error('Fail ini dibuat oleh versi Tuts yang lebih baru.');
  const all = list(f.songs, () => true), songs = all.map(song).filter(Boolean);
  return { at: num(f.at, 0, 8e15) ? f.at : null, data: Object.fromEntries(KEYS.map(k => [k, CHECK[k](obj(f.data)[k])])), songs, skipped: all.length - songs.length };
}

// ---------- Gabungan ----------
const most = (a, b) => { const out = { ...a }; for (const k in b) out[k] = Math.max(out[k] || 0, b[k]); return out; };
const union = (a, b) => [...new Set([...a, ...b])];

// Streak ialah julat hari. Jika dua julat bersambung, ia menjadi satu.
function joinLearn(a, b) {
  if (!a.last || !b.last) return a.last ? a : b;
  const [now, old] = b.last > a.last ? [b, a] : [a, b], xp = Math.max(a.xp, b.xp);
  let streak = now.streak;
  for (let gap = 0; gap <= now.streak; gap++) if (shift(now.last, -gap) === old.last) streak = Math.max(streak, gap + old.streak);
  return { xp, streak, last: now.last, today: now.last === old.last ? Math.max(a.today, b.today) : now.today };
}
function joinHistory(a, b) {
  const out = new Map(a.map(e => [e.id, e]));
  for (const e of b) { const m = out.get(e.id); out.set(e.id, m ? { ...(e.at > m.at ? e : m), n: Math.max(m.n, e.n) } : e); }
  return [...out.values()].sort((x, y) => y.at - x.at).slice(0, HISTORY);
}
// Bar lemah bagi satu lagu diambil daripada pihak yang terakhir memainkannya, supaya bar yang sudah lancar tidak muncul semula.
function joinWeak(a, b, ha, hb) {
  const at = (h, id) => h.find(e => e.id === id)?.at ?? -1, mine = new Set(a.map(e => e.id));
  const theirs = id => at(hb, id) > at(ha, id) || (at(ha, id) < 0 && !mine.has(id));
  return [...a.filter(e => !theirs(e.id)), ...b.filter(e => theirs(e.id))];
}
function joinPlan(a, b) {
  if (!a || !b) return a ?? b;
  if (a.date !== b.date) return b.date > a.date ? b : a;
  return { ...a, secs: most(a.secs, b.secs), paid: a.paid || b.paid };
}
function joinSight(a, b) {
  const notes = { ...a.notes };
  for (const k in b.notes) if (!(notes[k]?.n >= b.notes[k].n)) notes[k] = b.notes[k];
  return { ...b, ...a, notes, best: most(a.best, b.best) };
}

// Lagu yang sama tetapi id berbeza (ditambah semula selepas data dipadam): guna id yang sudah ada.
function rename(data, ids) {
  if (!ids.size) return data;
  const to = id => ids.get(id) ?? id, move = l => l.map(e => ({ ...e, id: to(e.id) }));
  return { ...data, favs: data.favs.map(to), history: move(data.history), weak: move(data.weak),
    best: Object.fromEntries(Object.entries(data.best).map(([k, v]) => { const [id, ...rest] = k.split(':'); return [[to(id), ...rest].join(':'), v]; })),
    prefs: data.prefs.song ? { ...data.prefs, song: to(data.prefs.song) } : data.prefs };
}

// Teks yang sama untuk data yang sama, tanpa mengira susunan medan.
const flat = v => JSON.stringify(v, (_, x) => x && typeof x === 'object' && !Array.isArray(x) ? Object.fromEntries(Object.entries(x).sort(([p], [q]) => p < q ? -1 : 1)) : x);

// mine: { data, songs } dalam browser; file: hasil read(). Pulangkan data gabungan dan lagu yang perlu ditambah.
export function merge(mine, file) {
  const a = Object.fromEntries(KEYS.map(k => [k, mine.data[k] ?? CHECK[k](undefined)]));
  a.sight = { ...a.sight, notes: a.sight.notes || {}, best: a.sight.best || {} };
  const print = s => `${s.title}\n${JSON.stringify(s.notes.map(n => [n.t, n.d, n.m, n.hand]))}`;
  const have = new Set(mine.songs.map(s => s.id)), known = new Map(mine.songs.map(s => [print(s), s.id])), ids = new Map(), songs = [];
  for (const s of file.songs) {
    if (have.has(s.id)) continue;
    const twin = known.get(print(s));
    if (twin) ids.set(s.id, twin); else { songs.push(s); have.add(s.id); }
  }
  const b = rename(file.data, ids);
  const fresh = !a.history.length && !a.lessons.length && !Object.keys(a.minutes).length && !Object.keys(a.sight.notes).length;
  const minutes = { ...a.minutes };
  for (const k in b.minutes) minutes[k] = most(minutes[k], b.minutes[k]);
  const data = {
    prefs: fresh ? { ...a.prefs, ...b.prefs } : a.prefs, // tetapan hanya dipulihkan dalam browser yang masih kosong
    best: most(a.best, b.best), favs: union(a.favs, b.favs), history: joinHistory(a.history, b.history), lessons: union(a.lessons, b.lessons),
    learn: joinLearn(a.learn, b.learn), sight: fresh ? joinSight(b.sight, a.sight) : joinSight(a.sight, b.sight),
    weak: joinWeak(a.weak, b.weak, a.history, b.history), plan: joinPlan(a.plan, b.plan), minutes,
  };
  return { data, songs, changed: songs.length > 0 || KEYS.some(k => flat(data[k]) !== flat(a[k])) };
}

export const summary = ({ data, songs }) => ({
  songs: songs.length, lessons: data.lessons.length, played: data.history.length, xp: data.learn.xp,
  secs: Object.values(data.minutes).reduce((s, d) => s + KINDS.reduce((t, k) => t + (d[k] || 0), 0), 0),
});
