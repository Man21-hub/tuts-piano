import { tidy } from './notes.js';
import { leftHand } from './hands.js';

// Baca fail .mid. Pulangkan bahagian (satu per track + channel) dengan masa dalam saat.
export function parseMidiFile(buffer) {
  const v = new DataView(buffer);
  const tag = p => p + 4 <= v.byteLength ? String.fromCharCode(v.getUint8(p), v.getUint8(p + 1), v.getUint8(p + 2), v.getUint8(p + 3)) : '';
  if (tag(0) !== 'MThd') throw new Error('Ini bukan fail MIDI (.mid) yang sah.');
  const count = v.getUint16(10), division = v.getUint16(12);
  const tempos = [{ tick: 0, us: 500000 }];
  const meters = [{ tick: 0, num: 4, den: 4 }]; // 4/4 jika fail tidak menyatakannya
  const parts = new Map();
  let p = 8 + v.getUint32(4);

  for (let tr = 0; tr < count && p + 8 <= v.byteLength;) {
    const isTrack = tag(p) === 'MTrk';
    const end = Math.min(p + 8 + v.getUint32(p + 4), v.byteLength);
    if (isTrack) { readTrack(p + 8, end, tr); tr++; }
    p = end;
  }

  function readTrack(pos, end, tr) {
    let tick = 0, status = 0, name = '';
    const open = new Map(), mine = [];
    const varlen = () => { let n = 0, b; do { b = v.getUint8(pos++); n = n * 128 + (b & 127); } while (b & 128 && pos < end); return n; };
    const close = (key, at) => {
      const n = open.get(key)?.shift();
      if (n) n.end = at;
    };
    while (pos < end) {
      tick += varlen();
      if (pos >= end) break;
      if (v.getUint8(pos) & 0x80) status = v.getUint8(pos++);
      if (status === 0xff) {
        const type = v.getUint8(pos++), len = varlen();
        if (type === 0x51 && len === 3) tempos.push({ tick, us: v.getUint8(pos) << 16 | v.getUint16(pos + 1) });
        if (type === 0x58 && len >= 2 && v.getUint8(pos) && v.getUint8(pos + 1) < 7) meters.push({ tick, num: v.getUint8(pos), den: 2 ** v.getUint8(pos + 1) });
        if (type === 0x03 && !name) name = new TextDecoder().decode(new Uint8Array(buffer, pos, Math.min(len, end - pos))).trim();
        pos += len;
      } else if (status === 0xf0 || status === 0xf7) {
        pos += varlen();
      } else if (status >= 0x80 && status < 0xf0) {
        const kind = status & 0xf0, ch = status & 15, a = v.getUint8(pos++);
        const b = kind === 0xc0 || kind === 0xd0 ? 0 : v.getUint8(pos++);
        const key = ch * 128 + a;
        if (kind === 0x90 && b > 0) {
          const n = { tick, end: null, m: a, ch };
          mine.push(n);
          if (!open.has(key)) open.set(key, []);
          open.get(key).push(n);
        } else if (kind === 0x80 || kind === 0x90) close(key, tick);
      } else throw new Error('Fail MIDI ini rosak dan tidak dapat dibaca.');
    }
    for (const n of mine) {
      if (n.ch === 9) continue; // dram
      n.end ??= tick;
      const key = `${tr}:${n.ch}`;
      if (!parts.has(key)) parts.set(key, { name: name || `Track ${tr + 1}`, raw: [] });
      parts.get(key).raw.push(n);
    }
  }

  tempos.sort((a, b) => a.tick - b.tick);
  const smpte = division & 0x8000;
  let acc = 0;
  tempos.forEach((t, i) => {
    if (i) acc += (t.tick - tempos[i - 1].tick) * tempos[i - 1].us / division / 1e6;
    t.sec = acc;
  });
  const toSec = tick => {
    if (smpte) return tick / ((256 - (division >> 8)) * (division & 255));
    let lo = 0, hi = tempos.length - 1;
    while (lo < hi) { const mid = (lo + hi + 1) >> 1; if (tempos[mid].tick <= tick) lo = mid; else hi = mid - 1; }
    return tempos[lo].sec + (tick - tempos[lo].tick) * tempos[lo].us / division / 1e6;
  };

  const out = [...parts.values()].map(pt => ({
    name: pt.name,
    avg: pt.raw.reduce((s, n) => s + n.m, 0) / pt.raw.length,
    notes: pt.raw.map(n => { const t = toSec(n.tick); return { t, d: Math.max(0.05, toSec(n.end) - t), m: n.m }; }),
  }));
  if (!out.length) throw new Error('Fail MIDI ini tiada not untuk dimainkan.');
  out.bars = smpte ? [] : barTicks(meters, division, [...parts.values()].reduce((m, pt) => pt.raw.reduce((k, n) => Math.max(k, n.end), m), 0)).map(toSec);
  return out;
}

// Tick permulaan setiap bar. Tanda masa baru sentiasa memulakan bar baru.
function barTicks(meters, division, end) {
  meters.sort((a, b) => a.tick - b.tick);
  const out = [];
  meters.forEach((x, i) => {
    const stop = Math.min(end, meters[i + 1]?.tick ?? Infinity), step = Math.max(1, division * 4 * x.num / x.den);
    for (let t = x.tick; t < stop && out.length < 5000; t += step) out.push(t);
  });
  return out;
}

// Cadangan tangan: 1 bahagian = dibahagi oleh leftHand(); 2 = tinggi kanan, rendah kiri;
// lebih = guna yang bernama piano jika ada, jika tidak melodi di kanan dan iringan rendah di kiri.
export function suggestRoles(parts) {
  const pick = list => {
    if (list.length === 1) return new Map([[list[0], 'split']]);
    const [a, b] = list;
    return new Map(a.avg >= b.avg ? [[a, 'R'], [b, 'L']] : [[b, 'R'], [a, 'L']]);
  };
  let chosen = parts;
  if (parts.length > 2) {
    const piano = parts.filter(q => /piano|right|left|kanan|kiri|^(up|upper|down|lower)\b/i.test(q.name)).slice(0, 2);
    chosen = piano.length ? piano : melodyAndBass(parts);
  }
  const roles = pick(chosen);
  return parts.map(q => roles.get(q) || 'off');
}

// Lagu banyak alat. Bahagian yang jarang berbunyi diketepikan. Melodi: yang bernama begitu, atau yang pertama di separuh
// atas (skor biasanya bermula dengan alat melodi). Iringan: yang paling rendah, tetapi elakkan alat bass (purata bawah E2)
// jika ada pilihan lain, kerana notnya sedikit dan terlalu rendah untuk piano.
function melodyAndBass(parts) {
  const most = Math.max(...parts.map(q => q.notes.length)), busy = parts.filter(q => q.notes.length >= most * 0.3);
  const mean = busy.reduce((s, q) => s + q.avg, 0) / busy.length;
  const melody = busy.find(q => /melod|vocal|voice|lead|vokal/i.test(q.name)) || busy.find(q => q.avg >= mean) || busy[0];
  const below = busy.filter(q => q.avg < melody.avg - 3).sort((a, b) => a.avg - b.avg);
  const bass = below.find(q => q.avg >= 40) || below[0];
  return bass ? [melody, bass] : [melody];
}

export function buildNotes(parts, roles) {
  const left = leftHand(parts.flatMap((q, i) => roles[i] === 'split' ? q.notes : []));
  const all = parts.flatMap((q, i) => roles[i] === 'off' ? [] :
    q.notes.map(n => ({ ...n, hand: roles[i] === 'split' ? (left.has(n) ? 'L' : 'R') : roles[i] })));
  const start = all.reduce((m, n) => Math.min(m, n.t), Infinity);
  return tidy(all.map(n => ({ ...n, t: n.t - start })));
}

// Masa mula bar, dianjak sama seperti buildNotes. Bar kosong sebelum not pertama dibuang.
export function buildBars(parts, roles) {
  const start = parts.reduce((m, q, i) => roles[i] === 'off' ? m : q.notes.reduce((k, n) => Math.min(k, n.t), m), Infinity);
  const bars = (parts.bars || []).map(t => Math.max(0, t - start));
  return bars.slice(Math.max(0, bars.findLastIndex(t => t < 1e-3)));
}
