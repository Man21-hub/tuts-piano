import test from 'node:test';
import assert from 'node:assert/strict';
import { leftHand } from '../app/hands.js';
import { buildNotes, suggestRoles } from '../app/midi-file.js';
import { SONGS } from '../app/songs.js';

const line = (hand, step, ...ms) => ms.map((m, i) => ({ t: i * step, d: step, m, hand }));
const wrong = notes => { const left = leftHand(notes); return notes.filter(n => left.has(n) !== (n.hand === 'L')); };

test('Tangan: melodi di bawah C tengah kekal di kanan', () => {
  assert.deepEqual(wrong([...line('R', .5, 64, 62, 60, 59, 57, 59, 60, 62), ...line('L', 1, 45, 41, 43, 45)]), []);
});
test('Tangan: iringan di atas C tengah kekal di kiri', () => {
  assert.deepEqual(wrong([...line('R', 1, 76, 77, 79, 76), ...line('L', .5, 57, 60, 64, 60, 57, 60, 64, 60)]), []);
});
test('Tangan: sekurang-kurangnya 90% tepat bagi setiap lagu terbina', () => {
  for (const s of SONGS) assert.ok(wrong(s.notes).length / s.notes.length <= .1, `${s.id}: ${wrong(s.notes).length} salah`);
});
test('Tangan: lagu kosong dan chord besar tidak gagal', () => {
  assert.equal(leftHand([]).size, 0);
  assert.equal(leftHand([40, 43, 47, 50, 52, 64, 67, 71, 74, 76].map(m => ({ t: 0, d: 1, m }))).size, 5);
});
test('Import: bahagian yang dibelah guna leftHand, peranan lain tidak berubah', () => {
  const strip = ns => ns.map(({ hand, ...n }) => n);
  const one = [...line('R', .5, 64, 62, 60, 59, 57, 59, 60, 62), ...line('L', 1, 45, 41, 43, 45)];
  const out = buildNotes([{ notes: strip(one) }], ['split']);
  assert.deepEqual(out.filter(n => n.hand === 'L').map(n => n.m), [45, 41, 43, 45]);
  assert.ok(buildNotes([{ notes: strip(one) }], ['R']).every(n => n.hand === 'R'));
});

const part = (name, avg, count) => ({ name, avg, notes: Array(count).fill({ t: 0, d: 1, m: avg }) });
const roles = (...ps) => suggestRoles(ps.map(p => part(...p))).join(' ');
test('Cadangan: kumpulan alat mendapat melodi di kanan dan iringan rendah di kiri', () => {
  assert.equal(roles(['Violin 1', 74, 98], ['Violin 2', 68, 91], ['Viola', 60, 138], ['Cello', 55, 159], ['Double Bass', 36, 65]), 'R off off L off');
  assert.equal(roles(['Bass', 36, 100], ['Strings', 70, 90], ['Vocal', 66, 95]), 'L off R'); // hanya bass di bawah melodi
  assert.equal(roles(['Bell', 90, 3], ['Flute', 75, 100], ['Cello', 50, 100]), 'off R L'); // alat jarang berbunyi diabaikan
});
test('Cadangan: piano didahulukan, dan tanpa iringan rendah melodi dibelah', () => {
  assert.equal(roles(['Violin', 76, 100], ['Piano R', 70, 100], ['Piano L', 48, 100]), 'off R L');
  assert.equal(roles(['A', 70, 50], ['B', 70, 50], ['C', 70, 50]), 'split off off');
});
