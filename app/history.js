// Sejarah main, tanpa DOM. Satu rekod bagi setiap lagu, yang terbaru dahulu.
const MAX = 200;

// Dipanggil bila lagu mula dimainkan.
export function played(list, id, now = Date.now()) {
  const old = list.find(e => e.id === id);
  return [{ ...old, id, n: (old?.n || 0) + 1, at: now }, ...list.filter(e => e !== old)].slice(0, MAX);
}
// Keputusan main yang terakhir, bila lagu habis dimainkan dari awal.
export const scored = (list, id, score, acc) => list.map(e => e.id === id ? { ...e, score, acc } : e);
export const forget = (list, id) => list.filter(e => e.id !== id);

const two = n => String(n).padStart(2, '0');
export const MONTH = ['Jan', 'Feb', 'Mac', 'Apr', 'Mei', 'Jun', 'Jul', 'Ogos', 'Sep', 'Okt', 'Nov', 'Dis'];
export function whenText(at, now = Date.now()) {
  const d = new Date(at), n = new Date(now), time = `${two(d.getHours())}:${two(d.getMinutes())}`;
  const days = Math.round((new Date(n.getFullYear(), n.getMonth(), n.getDate()) - new Date(d.getFullYear(), d.getMonth(), d.getDate())) / 864e5);
  if (days <= 0) return `Hari ini, ${time}`;
  if (days === 1) return `Semalam, ${time}`;
  return `${d.getDate()} ${MONTH[d.getMonth()]}${d.getFullYear() === n.getFullYear() ? '' : ` ${d.getFullYear()}`}, ${time}`;
}
