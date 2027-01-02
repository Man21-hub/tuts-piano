import test from 'node:test';
import assert from 'node:assert/strict';
import { planFor, addTime, fill, isDone, steps, allDone, nextStep, recordWeak, clearWeak, practised, pickWeak } from '../app/plan.js';

const total = p => steps(p).reduce((s, id) => s + p.goal[id], 0);
test('Pelan: sentiasa 15 minit, disambung pada hari sama, baru pada hari lain', () => {
  const a = planFor(null, '2027-01-02', true), b = planFor(null, '2027-01-02', false);
  assert.equal(total(a), 900); assert.equal(total(b), 900);
  assert.deepEqual(steps(a), ['read', 'weak', 'song']); assert.deepEqual(steps(b), ['read', 'song']);
  const c = addTime(a, 'read', 60);
  assert.equal(planFor(c, '2027-01-02', false), c); // bentuk pelan tidak berubah di tengah hari
  assert.equal(planFor(c, '2027-01-03', true).secs.read, 0); assert.equal(a.secs.read, 0);
});
test('Pelan: langkah seterusnya dan tamat', () => {
  let p = planFor(null, 'x', true);
  assert.equal(nextStep(p), 'read'); assert.equal(nextStep(p, 'read'), 'weak'); assert.equal(nextStep(p, 'song'), 'read');
  p = addTime(p, 'read', 180); assert.ok(isDone(p, 'read')); assert.equal(nextStep(p, 'song'), 'weak');
  p = fill(p, 'weak'); assert.equal(nextStep(p), 'song'); assert.equal(nextStep(p, 'song'), null); assert.ok(!allDone(p));
  assert.ok(allDone(addTime(p, 'song', 420)));
});
test('Bar lemah: dinilai semula bila dimainkan, dibuang bila lancar', () => {
  const song = { id: 'a', tier: 'easy', hand: 'R' }, w = (i, wrong) => ({ i, wrong, missed: 0, wait: 0 });
  let list = recordWeak([], song, { weak: [w(2, 3), w(5, 1)], seen: [0, 1, 2, 3, 4, 5] }, 1);
  assert.deepEqual(list.map(e => e.bar), [2, 5]);
  list = recordWeak(list, { ...song, tier: 'hard' }, { weak: [w(0, 2)], seen: [0] }, 2);
  assert.equal(list.length, 3);
  list = recordWeak(list, song, { weak: [w(1, 1)], seen: [0, 1, 2] }, 3); // bar 2 kini bersih, bar 5 tidak disentuh
  assert.deepEqual(list.filter(e => e.tier === 'easy').map(e => e.bar).sort(), [1, 5]);
  const first = pickWeak(list, 'd'); assert.equal(first.tier, 'hard');
  list = practised(list, first, 'd'); assert.equal(pickWeak(list, 'd').tier, 'easy'); assert.equal(pickWeak(list, 'e').tier, 'hard');
  assert.deepEqual(clearWeak(list, song, 0, 5).map(e => e.tier), ['hard']);
  assert.equal(pickWeak([], 'd'), null);
});
