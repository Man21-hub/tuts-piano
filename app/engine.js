// Peraturan permainan tanpa DOM, supaya boleh diuji dalam Node.
// Masa nota dalam saat lagu; tetingkap ketepatan dalam saat sebenar.
const PERFECT = 0.08, GOOD = 0.2, EARLY_WAIT = 0.8, LEAD = 2.5, LOOP_LEAD = 1.5;

export class Engine {
  constructor(song, { mode = 'wait', hand = 'both', speed = 1, anyOctave = false } = {}, on = {}) {
    Object.assign(this, { mode, speed, anyOctave, on });
    this.notes = song.notes.map(n => ({ ...n, mine: mode !== 'demo' && !n.backing && (hand === 'both' || n.hand === hand), state: 'pending' }));
    this.duration = this.notes.reduce((m, n) => Math.max(m, n.t + n.d), 0);
    this.range = null; // [mula, tamat] dalam saat lagu semasa mengulang satu bahagian
    this.seek(0);
  }

  seek(t) {
    const end = this.range ? this.range[1] : Infinity;
    this.time = t - (this.range ? LOOP_LEAD : LEAD) * this.speed;
    for (const n of this.notes) { n.state = n.t < t - 1e-3 || n.t >= end - 1e-3 ? 'skipped' : 'pending'; n.wait = 0; n.off = 0; }
    this.slips = []; // tekanan salah: { t, want, got }
    this.total = this.notes.filter(n => n.mine && n.state === 'pending').length;
    Object.assign(this, { score: 0, combo: 0, maxCombo: 0, hits: 0, perfect: 0, missed: 0, wrong: 0, waited: 0, head: 0, chase: -Infinity, waiting: false, finished: false });
  }

  firstMine() {
    return this.notes.slice(this.head).find(n => n.mine && n.state === 'pending');
  }

  // Key yang perlu ditekan sekarang (satu not atau satu chord).
  targets() {
    const first = this.firstMine();
    return first ? this.notes.slice(this.head).filter(n => n.mine && n.state === 'pending' && n.t - first.t < 0.03) : [];
  }

  tick(dt) {
    if (this.finished) return;
    while (this.head < this.notes.length && this.notes[this.head].state !== 'pending') this.head++;
    let next = this.time + dt * this.speed;
    // Mod tunggu: jika pengguna menekan awal, lagu mengejar dengan laju.
    if (this.time < this.chase) next = Math.max(next, Math.min(this.chase, this.time + dt * this.speed * 6));
    let autoLimit = next;
    this.waiting = false;
    if (this.mode === 'wait') {
      const first = this.firstMine();
      if (first && next >= first.t) {
        next = Math.max(this.time, first.t);
        autoLimit = first.t - 1e-4; // iringan masuk serentak dengan tekanan pengguna
        this.waiting = true;
        if (this.hits) { this.waited += dt; first.wait += dt; } // masa mencari key, tidak termasuk not pertama
      }
    }
    this.time = next;
    for (let i = this.head; i < this.notes.length; i++) {
      const n = this.notes[i];
      if (n.t > next) break;
      if (n.state !== 'pending') continue;
      if (!n.mine) {
        if (n.t <= autoLimit) { n.state = 'auto'; this.on.auto?.(n); }
      } else if (this.mode === 'rhythm' && (next - n.t) / this.speed > GOOD) {
        n.state = 'missed'; this.missed++; this.combo = 0; this.on.miss?.(n);
      }
    }
    // Gelung tamat sebaik sahaja not terakhirnya tidak boleh dikejar lagi.
    if (this.time > (this.range ? this.range[1] + GOOD * this.speed : this.duration + 0.8 * this.speed)) { this.finished = true; this.on.end?.(); }
  }

  press(m) {
    if (this.finished || this.mode === 'demo') return null;
    const first = this.firstMine();
    if (!first) return null;
    const same = n => this.anyOctave ? n.m % 12 === m % 12 : n.m === m;
    const ahead = (first.t - this.time) / this.speed;
    let hit = null;
    if (this.mode === 'wait') {
      hit = this.targets().find(same);
      if (hit && ahead > EARLY_WAIT) return null; // terlalu awal: abaikan, bukan salah
    } else {
      const reach = GOOD * this.speed;
      for (let i = this.head; i < this.notes.length && this.notes[i].t <= this.time + reach; i++) {
        const n = this.notes[i];
        if (n.mine && n.state === 'pending' && same(n) && n.t >= this.time - reach) { hit = n; break; }
      }
    }
    if (!hit) {
      if (ahead > 0.6) return null; // tekanan bebas semasa senyap
      // Dalam chord, not terdekat dianggap yang dimaksudkan.
      const want = this.targets().reduce((a, b) => Math.abs(b.m - m) < Math.abs(a.m - m) ? b : a).m;
      this.slips.push({ t: first.t, want, got: m });
      this.wrong++; this.combo = 0;
      return { type: 'wrong' };
    }
    hit.off = (this.time - hit.t) / this.speed; // negatif = awal
    const off = Math.abs(hit.off);
    const type = this.mode === 'wait' || off <= PERFECT ? 'perfect' : 'good';
    hit.state = 'hit';
    if (this.mode === 'wait') this.chase = hit.t;
    this.hits++; this.combo++;
    if (type === 'perfect') this.perfect++;
    this.maxCombo = Math.max(this.maxCombo, this.combo);
    this.score += (type === 'perfect' ? 100 : 60) + Math.min(this.combo, 50);
    return { type, note: hit };
  }

  accuracy() {
    const tries = this.hits + this.missed + this.wrong;
    return tries ? this.hits / tries : 1;
  }

  stars() {
    const a = this.hits ? this.accuracy() : 0;
    return a >= 0.95 ? 3 : a >= 0.8 ? 2 : a >= 0.5 ? 1 : 0;
  }
}
