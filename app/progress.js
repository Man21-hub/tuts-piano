// XP dan streak harian, tanpa DOM. Tarikh ialah 'YYYY-MM-DD' waktu tempatan.
export const GOAL = 30;
export const EMPTY = { xp: 0, streak: 0, last: '', today: 0 };
export const dateOf = (d = new Date()) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
const dayBefore = date => { const [y, m, d] = date.split('-').map(Number); return dateOf(new Date(y, m - 1, d - 1)); };

export const xpFor = (first, perfect) => (first ? 10 : 5) + (perfect ? 5 : 0);

// Keadaan seperti yang patut dipaparkan pada tarikh itu: streak tamat jika semalam terlepas.
export function viewOn(s, date) {
  if (s.last === date) return s;
  return { ...s, today: 0, streak: s.last === dayBefore(date) ? s.streak : 0 };
}
export function award(s, xp, date) {
  const v = viewOn(s, date);
  return { xp: v.xp + xp, today: v.today + xp, streak: v.last === date ? v.streak : v.streak + 1, last: date };
}
