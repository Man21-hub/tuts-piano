import test from 'node:test';
import assert from 'node:assert/strict';
import { sections, sectionAt, startSpeed, nextSpeed } from '../app/loop.js';
import { parseMidiFile, buildNotes, buildBars } from '../app/midi-file.js';
import { SONGS } from '../app/songs.js';
import { Engine } from '../app/engine.js';

test('Kelajuan: mula 60%, naik bila bersih, turun bila lemah', () => {
  assert.equal(startSpeed(1), .6); assert.equal(startSpeed(.3), .3); assert.equal(startSpeed(.4), .3);
  const go = (s, accuracy, more) => nextSpeed(s, 1, { total: 8, accuracy, ...more });
  assert.deepEqual(go(.6, 1), { speed: .65, result: 'up' });
  assert.deepEqual(go(.6, .9), { speed: .6, result: 'same' });
  assert.deepEqual(go(.6, .5), { speed: .55, result: 'down' });
  assert.deepEqual(go(.3, .5), { speed: .3, result: 'weak' });
  assert.deepEqual(go(1, 1), { speed: 1, result: 'goal' });
  assert.equal(go(.6, 1, { waited: 2, length: 4 }).result, 'slow');
  assert.equal(go(.6, 1, { total: 0 }).result, 'empty');
  let s = startSpeed(1), n = 0; while (s < 1) { s = go(s, 1).speed; n++; }
  assert.equal(s, 1); assert.equal(n, 8);
});

test('Bahagian: setiap not lagu terbina berada dalam tepat satu bar', () => {
  for (const s of SONGS) {
    const end = Math.max(...s.notes.map(n => n.t + n.d)), { unit, edges } = sections(s.bars, end);
    assert.equal(unit, 'Bar'); assert.equal(edges[0], 0);
    const e = new Engine(s, { mode: 'rhythm' });
    let sum = 0;
    for (let i = 0; i < edges.length - 1; i++) { assert.ok(edges[i + 1] > edges[i], s.id); e.range = [edges[i], edges[i + 1]]; e.seek(edges[i]); sum += e.total; }
    assert.equal(sum, s.notes.length, s.id);
  }
  assert.deepEqual(sections(undefined, 9), { unit: 'Bahagian', edges: [0, 4, 8, 9] });
  assert.equal(sectionAt([0, 4, 8, 9], -2), 0); assert.equal(sectionAt([0, 4, 8, 9], 4), 1); assert.equal(sectionAt([0, 4, 8, 9], 20), 2);
});

const song = { notes: [0, 1, 2, 3].map(t => ({ t, d: 1, m: 60 + t, hand: 'R' })) };
const run = (e, s) => { for (let i = 0; i < s * 100; i++) e.tick(.01); };
test('Enjin: gelung hanya memainkan not dalam julat', () => {
  let ends = 0;
  const e = new Engine(song, { mode: 'rhythm' }, { end: () => ends++ });
  e.range = [1, 3]; e.seek(1);
  assert.equal(e.total, 2);
  run(e, 1.5); assert.equal(e.press(61).type, 'perfect');
  run(e, 3); assert.equal(ends, 1); assert.equal(e.hits, 1); assert.equal(e.missed, 1);
  e.seek(1); assert.equal(e.finished, false); assert.equal(e.missed, 0);
  e.range = null; e.seek(0); assert.equal(e.total, 4);
});
test('Enjin: masa menunggu dikira selepas not pertama', () => {
  const e = new Engine(song, { mode: 'wait' });
  run(e, 6); assert.equal(e.waited, 0);
  e.press(60); run(e, 3); assert.ok(Math.abs(e.waited - 2) < .05);
});

test('MIDI: bar ikut tanda masa dan tempo, bar kosong di awal dibuang', () => {
  const track = [0, 0xff, 0x58, 4, 3, 2, 24, 8, 0x82, 0x20, 0x90, 60, 90, 96, 60, 0, 0x82, 0x20, 0xff, 0x58, 4, 2, 2, 24, 8, 0, 0x90, 62, 90, 0x83, 0, 62, 0];
  const parts = parseMidiFile(Uint8Array.from([0x4d, 0x54, 0x68, 0x64, 0, 0, 0, 6, 0, 0, 0, 1, 0, 96, 0x4d, 0x54, 0x72, 0x6b, 0, 0, 0, track.length, ...track]).buffer);
  assert.deepEqual(parts.bars, [0, 1.5, 3, 3.5, 4.5]);
  assert.deepEqual(buildNotes(parts, ['R']).map(n => n.t), [0, 2]);
  assert.deepEqual(buildBars(parts, ['R']), [0, 1.5, 2, 3]);
});
