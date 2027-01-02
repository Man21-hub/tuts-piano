import { isBlack, noteName, fullName } from './notes.js';

// Warna dibaca daripada token CSS tema semasa (style.css).
const TOKENS = { bg: 'feature', ink: 'feature', lane: 'lane', line: 'rule', auto: 'backing', R: 'right', L: 'left', ok: 'good', bad: 'wrong', felt: 'accent', white: 'key', black: 'key-black', label: 'key-ink', gap: 'shell', onBlack: 'on-dark' };
const COL = {};
export function setStageTheme() {
  const css = getComputedStyle(document.documentElement);
  for (const k in TOKENS) COL[k] = css.getPropertyValue(`--${TOKENS[k]}`).trim();
}
const LOOKAHEAD = 3; // saat sebenar dari atas skrin ke keyboard

export function rangeFor(notes, full) {
  if (full || !notes.length) return [21, 108];
  let lo = Math.min(...notes.map(n => n.m)), hi = Math.max(...notes.map(n => n.m));
  lo -= lo % 12; hi += 11 - hi % 12;
  while (hi - lo < 35) { if (lo > 48) lo -= 12; else hi += 12; }
  return [Math.max(21, lo), Math.min(108, hi)];
}

// Lukis tiles dan keyboard pada canvas.
export class Stage {
  constructor(canvas) {
    this.canvas = canvas;
    this.g = canvas.getContext('2d');
    this.flashes = new Map();
    this.pops = [];
    this.setRange([36, 84]);
    new ResizeObserver(() => this.resize()).observe(canvas);
  }

  setRange([lo, hi]) { this.lo = lo; this.hi = hi; this.layout(); }

  resize() {
    const r = this.canvas.getBoundingClientRect(), k = devicePixelRatio || 1;
    if (!r.width) return;
    this.w = r.width; this.h = r.height;
    this.canvas.width = Math.round(r.width * k); this.canvas.height = Math.round(r.height * k);
    this.g.setTransform(k, 0, 0, k, 0, 0);
    this.layout();
  }

  layout() {
    if (!this.w) return;
    const whites = [];
    for (let m = this.lo; m <= this.hi; m++) if (!isBlack(m)) whites.push(m);
    const ww = this.w / whites.length;
    this.ww = ww;
    this.keys = new Map(whites.map((m, i) => [m, { x: i * ww, w: ww }]));
    for (let m = this.lo; m <= this.hi; m++) if (isBlack(m)) {
      const left = this.keys.get(m - 1), x = left ? left.x + ww : 0;
      this.keys.set(m, { x: x - ww * .3, w: ww * .6 });
    }
    this.kh = Math.min(this.h, Math.max(90, Math.min(190, ww * 4.6)));
    this.ky = this.h - this.kh;
  }

  flash(m, kind) { this.flashes.set(m, { kind, at: performance.now() }); }
  pop(m, text, kind) { this.pops.push({ m, text, kind, at: performance.now() }); }

  keyAt(x, y) {
    if (y < this.ky) return null;
    const hit = black => { for (const [m, k] of this.keys) if (isBlack(m) === black && x >= k.x && x < k.x + k.w) return m; return null; };
    return (y < this.ky + this.kh * .62 ? hit(true) : null) ?? hit(false);
  }

  // marks: key yang ditunjuk dalam pelajaran; names: papar nama C pada keyboard.
  draw({ engine = null, pressed, solfa, marks = null, names = true }) {
    if (!this.w) return;
    const { g, w, ky } = this, now = performance.now();
    g.fillStyle = COL.bg; g.fillRect(0, 0, w, this.h);
    const guide = new Map(marks || []);
    if (engine && ky > 0) {
      for (const [m, k] of this.keys) {
        if (isBlack(m)) { g.fillStyle = COL.lane; g.fillRect(k.x, 0, k.w, ky); }
        else if (m % 12 === 0) { g.fillStyle = COL.line; g.fillRect(k.x, 0, 1, ky); }
      }
      this.drawTiles(engine, solfa);
      const targets = engine.targets();
      if (targets.length && targets[0].t - engine.time < .5 * engine.speed) for (const n of targets) guide.set(n.m, n.hand);
    }
    this.drawKeys(pressed, guide, solfa, now, names);
    this.pops = this.pops.filter(p => now - p.at < 650);
    g.textAlign = 'center';
    for (const p of this.pops) {
      const k = this.keys.get(p.m);
      if (!k) continue;
      const a = (now - p.at) / 650;
      g.globalAlpha = 1 - a; g.fillStyle = COL[p.kind];
      g.font = '700 17px Outfit, system-ui, sans-serif';
      g.fillText(p.text, Math.max(40, Math.min(w - 40, k.x + k.w / 2)), ky - 24 - a * 34);
    }
    g.globalAlpha = 1;
  }

  drawTiles(e, solfa) {
    const { g, ky } = this, pps = ky / (LOOKAHEAD * e.speed);
    const top = e.time + LOOKAHEAD * e.speed;
    g.textAlign = 'center';
    g.save();
    g.beginPath(); g.rect(0, 0, this.w, ky); g.clip();
    for (const black of [false, true]) for (const n of e.notes) {
      if (n.t > top) break;
      if (isBlack(n.m) !== black || n.t + n.d < e.time || n.state === 'skipped') continue;
      const k = this.keys.get(n.m);
      if (!k) continue;
      const bottom = ky - (n.t - e.time) * pps, h = Math.max(20, n.d * pps - 4), y = bottom - h;
      const x = k.x + 2, tw = k.w - 4;
      const main = n.mine || (e.mode === 'demo' && !n.backing);
      g.globalAlpha = n.state === 'hit' ? .35 : n.state === 'missed' ? .45 : 1;
      g.fillStyle = n.state === 'hit' ? COL.ok : n.state === 'missed' ? COL.bad : main ? COL[n.hand] : COL.auto;
      g.beginPath(); g.roundRect(x, y, tw, h, Math.min(6, tw / 3)); g.fill();
      if (black && main && n.state === 'pending') { g.fillStyle = '#0005'; g.fillRect(x, y + 6, 3, h - 12); }
      if (main && tw > 13) {
        const label = noteName(n.m, solfa), size = Math.min(17, tw / (label.length * .68));
        g.fillStyle = COL.ink;
        g.font = `700 ${size}px Outfit, system-ui, sans-serif`;
        g.fillText(label, x + tw / 2, bottom - 7);
      }
    }
    g.restore(); g.globalAlpha = 1;
  }

  drawKeys(pressed, guide, solfa, now, names) {
    const { g, ky, kh, w } = this;
    g.fillStyle = COL.gap; g.fillRect(0, ky, w, kh);
    const pulse = .72 + .28 * Math.sin(now / 160);
    for (const black of [false, true]) for (const [m, k] of this.keys) {
      if (isBlack(m) !== black) continue;
      const h = black ? kh * .62 : kh;
      g.fillStyle = black ? COL.black : COL.white;
      g.beginPath(); g.roundRect(k.x + (black ? 0 : .5), ky, k.w - (black ? 0 : 1), h, [0, 0, 5, 5]); g.fill();
      let tint = null, alpha = 1;
      if (guide.has(m)) { tint = COL[guide.get(m)]; alpha = pulse; }
      if (pressed.has(m)) { tint = COL.ok; alpha = 1; }
      const f = this.flashes.get(m);
      if (f) {
        const a = (now - f.at) / (f.kind === 'auto' ? 260 : 380);
        if (a >= 1) this.flashes.delete(m);
        else { tint = COL[f.kind]; alpha = pressed.has(m) ? 1 : 1 - a; }
      }
      if (tint) { g.globalAlpha = alpha; g.fillStyle = tint; g.fill(); g.globalAlpha = 1; }
      if (black) { g.strokeStyle = COL.gap; g.lineWidth = 1; g.stroke(); }
      const show = guide.has(m) || pressed.has(m) || (names && m % 12 === 0);
      if (show && k.w > 11) {
        const label = m % 12 === 0 && !solfa ? fullName(m) : noteName(m, solfa);
        g.textAlign = 'center';
        g.fillStyle = black && !tint ? COL.onBlack : tint ? COL.ink : COL.label;
        g.font = `700 ${Math.min(15, k.w / (label.length * .68))}px Outfit, system-ui, sans-serif`;
        g.fillText(label, k.x + k.w / 2, ky + h - 10);
      }
    }
    g.fillStyle = COL.felt; g.fillRect(0, ky - 4, w, 5);
  }
}
