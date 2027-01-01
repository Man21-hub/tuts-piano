import { toMidi } from './notes.js';

const WINDOW = 3000; // chord boleh ditekan satu demi satu dalam 3 saat (untuk tetikus)
const list = s => s.split(' ').map(toMidi);

// Peraturan satu latihan, tanpa DOM. press() pulangkan 'ok', 'wrong' atau 'again'; semak .done.
export class Exercise {
  constructor(task, random = Math.random) {
    this.task = task;
    this.done = false;
    this.got = new Map();
    this.step = 0;
    if (task.type === 'find') this.need = task.count;
    if (task.type === 'play') this.labels = task.notes.split(' ');
    if (task.type === 'drill') {
      const pool = task.pool.split(' ');
      this.labels = [];
      while (this.labels.length < task.n) {
        const pick = pool[Math.floor(random() * pool.length)];
        if (pick !== this.labels[this.labels.length - 1]) this.labels.push(pick);
      }
    }
    if (this.labels) { this.notes = this.labels.map(toMidi); this.need = this.notes.length; }
    if (task.type === 'chord') { this.notes = list(task.notes); this.need = this.notes.length; }
  }

  get current() { return this.labels?.[this.step]; }

  hints() {
    const { type } = this.task;
    if (type === 'find') { const m = toMidi(this.task.note); return [m - 24, m - 12, m, m + 12].filter(k => k >= 36 && k <= 96 && !this.got.has(k)); }
    if (type === 'chord') return this.notes;
    return this.notes && !this.done ? [this.notes[this.step]] : [];
  }

  press(m, now = 0) {
    if (this.done) return 'again';
    const { type } = this.task, pc = m % 12;
    if (type === 'find') {
      if (pc !== toMidi(this.task.note) % 12) return 'wrong';
      if (this.got.has(m)) return 'again';
      this.got.set(m, now);
      this.step = this.got.size;
    } else if (type === 'chord') {
      for (const [k, t] of this.got) if (now - t > WINDOW) this.got.delete(k);
      if (!this.notes.some(n => n % 12 === pc)) { this.got.clear(); this.step = 0; return 'wrong'; }
      this.got.set(m, now);
      const classes = new Set([...this.got.keys()].map(k => k % 12));
      this.step = classes.size;
      if (this.step === this.need && this.task.bass && Math.min(...this.got.keys()) % 12 !== toMidi(`${this.task.bass}4`) % 12) {
        this.got.clear(); this.step = 0; return 'bass';
      }
    } else {
      if (this.notes[this.step] % 12 !== pc) return 'wrong';
      this.step++;
    }
    this.done = this.step >= this.need;
    return 'ok';
  }
}

export const onsetsOf = pattern => { let t = 0; return pattern.split(' ').map(d => { const at = t; t += Number(d); return at; }); };
export const beatsOf = pattern => pattern.split(' ').reduce((s, d) => s + Number(d), 0);

// Bandingkan tekanan dengan rentak (saat). Kelewatan tetap yang kecil (Bluetooth, speaker) dimaafkan.
export function judgeTaps(expected, taps, tolerance = 0.16) {
  const off = expected.map(e => taps.length ? taps.reduce((b, t) => Math.abs(t - e) < Math.abs(b) ? t - e : b, Infinity) : Infinity);
  const near = off.filter(o => Math.abs(o) < 0.3).sort((a, b) => a - b);
  const shift = Math.max(-0.12, Math.min(0.12, near[Math.floor(near.length / 2)] || 0));
  const hits = off.filter(o => Math.abs(o - shift) <= tolerance).length;
  return { hits, extra: Math.max(0, taps.length - expected.length), pass: hits === expected.length && taps.length === expected.length };
}
