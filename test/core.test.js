import test from 'node:test';
import assert from 'node:assert/strict';
import { createBleMidiParser } from '../app/ble-midi.js';
import { parseMidiFile, suggestRoles, buildNotes } from '../app/midi-file.js';
import { SONGS } from '../app/songs.js';
import { Engine } from '../app/engine.js';

const ble = (...packets) => { const out = []; const p = createBleMidiParser((...m) => out.push(m)); packets.forEach(x => p(Uint8Array.from(x))); return out; };

test('BLE: satu not, banyak not, running status', () => {
  assert.deepEqual(ble([0x80, 0x80, 0x90, 60, 100]), [[0x90, 60, 100]]);
  assert.deepEqual(ble([0x80, 0x81, 0x90, 60, 100, 0x82, 0x90, 64, 90]), [[0x90, 60, 100], [0x90, 64, 90]]);
  assert.deepEqual(ble([0x80, 0x81, 0x90, 60, 100, 64, 90, 0x83, 67, 80]), [[0x90, 60, 100], [0x90, 64, 90], [0x90, 67, 80]]);
});
test('BLE: abai clock, active sensing dan SysEx merentas paket', () => {
  assert.deepEqual(ble([0x80, 0x80, 0xf8, 0x81, 0xfe, 0x82, 0x80, 60, 0]), [[0x80, 60, 0]]);
  assert.deepEqual(ble([0x80, 0x80, 0xf0, 1, 2, 3], [0x80, 4, 5, 0x81, 0xf7, 0x82, 0x90, 60, 1]), [[0x90, 60, 1]]);
  assert.deepEqual(ble([0x80, 0x80, 0xc0, 5, 0x81, 0x90, 60, 9]), [[0xc0, 5, 0], [0x90, 60, 9]]);
});

test('Lagu: dua tangan sama panjang dan cukup bar', () => {
  for (const s of SONGS) {
    assert.ok(Math.abs(s.beats[0] - s.beats[1]) < 1e-9, `${s.id}: R ${s.beats[0]} vs L ${s.beats[1]}`);
    const n = (s.beats[0] - s.pickup) / s.bar;
    assert.ok(Math.abs(n - Math.round(n)) < 1e-9, `${s.id}: ${n} bar`);
  }
});

const midi = (div, ...tracks) => Uint8Array.from([0x4d, 0x54, 0x68, 0x64, 0, 0, 0, 6, 0, 1, 0, tracks.length, div >> 8, div & 255,
  ...tracks.flatMap(t => [0x4d, 0x54, 0x72, 0x6b, 0, 0, t.length >> 8, t.length & 255, ...t])]).buffer;

test('Fail MIDI: tempo berubah, running status, dram diabaikan', () => {
  const parts = parseMidiFile(midi(96,
    [0, 0xff, 0x51, 3, 0x07, 0xa1, 0x20, 96, 0xff, 0x51, 3, 0x0f, 0x42, 0x40, 0, 0xff, 0x2f, 0],
    [0, 0x90, 72, 100, 96, 72, 0, 0, 74, 100, 96, 74, 0, 0, 0xff, 0x2f, 0],
    [0, 0x91, 48, 100, 0x81, 0x40, 0x81, 48, 0, 0, 0x99, 36, 100, 10, 0x89, 36, 0]));
  assert.equal(parts.length, 2);
  assert.deepEqual(parts[0].notes, [{ t: 0, d: 0.5, m: 72 }, { t: 0.5, d: 1, m: 74 }]);
  assert.equal(parts[1].notes[0].d, 1.5);
  const roles = suggestRoles(parts);
  assert.deepEqual(roles, ['R', 'L']);
  assert.equal(buildNotes(parts, roles).length, 3);
  assert.throws(() => parseMidiFile(new ArrayBuffer(3)), /bukan fail MIDI/);
});

const song = { notes: [{ t: 0, d: .5, m: 60, hand: 'R' }, { t: 0, d: .5, m: 48, hand: 'L' }, { t: .5, d: .5, m: 62, hand: 'R' }] };
const run = (e, s) => { for (let i = 0; i < s * 100; i++) e.tick(.01); };

test('Mod tunggu: berhenti sehingga seluruh chord ditekan', () => {
  const e = new Engine(song, { mode: 'wait' });
  run(e, 5);
  assert.equal(e.time, 0); assert.ok(e.waiting); assert.equal(e.targets().length, 2);
  assert.equal(e.press(61).type, 'wrong');
  assert.equal(e.press(60).type, 'perfect'); run(e, 1); assert.equal(e.time, 0);
  e.press(48); run(e, 2); assert.equal(e.time, .5);
  e.press(62); run(e, 3);
  assert.ok(e.finished); assert.equal(e.hits, 3); assert.equal(e.accuracy(), .75);
});
test('Sebelah tangan: iringan berbunyi bila pengguna tekan', () => {
  const auto = []; const e = new Engine(song, { mode: 'wait', hand: 'R' }, { auto: n => auto.push(n.m) });
  run(e, 4); assert.deepEqual(auto, []);
  e.press(60); run(e, .1); assert.deepEqual(auto, [48]);
});
test('Mod rentak: tepat, lewat, terlepas; demo main sendiri', () => {
  const e = new Engine(song, { mode: 'rhythm' });
  run(e, 2.5); assert.equal(e.press(60).type, 'perfect');
  run(e, .15); assert.equal(e.press(48).type, 'good');
  run(e, 3); assert.equal(e.missed, 1); assert.ok(e.finished);
  let n = 0; const d = new Engine(song, { mode: 'demo' }, { auto: () => n++ });
  run(d, 5); assert.equal(n, 3); assert.ok(d.finished);
});
test('Setiap lagu boleh dihabiskan dalam mod tunggu', () => {
  for (const s of SONGS) {
    const e = new Engine(s, { mode: 'wait' });
    for (let i = 0; i < 60000 && !e.finished; i++) { e.tick(.016); if (e.waiting) e.targets().forEach(n => e.press(n.m)); }
    assert.ok(e.finished, s.id); assert.equal(e.hits, s.notes.length); assert.equal(e.wrong, 0);
  }
});
test('Mod tunggu: key betul yang awal diterima dan lagu mengejar', () => {
  const e = new Engine(song, { mode: 'wait', hand: 'R' });
  run(e, 1); assert.equal(e.press(60), null); assert.equal(e.press(65), null); // terlalu awal: diabaikan
  run(e, .8); assert.equal(e.press(60).type, 'perfect');
  run(e, .15); assert.ok(e.time >= 0);
  assert.equal(e.press(62).type, 'perfect'); assert.equal(e.wrong, 0);
});
