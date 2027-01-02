// Latihan pantas baca staf, tanpa DOM. Item ditulis 'treble:C4'.
// Statistik setiap item: { n, miss, ms } — miss dan ms ialah purata bergerak (ms hanya untuk jawapan betul kali pertama).
import { toMidi } from './notes.js';

const RANGE = { treble: ['C4', 'G5'], bass: ['F2', 'C4'] };
const LEDGER = { treble: ['A3', 'C6'], bass: ['C2', 'E4'] };
const LETTERS = 'CDEFGAB';
const BLEND = 0.35, FAST = 1500, SLOW = 4000, CAP = 10000; // milisaat
const REPEAT = 3; // not yang silap keluar semula selepas dua not lain

const stepOf = name => Number(name[1]) * 7 + LETTERS.indexOf(name[0]);
export const nameOf = item => item.split(':')[1];
export const clefOf = item => item.split(':')[0];

export function poolOf(clef, ledger = false) {
  return (clef === 'both' ? ['treble', 'bass'] : [clef]).flatMap(c => {
    const [lo, hi] = (ledger ? LEDGER : RANGE)[c].map(stepOf);
    return Array.from({ length: hi - lo + 1 }, (_, i) => `${c}:${LETTERS[(lo + i) % 7]}${Math.floor((lo + i) / 7)}`);
  });
}

const slowness = s => s.ms == null ? 0 : Math.max(0, Math.min(1, (s.ms - FAST) / (SLOW - FAST)));
// Lebih besar = lebih kerap keluar. Not yang sudah lancar masih keluar sekali-sekala.
export const weight = s => s ? 1 + 6 * s.miss + 4 * slowness(s) : 3;
const mix = (old, now) => old == null ? now : old + (now - old) * BLEND;
export const learnt = (s, missed, ms) => ({ n: (s?.n || 0) + 1, miss: mix(s?.miss, missed ? 1 : 0), ms: missed || ms == null ? s?.ms ?? null : mix(s?.ms, Math.min(ms, CAP)) });

// Not lemah daripada yang paling lemah.
export const weakest = (stats, pool, max = 4) => pool.filter(i => stats[i] && (stats[i].miss > 0.25 || stats[i].ms > 3000))
  .sort((a, b) => weight(stats[b]) - weight(stats[a])).slice(0, max);

export class Sight {
  constructor(pool, stats, { anyOctave = false, random = Math.random } = {}) {
    Object.assign(this, { pool, anyOctave, random, stats: { ...stats } });
    Object.assign(this, { asked: 0, right: 0, clean: 0, times: [], recent: [], again: [] });
    this.next(null); // not pertama tidak dikira masanya
  }

  get want() { return toMidi(nameOf(this.current)); }

  next(now) {
    const due = this.again.findIndex(a => a.at <= this.asked);
    this.current = due >= 0 ? this.again.splice(due, 1)[0].item : this.pick();
    this.recent = [this.current, ...this.recent].slice(0, 2);
    this.asked++;
    this.shownAt = now; this.missed = false; this.slips = 0;
  }
  pick() {
    const open = this.pool.filter(i => !this.recent.includes(i) && !this.again.some(a => a.item === i));
    const from = open.length ? open : this.pool;
    let r = this.random() * from.reduce((s, i) => s + weight(this.stats[i]), 0);
    return from.find(i => (r -= weight(this.stats[i])) < 0) ?? from[from.length - 1];
  }

  // 'ok', 'wrong', atau 'octave' (nama betul, tempat salah).
  press(m, now) {
    const same = m % 12 === this.want % 12;
    if (m !== this.want && !(same && this.anyOctave)) { this.missed = true; this.slips++; return same ? 'octave' : 'wrong'; }
    const ms = this.shownAt == null ? null : now - this.shownAt;
    this.stats[this.current] = learnt(this.stats[this.current], this.missed, ms);
    this.right++;
    if (this.missed) this.again.push({ item: this.current, at: this.asked + REPEAT - 1 });
    else { this.clean++; if (ms != null) this.times.push(ms); }
    this.next(now);
    return 'ok';
  }
  reveal() { this.missed = true; return this.want; } // petunjuk dikira sebagai silap

  get average() { return this.times.length ? this.times.reduce((a, b) => a + b) / this.times.length : null; }
}
