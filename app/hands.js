// Teka tangan bagi lagu yang semua notnya dalam satu track. Tanpa DOM supaya boleh diuji.
// Bagi setiap kumpulan not serentak, not rendah ke kiri dan not tinggi ke kanan; titik belahnya dipilih
// supaya kedua-dua tangan bergerak sedikit, tidak meregang dan tidak bersilang. Beberapa kemungkinan
// disimpan serentak (beam search) kerana pilihan yang betul kadang-kadang hanya jelas beberapa not kemudian.

// Dilaras pada lagu Mutopia yang tangan asalnya diketahui.
const BEAM = 32, STRETCH = 0.45, MOVE = 0.17, HOME = 0.08, CROSS = 0.3;

function groupsOf(notes) {
  const out = [];
  for (const n of [...notes].sort((a, b) => a.t - b.t || a.m - b.m)) {
    const g = out[out.length - 1];
    if (g && n.t - g[0].t < 0.03) g.push(n); else out.push([n]);
  }
  out.forEach(g => g.sort((a, b) => a.m - b.m));
  return out;
}

// Kos satu tangan memainkan `notes` (rendah ke tinggi), dan keadaan tangan itu selepasnya.
function play(hand, notes, t, side) {
  if (!notes.length) return { cost: 0, hand };
  const held = hand.held.filter(n => n.end > t + 0.05);
  const lo = notes[0].m, hi = notes[notes.length - 1].m, pos = (lo + hi) / 2;
  const span = held.reduce((s, n) => Math.max(s, n.m - lo, hi - n.m), hi - lo);
  let cost = span * STRETCH + Math.max(0, notes.length - 5) * 10;
  cost += Math.min(Math.abs(pos - hand.pos), 24) * MOVE / (1 + Math.min(2, t - hand.t));
  for (const n of notes) cost += Math.max(0, (60 - n.m) * side) * HOME;
  return { cost, hand: { pos, t, held: [...held, ...notes.map(n => ({ m: n.m, end: n.t + n.d }))] } };
}

// Pulangkan Set not tangan kiri.
export function leftHand(notes) {
  let beam = [{ cost: 0, L: { pos: 48, t: -2, held: [] }, R: { pos: 72, t: -2, held: [] }, cut: 0, prev: null }];
  const groups = groupsOf(notes);
  for (const g of groups) {
    const t = g[0].t, next = new Map();
    for (const s of beam) for (let cut = 0; cut <= g.length; cut++) {
      const low = g.slice(0, cut), high = g.slice(cut);
      const l = play(s.L, low, t, -1), r = play(s.R, high, t, 1);
      let cost = s.cost + l.cost + r.cost;
      if (low.length) cost += Math.max(0, low[cut - 1].m - r.hand.pos) * CROSS;
      if (high.length) cost += Math.max(0, l.hand.pos - high[0].m) * CROSS;
      const key = `${cut}:${l.hand.pos}:${r.hand.pos}`;
      if (!(next.get(key)?.cost <= cost)) next.set(key, { cost, L: l.hand, R: r.hand, cut, prev: s });
    }
    beam = [...next.values()].sort((a, b) => a.cost - b.cost).slice(0, BEAM);
  }
  const left = new Set();
  for (let s = beam[0], i = groups.length - 1; i >= 0; i--, s = s.prev) groups[i].slice(0, s.cut).forEach(n => left.add(n));
  return left;
}
