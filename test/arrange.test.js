import test from 'node:test';
import assert from 'node:assert/strict';
import { arrange, difficulty, levelOf } from '../app/arrange.js';
import { SONGS } from '../app/songs.js';
import { POPULAR_BUILTIN, POPULAR_ONLINE } from '../app/popular.js';

const gaps = a => a.slice(1).map((n, i) => n.t - a[i].t);
test('Tahap: mudah satu not sahaja, sederhana di tengah, susah asal', () => {
  for (const s of SONGS) {
    const [e, m, h] = ['easy', 'medium', 'hard'].map(t => arrange(s.notes, t));
    assert.equal(h, s.notes);
    assert.ok(e.length <= m.length && m.length <= h.length, s.id);
    assert.ok(gaps(e).every(g => g > 0.05), s.id);
    assert.ok(e.every(n => n.hand === 'R'));
    assert.ok(difficulty(e) <= difficulty(h), s.id);
  }
});
test('Tahap mudah mengekalkan melodi lagu ringkas', () => {
  const s = SONGS.find(x => x.id === 'birthday');
  assert.equal(arrange(s.notes, 'easy').length, s.notes.filter(n => n.hand === 'R').length);
});
test('Tahap mudah menjarangkan melodi laju tanpa mengubah not asal', () => {
  const notes = Array.from({ length: 80 }, (_, i) => ({ t: i * 0.1, d: 0.1, m: 60 + i % 12, hand: 'R' }));
  const copy = structuredClone(notes), easy = arrange(notes, 'easy');
  assert.ok(gaps(easy).every(g => g >= 0.399));
  assert.deepEqual(notes, copy);
  assert.ok(levelOf(difficulty(easy)) < levelOf(difficulty(notes)));
});
test('Lagu sebelah kiri sahaja masih ada melodi', () => {
  assert.equal(arrange([{ t: 0, d: 1, m: 40, hand: 'L' }], 'medium').length, 1);
});
test('Pilihan ramai: rujukan sah', () => {
  for (const id of POPULAR_BUILTIN) assert.ok(SONGS.some(s => s.id === id), id);
  for (const p of POPULAR_ONLINE) assert.ok(/(\.mid|-mids\.zip)$/.test(p.path) && p.score > 0 && p.info.startsWith('https://www.mutopiaproject.org/'));
});
