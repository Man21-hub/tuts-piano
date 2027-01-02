// Laporan selepas lagu: bar lemah, kecenderungan awal/lewat dan key yang tertukar. Tanpa DOM.
import { sectionAt } from './loop.js';
const HESITATE = 1.5; // saat mencari key dalam satu bar sebelum ia dikira lemah
const STEADY = 0.03, MIN_HITS = 5;

const median = list => { const s = [...list].sort((a, b) => a - b), h = s.length >> 1; return s.length % 2 ? s[h] : (s[h - 1] + s[h]) / 2; };

// notes dan slips datang daripada Engine; edges daripada sections().
export function report({ notes, slips, mode }, edges) {
  const bars = edges.slice(1).map((_, i) => ({ i, wrong: 0, missed: 0, wait: 0 })), seen = new Set();
  const offs = [];
  for (const n of notes) {
    if (!n.mine) continue;
    const bar = bars[sectionAt(edges, n.t)];
    if (n.state === 'missed' || n.state === 'hit') seen.add(bar.i);
    if (n.state === 'missed') bar.missed++;
    if (n.state === 'hit') { bar.wait += n.wait; if (mode === 'rhythm') offs.push(n.off); }
  }
  const pairs = new Map();
  for (const { t, want, got } of slips) {
    bars[sectionAt(edges, t)].wrong++;
    if (want === got) continue; // key betul tetapi terlalu awal
    const key = `${want}:${got}`, p = pairs.get(key) || { want, got, n: 0 };
    p.n++; pairs.set(key, p);
  }
  const weak = bars.filter(b => b.wrong + b.missed || b.wait >= HESITATE)
    .sort((a, b) => b.wrong + b.missed - a.wrong - a.missed || b.wait - a.wait || a.i - b.i);
  const mixed = [...pairs.values()].sort((a, b) => b.n - a.n)[0];
  const off = offs.length >= MIN_HITS ? median(offs) : null;
  return {
    weak,
    seen: [...seen], // bar yang benar-benar dimainkan
    mixed: mixed?.n > 1 ? mixed : null,
    timing: off == null ? null : { ms: Math.round(Math.abs(off) * 1000), lean: Math.abs(off) < STEADY ? 'tepat' : off < 0 ? 'awal' : 'lewat' },
  };
}
