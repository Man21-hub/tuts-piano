import test from 'node:test';
import assert from 'node:assert/strict';
import { Sight, poolOf, weight, learnt, weakest } from '../app/sight.js';
import { toMidi } from '../app/notes.js';

// Rawak yang boleh diulang.
const seeded = (s = 1) => () => (s = s * 16807 % 2147483647) / 2147483647;

test('Baca not: julat kunci, dan semua key ada pada keyboard skrin', () => {
  assert.equal(poolOf('treble')[0], 'treble:C4'); assert.equal(poolOf('treble').at(-1), 'treble:G5'); assert.equal(poolOf('treble').length, 12);
  assert.equal(poolOf('bass')[0], 'bass:F2'); assert.equal(poolOf('bass').at(-1), 'bass:C4');
  const all = poolOf('both', true);
  assert.equal(new Set(all).size, all.length);
  assert.ok(all.every(i => { const m = toMidi(i.split(':')[1]); return m >= 36 && m <= 96; }));
});

test('Baca not: silap dan lambat menaikkan berat, lancar menurunkannya', () => {
  let s = learnt(undefined, true, 900);
  const weak = weight(s);
  assert.ok(weak > weight(undefined));
  for (let i = 0; i < 12; i++) s = learnt(s, false, 1000);
  assert.ok(weight(s) < 1.1);
  assert.ok(weight(learnt(undefined, false, 5000)) > weight(learnt(undefined, false, 1000)) + 3);
});

test('Baca not: not lemah keluar lebih kerap, tiada not berturut-turut', () => {
  const hard = 'treble:F5', pool = poolOf('treble'), g = new Sight(pool, {}, { random: seeded(7) }), seen = {};
  let now = 0, last = null;
  for (let i = 0; i < 600; i++) {
    const c = g.current; seen[c] = (seen[c] || 0) + 1;
    assert.notEqual(c, last); last = c;
    now += c === hard ? 5000 : 900;
    assert.equal(g.press(g.want, now), 'ok');
  }
  const others = pool.filter(i => i !== hard);
  assert.ok(others.every(i => seen[i] > 10)); // yang lancar masih muncul
  assert.ok(seen[hard] > 2 * others.reduce((s, i) => s + seen[i], 0) / others.length, JSON.stringify(seen));
  assert.deepEqual(weakest(g.stats, pool), [hard]);
});

test('Baca not: not yang silap diulang selepas dua not lain; oktaf dan petunjuk', () => {
  const g = new Sight(poolOf('treble'), {}, { random: seeded(3) }), first = g.current;
  assert.equal(g.press(g.want + 12, 0), 'octave'); assert.equal(g.press(g.want + 1, 0), 'wrong');
  assert.equal(g.press(g.want, 0), 'ok'); assert.equal(g.clean, 0); assert.equal(g.average, null);
  g.press(g.want, 1000); g.press(g.want, 2000);
  assert.equal(g.current, first); assert.equal(g.clean, 2); assert.equal(g.average, 1000);
  g.reveal(); g.press(g.want, 2500); assert.equal(g.clean, 2);
  const any = new Sight(poolOf('bass'), {}, { anyOctave: true }); assert.equal(any.press(any.want + 24, 0), 'ok');
});
