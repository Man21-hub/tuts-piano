// Skrin latihan baca not. Menumpang bingkai pemain pelajaran dalam learn.js.
import { Sight, poolOf, weakest, nameOf, clefOf } from './sight.js';
import { staff } from './staff.js';
import { noteName } from './notes.js';
import * as sound from './sound.js';
import { load, save } from './store.js';
import { el, button, pretty } from './dom.js';

const SECONDS = 60;
const CLEFS = { treble: 'Treble', bass: 'Bass', both: 'Dua-dua' };
const sec = ms => `${(ms / 1000).toFixed(1)} s`;

export class Reader {
  constructor(host) {
    this.host = host; // Learn
    this.data = { clef: 'treble', ledger: false, notes: {}, best: {}, ...load('sight', {}) };
    if (!CLEFS[this.data.clef]) this.data.clef = 'treble';
  }
  get pool() { return poolOf(this.data.clef, this.data.ledger); }
  get bestKey() { return this.data.clef + (this.data.ledger ? '+' : ''); }
  save() { save('sight', this.data); }

  // Kad mula di sebelah laluan pelajaran.
  card() {
    const { data } = this, box = el('div', null, 'read-card'), seg = el('fieldset', null, 'seg'), info = el('p');
    const describe = () => {
      const weak = weakest(data.notes, this.pool), best = data.best[this.bestKey];
      info.textContent = [best && `Rekod: ${best} not seminit.`, weak.length && `Not lemah: ${weak.map(i => this.name(i)).join(', ')}.`].filter(Boolean).join(' ') || 'Not keluar pada staf. Tekan key yang betul secepat mungkin.';
    };
    seg.append(el('legend', 'Kunci'));
    for (const [value, text] of Object.entries(CLEFS)) {
      const label = el('label'), input = el('input');
      Object.assign(input, { type: 'radio', name: 'clef', value, checked: data.clef === value });
      input.onchange = () => { data.clef = value; this.save(); describe(); };
      label.append(input, el('span', text)); seg.append(label);
    }
    const ledger = el('label', null, 'check'), tick = el('input');
    Object.assign(tick, { type: 'checkbox', checked: data.ledger });
    tick.onchange = () => { data.ledger = tick.checked; this.save(); describe(); };
    ledger.append(tick, 'Termasuk garis tambahan');
    describe();
    box.append(el('h3', 'Baca not'), info, seg, ledger, button('Mula seminit', 'push', () => this.host.startReading()));
    return box;
  }
  name(item) { return this.host.solfa() ? pretty(nameOf(item), true) : nameOf(item); }

  start() {
    const { host } = this;
    this.game = new Sight(this.pool, this.data.notes, { anyOctave: host.anyOctave() });
    this.endsAt = null;
    host.body.className = 'l-body t-read';
    this.area = el('div', null, 'area');
    host.body.replaceChildren(el('h2', 'Tekan not ini'), this.area);
    host.setFoot('', '', 'Masa bermula bila awak tekan key pertama.', 'Tunjuk key', e => {
      e.currentTarget.blur(); host.marks.set(this.game.reveal(), 'R'); host.say('Not ini akan keluar lagi sebentar nanti.');
    });
    this.draw();
  }
  draw() {
    const { host, game } = this;
    const sheet = staff(nameOf(game.current), clefOf(game.current));
    sheet.style.maxWidth = ''; // satu not sahaja, jadi besarkan
    this.area.replaceChildren(sheet);
    host.life.textContent = game.clean;
    host.life.setAttribute('aria-label', `${game.clean} betul kali pertama`);
  }
  tick() {
    const left = this.endsAt - performance.now();
    if (left <= 0) { this.finish(); return; }
    this.host.meter.firstChild.style.transform = `translateX(${(left / SECONDS / 1000 - 1) * 100}%)`;
    this.host.meter.setAttribute('aria-valuenow', Math.ceil(left / SECONDS / 10));
    this.host.after(.1, () => this.tick());
  }

  note(m) {
    const { host, game } = this, now = performance.now();
    if (!game) return null;
    if (this.endsAt == null) { this.endsAt = now + SECONDS * 1000; host.say(''); this.tick(); }
    const r = game.press(m, now);
    if (r !== 'ok') {
      host.say(r === 'octave' ? 'Nama not betul, tetapi oktaf lain.' : `Itu ${noteName(m, host.solfa())}. Cuba lagi.`, true);
      if (game.slips > 1) host.marks.set(game.want, 'R');
      return 'bad';
    }
    this.data.notes = game.stats; this.save(); // disimpan terus, supaya keluar awal tidak membuang kemajuan
    host.marks.clear(); host.say(''); this.draw();
    return 'ok';
  }

  finish() {
    const { host, game, data } = this, old = data.best[this.bestKey] || 0, record = game.clean > old;
    this.game = null;
    host.stop(); host.marks.clear();
    if (record) { data.best[this.bestKey] = game.clean; this.save(); }
    const xp = game.clean >= 10 ? 10 : game.clean ? 5 : 0;
    if (xp) host.earn(xp);
    const tiles = el('div', null, 'tiles');
    for (const [value, label, cls] of [[game.clean, 'betul kali pertama', 'acc'], [game.average == null ? '–' : sec(game.average), 'purata setiap not', 'xp'], [`+${xp}`, 'XP', 'streak']]) {
      const t = el('div', null, `tile ${cls}`); t.append(el('b', value), el('span', label)); tiles.append(t);
    }
    const weak = weakest(game.stats, this.pool), list = el('div', null, 'weak-notes');
    for (const i of weak) { const f = el('figure'); f.append(staff(nameOf(i), clefOf(i)), el('figcaption', this.name(i))); list.append(f); }
    host.body.className = 'l-body t-end';
    host.body.replaceChildren(el('h2', record && old ? 'Rekod baru!' : 'Masa tamat'), el('p', record && old ? `Rekod lama ${old} not.` : old ? `Rekod awak ${Math.max(old, game.clean)} not.` : 'Ini rekod pertama awak untuk kunci ini.'), tiles,
      ...(weak.length ? [el('p', 'Not ini akan keluar lebih kerap:'), list] : []));
    if (record) [72, 76, 79, 84].forEach((m, i) => host.after(i * .11, () => sound.noteOn(m, 75, .4)));
    host.meter.firstChild.style.transform = 'translateX(-100%)';
    // Pusingan yang hampir tidak dimainkan tidak dikira. Pelan harian boleh menggantikan butang utama dengan langkah seterusnya.
    const plan = host.onRound(game.right >= 5 ? SECONDS : 0), again = () => host.startReading();
    if (plan?.go) host.setFoot('', '', plan.text, plan.label, plan.go, button('Main lagi', 'quiet', again));
    else host.setFoot('', '', plan?.text, 'Main lagi', again, button('Kembali', 'quiet', () => host.exit()));
  }
}
