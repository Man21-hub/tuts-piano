// Pelan latihan harian 15 minit dan senarai bar lemah, tanpa DOM.
const FULL = { read: 180, weak: 300, song: 420 }; // saat
const NO_WEAK = { read: 180, weak: 0, song: 720 }; // tiada bar lemah: masanya diberi kepada lagu
const ORDER = ['read', 'weak', 'song'];
export const PLAN_XP = 20;
const PER_SONG = 5, MAX = 60;

// Pelan hari ini: sambung yang disimpan, atau mula baru jika tarikh sudah bertukar.
export const planFor = (saved, date, hasWeak) => saved?.date === date ? saved
  : { date, goal: hasWeak ? FULL : NO_WEAK, secs: { read: 0, weak: 0, song: 0 }, paid: false };
export const addTime = (plan, id, secs) => ({ ...plan, secs: { ...plan.secs, [id]: plan.secs[id] + secs } });
export const fill = (plan, id) => ({ ...plan, secs: { ...plan.secs, [id]: Math.max(plan.secs[id], plan.goal[id]) } });
export const isDone = (plan, id) => plan.secs[id] >= plan.goal[id];
export const steps = plan => ORDER.filter(id => plan.goal[id]);
export const allDone = plan => steps(plan).every(id => isDone(plan, id));
// Langkah belum siap yang seterusnya selepas `now`, kemudian yang tertinggal sebelumnya.
export function nextStep(plan, now = null) {
  const list = steps(plan), i = list.indexOf(now) + 1;
  return [...list.slice(i), ...list.slice(0, i)].find(id => id !== now && !isDone(plan, id)) ?? null;
}

// ---------- Bar lemah: { id, tier, hand, bar, score, at, on } ----------
const same = (a, b) => a.id === b.id && a.tier === b.tier && a.hand === b.hand;
// Selepas satu lagu: bar yang dimainkan dinilai semula, bar yang tidak disentuh kekal.
export function recordWeak(list, song, { weak, seen }, now) {
  const fresh = weak.map(b => ({ ...song, bar: b.i, score: b.wrong + b.missed + b.wait / 3, at: now }));
  const kept = list.filter(e => same(e, song) && !seen.includes(e.bar));
  const mine = [...fresh, ...kept].sort((a, b) => b.score - a.score).slice(0, PER_SONG);
  return [...mine, ...list.filter(e => !same(e, song))].slice(0, MAX);
}
export const clearWeak = (list, song, from, to) => list.filter(e => !(same(e, song) && e.bar >= from && e.bar <= to));
export const forgetWeak = (list, id) => list.filter(e => e.id !== id);
export const practised = (list, entry, date) => list.map(e => same(e, entry) && e.bar === entry.bar ? { ...e, on: date } : e);
// Yang belum dilatih hari ini dahulu, kemudian yang paling lemah.
export const pickWeak = (list, date) => [...list].sort((a, b) => (a.on === date) - (b.on === date) || b.score - a.score || a.at - b.at)[0] ?? null;
