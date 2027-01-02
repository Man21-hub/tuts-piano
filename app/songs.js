import { toMidi, tidy } from './notes.js';

// Notasi: "C4" = 1 beat, "C4:2" = 2 beat, "C3+G3:4" = chord, "-" = senyap.
// Semua melodi di sini domain awam.
const C = 'C3+G3', F = 'F2+C3', G = 'G2+D3', D = 'D3+A3';
const bars = (len, ...roots) => roots.map(r => `${r}:${len}`).join(' ');
const x = (s, n) => Array(n).fill(s).join(' ');

const twA = 'C4 C4 G4 G4 A4 A4 G4:2 F4 F4 E4 E4 D4 D4 C4:2';
const twB = 'G4 G4 F4 F4 E4 E4 D4:2';
const twLA = 'C3:4 F3:2 C3:2 F3:2 C3:2 G2:2 C3:2';
const twLB = 'C3:2 F3:2 C3:2 G2:2';

const odA = 'E4 E4 F4 G4 G4 F4 E4 D4 C4 C4 D4 E4';
const od1 = `${odA} E4:1.5 D4:.5 D4:2`, od2 = `${odA} D4:1.5 C4:.5 C4:2`;
const odL1 = `${C}:4 ${C}:4 ${C}:4 ${G}:4`, odL2 = `${C}:4 ${C}:4 ${C}:4 ${G}:2 ${C}:2`;

const jbA = 'E4 E4 E4:2 E4 E4 E4:2 E4 G4 C4:1.5 D4:.5 E4:4 F4 F4 F4:1.5 F4:.5 F4 E4 E4 E4:.5 E4:.5';

const q = s => s.split(' ').map(n => n.includes(':') ? n : `${n}:.25`).join(' ');
const feTurn = 'E5 D#5 E5 B4 D5 C5';
const feA = end => q(`${feTurn} A4:.5 - C4 E4 A4 B4:.5 - E4 G#4 B4 C5:.5 - E4 E5 D#5 ${feTurn} A4:.5 - C4 E4 A4 B4:.5 - E4 C5 B4 ${end}`);
const feAm = 'A2 E3 A3 -:.75', feE = 'E2 E3 G#3 -:.75';
const feLA = q(`-:1.5 ${feAm} ${feE} ${feAm} -:1.5 ${feAm} ${feE}`);

const mnA = 'D5 G4:.5 A4:.5 B4:.5 C5:.5 D5 G4 G4 E5 C5:.5 D5:.5 E5:.5 F#5:.5 G5 G4 G4 C5 D5:.5 C5:.5 B4:.5 A4:.5 B4 C5:.5 B4:.5 A4:.5 G4:.5';

const snA = 'G4:1.5 A4:.5 G4 E4:3', snB = 'A4:2 A4 C5:1.5 B4:.5 A4';
const agA = 'G4:2 B4:.5 G4:.5 B4:2 A4', agB = 'G4:2 E4 D4:2 D4';

const DEFS = [
  { id: 'mary', title: 'Mary Had a Little Lamb', by: 'Lagu kanak-kanak', level: 1, bpm: 110, bar: 4,
    R: 'E4 D4 C4 D4 E4 E4 E4:2 D4 D4 D4:2 E4 G4 G4:2 E4 D4 C4 D4 E4 E4 E4 E4 D4 D4 E4 D4 C4:4',
    L: bars(4, 'C3', 'C3', 'G2', 'C3', 'C3', 'C3', 'G2', 'C3') },
  { id: 'twinkle', title: 'Twinkle Twinkle Little Star', by: 'Lagu kanak-kanak', level: 1, bpm: 100, bar: 4,
    R: `${twA} ${twB} ${twB} ${twA}`, L: `${twLA} ${twLB} ${twLB} ${twLA}` },
  { id: 'ode', title: 'Ode to Joy', by: 'Beethoven', level: 1, bpm: 108, bar: 4,
    R: `${od1} ${od2} D4 D4 E4 C4 D4 E4:.5 F4:.5 E4 C4 D4 E4:.5 F4:.5 E4 D4 C4 D4 G3:2 ${od2}`,
    L: `${odL1} ${odL2} ${x(`${G}:2 ${C}:2`, 2)} ${G}:2 ${C} ${G} ${C} ${G}:3 ${odL2}` },
  { id: 'birthday', title: 'Happy Birthday', by: 'Hill & Hill', level: 1, bpm: 100, bar: 3, pickup: 1,
    R: 'G4:.75 G4:.25 A4 G4 C5 B4:2 G4:.75 G4:.25 A4 G4 D5 C5:2 G4:.75 G4:.25 G5 E5 C5 B4 A4 F5:.75 F5:.25 E5 C5 D5 C5:3',
    L: `- ${bars(3, C, G, G, C, C, F)} ${C}:2 ${G} ${C}:3` },
  { id: 'jingle', title: 'Jingle Bells', by: 'J. Pierpont', level: 1, bpm: 150, bar: 4,
    R: `${jbA} E4 D4 D4 E4 D4:2 G4:2 ${jbA} G4 G4 F4 D4 C4:4`,
    L: bars(4, C, C, C, C, F, C, D, G, C, C, C, C, F, C, G, C) },
  { id: 'saints', title: 'When the Saints Go Marching In', by: 'Lagu rakyat Amerika', level: 2, bpm: 150, bar: 4, pickup: 3,
    R: 'C4 E4 F4 G4:4 - C4 E4 F4 G4:4 - C4 E4 F4 G4:2 E4:2 C4:2 E4:2 D4:4 - E4 E4 D4 C4:3 C4 E4:2 G4 G4 F4:4 -:2 E4 F4 G4:2 E4:2 C4:2 D4:2 C4:4',
    L: `-:3 ${bars(4, 'C3', 'C3', 'C3', 'C3', 'C3', 'C3', 'G2', 'G2', 'C3', 'C3', 'F2', 'F2', 'C3', 'G2', 'C3')}` },
  { id: 'silent', title: 'Silent Night', by: 'F. X. Gruber', level: 2, bpm: 88, bar: 3,
    R: `${snA} ${snA} D5:2 D5 B4:3 C5:2 C5 G4:3 ${snB} ${snA} ${snB} ${snA} D5:2 D5 F5:1.5 D5:.5 B4 C5:3 E5:3 C5 G4 E4 G4:1.5 F4:.5 D4 C4:3`,
    L: bars(3, C, C, C, C, G, G, C, C, F, F, C, C, F, F, C, C, G, G, C, C, C, G, C) },
  { id: 'grace', title: 'Amazing Grace', by: 'Lagu tradisional', level: 2, bpm: 84, bar: 3, pickup: 1,
    R: `D4 ${agA} ${agB} ${agA} D5:3 D5:2 B4 D5:2 B4:.5 G4:.5 B4:2 A4 ${agB} ${agA} G4:3`,
    L: `- ${bars(3, G, G, C, G, G, G, D, D, G, G, C, G, G, D, G)}` },
  { id: 'canon', title: 'Canon in D (ringkas)', by: 'Pachelbel', level: 2, bpm: 92, bar: 4,
    R: `F#5:2 E5:2 D5:2 C#5:2 B4:2 A4:2 B4:2 C#5:2 D5:2 C#5:2 B4:2 A4:2 G4:2 F#4:2 G4:2 E4:2
        D4 F#4 A4 G4 F#4 D4 F#4 E4 D4 B3 D4 A4 G4 B4 A4 G4 D4+F#4+D5:4`.replace(/\s+/g, ' '),
    L: `${x('D3:2 A2:2 B2:2 F#2:2 G2:2 D2:2 G2:2 A2:2', 3)} D2+D3:4` },
  { id: 'minuet', title: 'Minuet in G', by: 'Petzold / Buku Nota Bach', level: 3, bpm: 112, bar: 3,
    R: `${mnA} F#4 G4:.5 A4:.5 B4:.5 G4:.5 A4:3 ${mnA} A4 B4:.5 A4:.5 G4:.5 F#4:.5 G4:3`,
    L: `G3:2 A3 B3:3 C4:3 B3:3 A3:3 G3:3 D4 B3 G3 D4 D3:.5 C4:.5 B3:.5 A3:.5
        B3:2 A3 G3 B3 G3 C4:3 B3 C4:.5 B3:.5 A3:.5 G3:.5 A3:2 F#3 G3:2 B3 C4 D4 D3 G3:2 G2`.replace(/\s+/g, ' ') },
  { id: 'elise', title: 'Für Elise (bahagian awal)', by: 'Beethoven', level: 3, bpm: 66, bar: 1.5, pickup: .5,
    R: `${q('E5 D#5')} ${feA('A4:.5 - B4 C5 D5')} ${q('E5:.75 G4 F5 E5 D5:.75 F4 E5 D5 C5:.75 E4 D5 C5 B4:.5 - E4 E5 D#5')} ${feA('A4:1.5')}`,
    L: `-:.5 ${feLA} ${q(`${feAm} C3 G3 C4 -:.75 G2 G3 B3 -:.75 ${feAm} E2 E3 -:1`)} ${feLA} ${q(feAm)}` },
];

export function parsePart(text, hand, bpm) {
  let beat = 0;
  const notes = [];
  for (const token of text.trim().split(' ')) {
    const [names, len = '1'] = token.split(':');
    const d = Number(len);
    if (!(d > 0)) throw new Error(`Panjang tidak sah: ${token}`);
    if (names !== '-') for (const n of names.split('+')) notes.push({ t: beat * 60 / bpm, d: d * 60 / bpm, m: toMidi(n), hand });
    beat += d;
  }
  return { notes, beats: beat };
}

export const SONGS = DEFS.map(s => {
  const r = parsePart(s.R, 'R', s.bpm), l = parsePart(s.L, 'L', s.bpm);
  return { id: s.id, title: s.title, by: s.by, level: s.level, bar: s.bar, pickup: s.pickup || 0,
    // Masa mula setiap bar; not pickup dikira sebahagian daripada bar pertama.
    bars: Array.from({ length: Math.round((r.beats - (s.pickup || 0)) / s.bar) }, (_, i) => i && ((s.pickup || 0) + i * s.bar) * 60 / s.bpm),
    beats: [r.beats, l.beats], notes: tidy([...r.notes, ...l.notes]) };
});
