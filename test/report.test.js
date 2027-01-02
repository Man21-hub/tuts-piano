import test from 'node:test';
import assert from 'node:assert/strict';
import { report } from '../app/report.js';
import { Engine } from '../app/engine.js';

// Empat bar, dua not setiap bar, 1 saat setiap not.
const song = { notes: Array.from({ length: 8 }, (_, t) => ({ t, d: 1, m: 60 + t, hand: 'R' })) };
const edges = [0, 2, 4, 6, 8];
const until = (e, t) => { while (e.time < t - 1e-6 && !e.finished) e.tick(.01); };

test('Laporan rentak: bar lemah disusun, awal/lewat dan key tertukar', () => {
  const e = new Engine(song, { mode: 'rhythm' });
  for (let i = 0; i < 8; i++) {
    until(e, i + .06);
    if (i === 2 || i === 3) e.press(70); // bar 2: dua salah, kemudian terlepas
    else if (i !== 7) e.press(60 + i);
  }
  until(e, 99);
  const r = report(e, edges);
  assert.deepEqual(r.weak.map(b => [b.i, b.wrong, b.missed]), [[1, 2, 2], [3, 0, 1]]);
  assert.equal(r.timing.lean, 'lewat'); assert.ok(Math.abs(r.timing.ms - 60) <= 10, String(r.timing.ms));
  assert.equal(r.mixed, null); // dua key sasaran berbeza, sekali setiap satu
  e.seek(0); assert.deepEqual(report(e, edges).weak, []);
});

test('Laporan tunggu: lama mencari key dikira lemah, tiada laporan rentak', () => {
  const e = new Engine(song, { mode: 'wait' });
  for (let i = 0; i < 8; i++) {
    until(e, i); for (let k = 0; k < (i === 4 ? 200 : 5); k++) e.tick(.01);
    if (i === 6) { e.press(65); e.press(65); }
    e.press(60 + i);
  }
  const r = report(e, edges);
  assert.deepEqual(r.weak.map(b => b.i), [3, 2]);
  assert.deepEqual(r.mixed, { want: 66, got: 65, n: 2 });
  assert.equal(r.timing, null);
});
