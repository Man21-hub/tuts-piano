const SHARP = ['C', 'C♯', 'D', 'D♯', 'E', 'F', 'F♯', 'G', 'G♯', 'A', 'A♯', 'B'];
const SOLFA = ['Do', 'Do♯', 'Re', 'Re♯', 'Mi', 'Fa', 'Fa♯', 'So', 'So♯', 'La', 'La♯', 'Ti'];
const STEP = { C: 0, D: 2, E: 4, F: 5, G: 7, A: 9, B: 11 };

export const isBlack = m => [1, 3, 6, 8, 10].includes(m % 12);
export const noteName = (m, solfa) => (solfa ? SOLFA : SHARP)[m % 12];
export const fullName = m => SHARP[m % 12] + (Math.floor(m / 12) - 1);

export function toMidi(name) {
  const x = /^([A-G])(#|b)?(\d)$/.exec(name);
  if (!x) throw new Error(`Not tidak sah: ${name}`);
  return STEP[x[1]] + (x[2] === '#' ? 1 : x[2] === 'b' ? -1 : 0) + (Number(x[3]) + 1) * 12;
}

// Susun ikut masa dan buang not kembar (pitch sama, masa sama, dua tangan).
export function tidy(notes) {
  const out = [];
  const last = new Map();
  for (const n of [...notes].sort((a, b) => a.t - b.t || a.m - b.m)) {
    if (n.m < 21 || n.m > 108) continue;
    const prev = last.get(n.m);
    if (prev && n.t - prev.t < 0.03) { prev.d = Math.max(prev.d, n.d); continue; }
    const copy = { t: n.t, d: n.d, m: n.m, hand: n.hand };
    last.set(n.m, copy);
    out.push(copy);
  }
  return out;
}
