import test from 'node:test';
import assert from 'node:assert/strict';
import { played, scored, forget, whenText } from '../app/history.js';
import { storyOf } from '../app/stories.js';
import { SONGS } from '../app/songs.js';
import { POPULAR_ONLINE } from '../app/popular.js';

test('Sejarah: lagu terbaru di atas, kiraan bertambah, keputusan kekal', () => {
  let h = played(played([], 'a', 1), 'b', 2);
  assert.deepEqual(h.map(e => e.id), ['b', 'a']);
  h = played(scored(h, 'a', 500, 90), 'a', 3);
  assert.deepEqual(h, [{ id: 'a', n: 2, at: 3, score: 500, acc: 90 }, { id: 'b', n: 1, at: 2 }]);
  assert.deepEqual(forget(h, 'a').map(e => e.id), ['b']);
});
test('Sejarah: tarikh dibaca ikut hari kalendar', () => {
  const now = new Date(2027, 0, 2, 0, 30).getTime();
  assert.equal(whenText(new Date(2027, 0, 2, 0, 5).getTime(), now), 'Hari ini, 00:05');
  assert.equal(whenText(new Date(2027, 0, 1, 23, 50).getTime(), now), 'Semalam, 23:50');
  assert.equal(whenText(new Date(2026, 7, 9, 8, 0).getTime(), now), '9 Ogos 2026, 08:00');
});
test('Kisah: ada untuk setiap lagu terbina dan pilihan ramai', () => {
  for (const s of SONGS) assert.equal(storyOf(s)?.about, 'Kisah lagu ini', s.id);
  for (const p of POPULAR_ONLINE) assert.equal(storyOf({ id: 'own-1', source: p.path, by: p.by })?.about, 'Kisah lagu ini', p.path);
  assert.equal(storyOf({ id: 'own-1', source: 'x', by: 'E. Satie, Op. 1' }).about, 'Tentang komposer');
  assert.equal(storyOf({ id: 'own-1', source: 'x', by: 'C. Schumann' }), null);
  assert.equal(storyOf({ id: 'own-1', by: 'Fail MIDI' }), null);
});
