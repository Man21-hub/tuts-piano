// Minit latihan setiap hari, tanpa DOM. Data: { 'YYYY-MM-DD': { read, weak, song } } dalam saat.
import { dateOf } from './progress.js';
export const KINDS = ['read', 'weak', 'song'];

const parse = date => { const [y, m, d] = date.split('-').map(Number); return new Date(y, m - 1, d); };
export const shift = (date, days) => { const d = parse(date); d.setDate(d.getDate() + days); return dateOf(d); };
export const mondayOf = date => shift(date, -((parse(date).getDay() + 6) % 7));
const sum = parts => KINDS.reduce((s, k) => s + (parts?.[k] || 0), 0);

export const log = (data, date, kind, secs) => ({ ...data, [date]: { ...data[date], [kind]: (data[date]?.[kind] || 0) + secs } });

// Tujuh hari bermula Isnin. `days` mengehadkan berapa hari yang dijumlahkan dalam weekTotal.
export const weekDays = (data, monday, today) => Array.from({ length: 7 }, (_, i) => {
  const date = shift(monday, i);
  return { date, parts: data[date] || {}, secs: sum(data[date]), future: date > today };
});
export function weekTotal(data, monday, days = 7) {
  const list = weekDays(data, monday, '').slice(0, days), parts = {};
  for (const k of KINDS) parts[k] = list.reduce((s, d) => s + (d.parts[k] || 0), 0);
  return { start: monday, parts, secs: sum(parts), days: list.filter(d => d.secs > 0).length };
}
export const weeks = (data, today, n = 8) => Array.from({ length: n }, (_, i) => weekTotal(data, shift(mondayOf(today), (i - n + 1) * 7)));

// Minggu ini berbanding minggu lepas setakat hari yang sama. null jika tiada rekod sebelum minggu ini.
export function change(data, today) {
  const monday = mondayOf(today), days = (parse(today).getDay() + 6) % 7 + 1;
  if (!Object.keys(data).some(d => d < monday && sum(data[d]) > 0)) return null;
  return weekTotal(data, monday, days).secs - weekTotal(data, shift(monday, -7), days).secs;
}

// Garis paksi yang kemas: { max, ticks } dalam minit.
export function scale(peak) {
  const step = [5, 10, 15, 30, 60, 120, 240, 480].find(s => s * 3 >= peak) || Math.ceil(peak / 3 / 60) * 60;
  const n = Math.max(2, Math.ceil(peak / step));
  return { max: step * n, ticks: Array.from({ length: n + 1 }, (_, i) => i * step) };
}
