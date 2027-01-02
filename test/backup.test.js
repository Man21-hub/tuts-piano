import test from 'node:test';
import assert from 'node:assert/strict';
import { KEYS, pack, read, merge, summary } from '../app/backup.js';

const song = (id, title = 'Lagu', m = 60) => ({ id, title, by: 'X', notes: [{ t: 0, d: 1, m, hand: 'R' }], bars: [0] });
const full = () => ({
  prefs: { tier: 'hard', theme: 'vinil', song: 'own-a', speed: 0.8 }, best: { mary: 3, 'own-a:easy': 2 }, favs: ['mary', 'own-a'],
  history: [{ id: 'own-a', n: 4, at: 2000, score: 900, acc: 0.9 }, { id: 'mary', n: 2, at: 1000 }], lessons: ['a', 'b'],
  learn: { xp: 120, streak: 5, last: '2027-01-01', today: 20 }, sight: { clef: 'bass', ledger: true, notes: { 'bass:C3': { n: 9, miss: 0.2, ms: 900 } }, best: { 'bass+': 20 } },
  weak: [{ id: 'own-a', tier: 'easy', hand: 'R', bar: 2, score: 3, at: 2100 }],
  plan: { date: '2027-01-01', goal: { read: 180, weak: 0, song: 720 }, secs: { read: 60, weak: 0, song: 100 }, paid: false },
  minutes: { '2026-12-31': { song: 300 }, '2027-01-01': { read: 60, song: 100 } },
});
const file = (data = full(), songs = [song('own-a')]) => read(JSON.stringify(pack(data, songs, 5000)));
const empty = () => ({ data: {}, songs: [] });

test('Sandaran: pusingan penuh ke browser kosong memulihkan semuanya', () => {
  const r = merge(empty(), file());
  assert.deepEqual(r.data, full()); assert.deepEqual(r.songs, [song('own-a')]); assert.equal(r.changed, true);
  assert.deepEqual(summary(file()), { songs: 1, lessons: 2, played: 2, xp: 120, secs: 460 });
});
test('Sandaran: import fail sama sekali lagi tidak mengubah apa-apa', () => {
  const r = merge({ data: full(), songs: [song('own-a')] }, file());
  assert.equal(r.changed, false);
  const turned = full(); turned.sight = Object.fromEntries(Object.entries(turned.sight).reverse());
  assert.equal(merge({ data: turned, songs: [song('own-a')] }, file()).changed, false); assert.deepEqual(r.data, full());
});
test('Sandaran: fail lama tidak menurunkan kemajuan baru atau menghidupkan bar yang sudah lancar', () => {
  const now = full();
  Object.assign(now, { best: { mary: 2, 'own-a:easy': 3 }, lessons: ['a', 'b', 'c'], weak: [], minutes: { '2027-01-01': { read: 200 } } });
  now.history[0] = { id: 'own-a', n: 6, at: 9000, score: 990, acc: 1 }; now.prefs.theme = 'merah'; now.learn = { xp: 200, streak: 6, last: '2027-01-02', today: 10 };
  const { data } = merge({ data: now, songs: [song('own-a')] }, file());
  assert.deepEqual(data.best, { mary: 3, 'own-a:easy': 3 }); assert.deepEqual(data.lessons, ['a', 'b', 'c']); assert.deepEqual(data.weak, []);
  assert.equal(data.history[0].score, 990); assert.equal(data.prefs.theme, 'merah'); assert.deepEqual(data.learn, now.learn);
  assert.deepEqual(data.minutes, { '2027-01-01': { read: 200, song: 100 }, '2026-12-31': { song: 300 } });
});
test('Sandaran: streak bersambung jika berlatih sebelum sempat import', () => {
  const join = (last, streak) => merge({ data: { learn: { xp: 10, streak, last, today: 10 } }, songs: [] }, file()).data.learn;
  assert.deepEqual(join('2027-01-02', 1), { xp: 120, streak: 6, last: '2027-01-02', today: 10 });
  assert.equal(join('2027-01-03', 1).streak, 1); assert.equal(join('2027-01-03', 2).streak, 7);
});
test('Sandaran: lagu yang ditambah semula tidak berganda', () => {
  const r = merge({ data: {}, songs: [song('own-baru')] }, file());
  assert.deepEqual(r.songs, []); assert.deepEqual(r.data.favs, ['mary', 'own-baru']); assert.equal(r.data.best['own-baru:easy'], 2);
  assert.equal(r.data.history[0].id, 'own-baru'); assert.equal(r.data.weak[0].id, 'own-baru'); assert.equal(r.data.prefs.song, 'own-baru');
});
test('Sandaran: fail asing ditolak dan nilai rosak dibuang', () => {
  assert.throws(() => read('MThd'), /rosak/); assert.throws(() => read('null'), /bukan/); assert.throws(() => read('{"app":"lain"}'), /bukan/);
  assert.throws(() => read('{"app":"tuts","version":99}'), /lebih baru/);
  const bad = { prefs: { theme: 'x', speed: 99, constructor: 1 }, best: { mary: 50 }, favs: [1], history: [null, { id: 'a' }], lessons: 'x', learn: { xp: 'banyak' }, sight: 5, weak: [{}], plan: { date: 'esok' }, minutes: { esok: {}, '2027-01-01': { song: -5, lain: 3 } } };
  const r = file(bad, [null, { id: 'mary', title: 'Palsu', notes: [] }, { ...song('own-b'), info: 'javascript:alert(1)' }]);
  assert.deepEqual(r.data, { prefs: {}, best: {}, favs: [], history: [], lessons: [], learn: { xp: 0, streak: 0, last: '', today: 0 }, sight: { notes: {}, best: {} }, weak: [], plan: null, minutes: { '2027-01-01': {} } });
  assert.equal(r.skipped, 2); assert.equal(r.songs[0].info, undefined);
  assert.deepEqual(Object.keys(read('{"app":"tuts","version":1}').data), KEYS);
});
