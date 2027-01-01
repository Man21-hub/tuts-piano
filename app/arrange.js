// Tiga tahap daripada satu lagu, dan anggaran kesukaran. Tanpa DOM supaya boleh diuji.

// Kumpulkan not yang dibunyikan hampir serentak.
function onsets(notes) {
  const out = [];
  for (const n of notes) {
    const g = out[out.length - 1];
    if (g && n.t - g[0].t < 0.05) g.push(n); else out.push([n]);
  }
  return out;
}

// Bilangan onset sesaat di bahagian sibuk (persentil ke-80, tetingkap 2 saat).
function busyRate(groups) {
  const rates = [];
  for (let i = 0, j = 0; i < groups.length; i++) {
    while (j < groups.length && groups[j][0].t < groups[i][0].t + 2) j++;
    rates.push((j - i) / 2);
  }
  rates.sort((a, b) => a - b);
  return rates[Math.floor(rates.length * 0.8)] || 0;
}

// Satu not pada satu masa, sekurang-kurangnya `gap` saat antara not.
function oneLine(notes, gap, pick) {
  const out = [];
  for (const group of onsets(notes)) {
    const n = { ...group.reduce((a, b) => pick(a, b) ? a : b) };
    const last = out[out.length - 1];
    if (last && n.t - last.t < gap - 1e-6) {
      if (last.d < 0.13 && n.d > last.d * 2) out[out.length - 1] = n; // not hiasan pendek: ambil not utama selepasnya
      continue;
    }
    out.push(n);
  }
  out.forEach((n, i) => { if (out[i + 1]) n.d = Math.min(n.d, out[i + 1].t - n.t); });
  return out;
}

// easy = melodi sahaja; medium = melodi + bass ringkas; hard = semua not asal.
export function arrange(notes, tier) {
  if (tier === 'hard') return notes;
  const right = notes.filter(n => n.hand === 'R'), left = notes.filter(n => n.hand === 'L');
  const high = (a, b) => a.m >= b.m, low = (a, b) => a.m <= b.m;
  // Melodi hanya dijarangkan jika ia laju; lagu ringkas kekal tepat.
  const source = right.length ? right : left, busy = busyRate(onsets(source));
  const gap = tier === 'easy' ? (busy > 3 ? 0.4 : 0) : (busy > 4.5 ? 0.2 : 0);
  const melody = oneLine(source, gap, high);
  if (tier === 'easy' || !right.length) return melody;
  return [...melody, ...oneLine(left, 0.6, low)].sort((a, b) => a.t - b.t || a.m - b.m);
}

// Not tangan kiri yang tidak dimainkan pengguna; komputer membunyikannya supaya lagu tetap ada bass.
export function backing(notes, played) {
  const key = n => `${n.t}:${n.m}`, mine = new Set(played.map(key));
  return notes.filter(n => n.hand === 'L' && !mine.has(key(n))).map(n => ({ ...n, backing: true }));
}

// Skor kesukaran: kelajuan di bahagian sibuk, chord, key hitam, lompatan dan panjang lagu.
export function difficulty(notes) {
  if (!notes.length) return 0;
  const groups = onsets(notes), busy = busyRate(groups);
  const chord = notes.length / groups.length - 1;
  const black = notes.filter(n => [1, 3, 6, 8, 10].includes(n.m % 12)).length / notes.length;
  let leap = 0, pairs = 0;
  for (const h of ['R', 'L']) {
    const line = notes.filter(n => n.hand === h);
    for (let i = 1; i < line.length; i++) { leap += Math.min(12, Math.abs(line[i].m - line[i - 1].m)); pairs++; }
  }
  const last = notes[notes.length - 1];
  return busy + chord + black * 3 + (pairs ? leap / pairs / 4 : 0) + Math.min(1.5, (last.t + last.d) / 120);
}
export const levelOf = score => score < 4.8 ? 1 : score < 7 ? 2 : 3;
