import test from 'node:test';
import assert from 'node:assert/strict';
import { LESSONS } from '../app/theory.js';
import { Exercise, judgeTaps, onsetsOf } from '../app/exercise.js';
import { parsePart, SONGS } from '../app/songs.js';
import { toMidi } from '../app/notes.js';
import { arrange, backing } from '../app/arrange.js';
import { Engine } from '../app/engine.js';

test('Kursus: semua notasi sah dan setiap latihan boleh disiapkan ikut petunjuk', () => {
  assert.equal(new Set(LESSONS.map(l => l.id)).size, LESSONS.length);
  for (const l of LESSONS) {
    parsePart(l.listen, 'R', 100);
    for (const s of [l.keys, l.staff]) if (s) s.split(' ').map(toMidi);
    for (const t of l.tasks) {
      if (t.type === 'quiz') { assert.equal(new Set(t.options).size, 3, t.ask); continue; }
      if (t.type === 'tap') { const e = onsetsOf(t.pattern); assert.ok(judgeTaps(e, e).pass); continue; }
      const x = new Exercise(t);
      for (let i = 0; i < 20 && !x.done; i++) for (const m of x.hints()) if (!x.done) assert.equal(x.press(m, i), 'ok', `${l.id}: ${t.ask}`);
      assert.ok(x.done, `${l.id}: ${t.ask}`);
    }
  }
});
test('Kursus: skala ikut resipi semitone', () => {
  const gaps = s => s.split(' ').map(toMidi).map((m, i, a) => i ? m - a[i - 1] : 0).slice(1).join('');
  const all = LESSONS.flatMap(l => l.tasks);
  for (const t of all.filter(t => /^Skala . major/.test(t.ask))) assert.equal(gaps(t.notes), '2212221', t.ask);
  const of = ask => gaps(all.find(t => t.ask === ask).notes);
  assert.equal(of('A natural minor'), '2122122'); assert.equal(of('D Dorian'), '2122212'); assert.equal(of('C Mixolydian'), '2212212');
});
test('Latihan: salah, chord, inversion', () => {
  const x = new Exercise({ type: 'chord', notes: 'E4 G4 C5', bass: 'E' });
  assert.equal(x.press(61, 0), 'wrong');
  x.press(60, 0); x.press(64, 1); assert.equal(x.press(67, 2), 'bass');
  x.press(64, 0); x.press(67, 1); x.press(72, 9000); assert.ok(!x.done); // terlalu lambat
  x.press(64, 9001); x.press(67, 9002); assert.ok(x.done);
  const f = new Exercise({ type: 'find', note: 'C4', count: 2 });
  f.press(60); assert.equal(f.press(60), 'again'); f.press(48); assert.ok(f.done);
});
test('Rentak: lewat sekata dimaafkan, tertinggal atau berlebihan tidak', () => {
  const e = [0, .8, 1.2, 1.6];
  assert.ok(judgeTaps(e, e.map(t => t + .1)).pass);
  assert.ok(!judgeTaps(e, [0, .8, 1.6]).pass);
  assert.ok(!judgeTaps(e, [...e, 2]).pass);
  assert.ok(!judgeTaps(e, []).pass);
});
test('Bass: tahap mudah membunyikan semua not kiri, pengguna hanya main melodi', () => {
  const s = SONGS.find(x => x.id === 'twinkle'), easy = arrange(s.notes, 'easy'), back = backing(s.notes, easy);
  assert.equal(back.length, s.notes.filter(n => n.hand === 'L').length);
  const heard = [], e = new Engine({ notes: [...easy, ...back].sort((a, b) => a.t - b.t) }, { mode: 'wait' }, { auto: n => heard.push(n) });
  for (let i = 0; i < 20000 && !e.finished; i++) { e.tick(.016); if (e.waiting) e.targets().forEach(n => e.press(n.m)); }
  assert.equal(e.hits, easy.length); assert.equal(heard.length, back.length);
  assert.equal(backing(s.notes, arrange(s.notes, 'hard')).length, 0);
});
