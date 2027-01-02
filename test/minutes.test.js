import test from 'node:test';
import assert from 'node:assert/strict';
import { log, mondayOf, weekDays, weekTotal, weeks, change, scale } from '../app/minutes.js';

test('Minit: dikumpul ikut hari dan jenis tanpa mengubah data lama', () => {
  const a = log({}, '2027-01-02', 'song', 30), b = log(log(a, '2027-01-02', 'song', 30), '2027-01-02', 'read', 60);
  assert.deepEqual(a, { '2027-01-02': { song: 30 } }); assert.deepEqual(b['2027-01-02'], { song: 60, read: 60 });
});
test('Minit: minggu bermula Isnin dan merentas tahun', () => {
  assert.equal(mondayOf('2027-01-02'), '2026-12-28'); assert.equal(mondayOf('2026-12-28'), '2026-12-28'); assert.equal(mondayOf('2027-01-03'), '2026-12-28');
  const data = { '2026-12-28': { read: 60 }, '2027-01-02': { song: 120 }, '2026-12-27': { weak: 600 } };
  const days = weekDays(data, '2026-12-28', '2027-01-02');
  assert.deepEqual(days.map(d => d.secs), [60, 0, 0, 0, 0, 120, 0]); assert.deepEqual(days.map(d => d.future).lastIndexOf(false), 5);
  const list = weeks(data, '2027-01-02');
  assert.equal(list.length, 8); assert.equal(list[7].secs, 180); assert.equal(list[7].days, 2); assert.equal(list[6].secs, 600); assert.equal(list[6].start, '2026-12-21');
});
test('Minit: perbandingan hanya setakat hari yang sama', () => {
  assert.equal(change({ '2026-12-30': { song: 60 } }, '2026-12-30'), null);
  // Rabu: 5 minit minggu ini; minggu lepas 2 minit hingga Rabu, 10 minit pada Sabtu.
  const data = { '2026-12-29': { song: 300 }, '2026-12-22': { song: 120 }, '2026-12-26': { song: 600 } };
  assert.equal(change(data, '2026-12-30'), 180); assert.equal(weekTotal(data, '2026-12-21').secs, 720);
});
test('Minit: paksi sentiasa melebihi nilai tertinggi', () => {
  for (const peak of [0, 1, 15, 16, 47, 105, 300, 2000]) { const { max, ticks } = scale(peak); assert.ok(max >= peak && max > 0); assert.ok(ticks.length <= 4, `${peak}: ${ticks}`); assert.equal(ticks.at(-1), max); }
});
