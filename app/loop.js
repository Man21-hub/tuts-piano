// Ulang bahagian: sempadan bar dan kelajuan yang naik turun sendiri, tanpa DOM.
const PART = 4; // saat; untuk lagu lama yang disimpan tanpa maklumat bar
const STEP = 5, FLOOR = 30; // peratus
const CLEAN = 0.95, WEAK = 0.8, SLOW = 0.3;
const pct = speed => Math.round(speed * 100);

// Pulangkan { unit, edges }: bahagian ke-i bermula di edges[i] dan tamat di edges[i + 1].
export function sections(bars, end) {
  const known = bars?.length > 0;
  const starts = known ? bars.filter(t => t < end - 0.05) : Array.from({ length: Math.max(1, Math.ceil(end / PART - 0.05)) }, (_, i) => i * PART);
  return { unit: known ? 'Bar' : 'Bahagian', edges: [...starts, end] };
}
export const sectionAt = (edges, t) => Math.max(0, Math.min(edges.length - 2, edges.findLastIndex(e => e <= t + 1e-3)));

// Mula pada 60% daripada sasaran, digenapkan kepada 5%.
export const startSpeed = goal => Math.min(goal, Math.max(FLOOR, Math.round(pct(goal) * 0.6 / STEP) * STEP) / 100);

// lap: { total, accuracy, waited, length } dengan waited dan length dalam saat sebenar.
export function nextSpeed(speed, goal, { total, accuracy, waited = 0, length = 1 }) {
  if (!total) return { speed, result: 'empty' };
  if (accuracy < WEAK) {
    const down = Math.min(speed, Math.max(FLOOR, pct(speed) - STEP) / 100);
    return { speed: down, result: down < speed ? 'down' : 'weak' };
  }
  if (accuracy < CLEAN) return { speed, result: 'same' };
  if (waited > length * SLOW) return { speed, result: 'slow' }; // mod tunggu: betul, tetapi lama mencari key
  if (speed >= goal) return { speed, result: 'goal' };
  return { speed: Math.min(goal, (pct(speed) + STEP) / 100), result: 'up' };
}
