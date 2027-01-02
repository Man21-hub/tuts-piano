import { COURSE, LESSONS } from './theory.js';
import { Exercise, judgeTaps, onsetsOf, beatsOf } from './exercise.js';
import { parsePart } from './songs.js';
import { toMidi, noteName } from './notes.js';
import { staff } from './staff.js';
import { GOAL, EMPTY, dateOf, xpFor, viewOn, award } from './progress.js';
import * as sound from './sound.js';
import { load, save } from './store.js';
import { el, button, pretty } from './dom.js';
import { Reader } from './reader.js';

const rich = text => { const p = el('p'); text.split('**').forEach((t, i) => p.append(i % 2 ? el('b', t) : t)); return p; };
const shuffle = a => { const out = [...a]; for (let i = out.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [out[i], out[j]] = [out[j], out[i]]; } return out; };
const PRAISE = ['Betul!', 'Bagus!', 'Tepat!', 'Hebat!'];
const HEARTS = 5;
const WAVE = [0, 46, 72, 46, 0, -46, -72, -46]; // lenggok laluan, px

// Laluan pelajaran, dan pemain pelajaran: kad penerangan, latihan, nyawa, XP.
export class Learn {
  constructor({ path, stats, lesson, quit, solfa, anyOctave, onProgress, onLesson, onRound }) {
    Object.assign(this, { path, stats, lesson, quit, solfa, anyOctave, onProgress, onLesson, onRound });
    this.reader = new Reader(this);
    this.reading = false;
    this.done = new Set(load('lessons', []).filter(id => LESSONS.some(l => l.id === id)));
    this.state = { ...EMPTY, ...load('learn', {}) };
    this.marks = new Map();
    this.timers = [];
    this.active = false;
    this.inLesson = false;
    quit.querySelector('#q-leave').onclick = () => { quit.close(); this.exit(); };
    addEventListener('keydown', e => this.key(e));
  }

  get progress() { return `${this.done.size}/${LESSONS.length}`; }
  nextLesson() { return LESSONS.find(l => !this.done.has(l.id)); }
  // Terbuka jika yang sebelumnya siap. Pelajaran pertama setiap unit sentiasa terbuka, supaya yang sudah tahu asas boleh melompat.
  isOpen(l) {
    const i = LESSONS.indexOf(l);
    return this.done.has(l.id) || COURSE.some(u => u.lessons[0] === l) || this.done.has(LESSONS[i - 1]?.id);
  }

  show() { this.active = true; this.renderPath(); this.toCurrent(); }
  hide() { this.active = false; if (this.inLesson) this.exit(); }

  stop() {
    this.timers.forEach(clearTimeout);
    this.timers = [];
    this.taps = null;
    if (this.sounding) sound.allOff();
    this.sounding = false;
  }
  after(sec, fn) { this.timers.push(setTimeout(fn, sec * 1000)); }

  // ---------- Laluan ----------
  renderPath() {
    const next = this.nextLesson();
    let n = 0;
    this.path.replaceChildren(...COURSE.map((unit, u) => {
      const box = el('section', null, `unit u${u + 1}`), head = el('header'), ol = el('ol');
      const count = unit.lessons.filter(l => this.done.has(l.id)).length;
      const text = el('div'); text.append(el('h3', `Unit ${u + 1}: ${unit.name}`), el('p', unit.about));
      head.append(text, el('b', `${count}/${unit.lessons.length}`));
      for (const l of unit.lessons) {
        const li = el('li'), done = this.done.has(l.id), open = this.isOpen(l);
        const b = button(l.icon, `node${done ? ' done' : open ? '' : ' locked'}`, () => this.toggleCard(li, l));
        if (l.icon.length > 2) b.classList.add('long');
        b.setAttribute('aria-label', `${l.title}, ${done ? 'siap' : open ? 'terbuka' : 'terkunci'}`);
        b.setAttribute('aria-expanded', 'false');
        const spot = el('div', null, 'spot');
        spot.style.setProperty('--x', `${WAVE[n++ % WAVE.length]}px`);
        if (l === next) { li.className = 'current'; spot.append(el('span', this.done.size ? 'Sambung' : 'Mula', 'bubble')); }
        spot.append(b, el('span', l.title, 'name'));
        if (done) spot.append(el('span', '✓', 'tick'));
        li.append(spot); ol.append(li);
      }
      box.append(head, ol); return box;
    }));
    this.renderStats();
  }
  toCurrent() {
    const li = this.path.querySelector('.current');
    if (li && this.done.size) this.path.scrollTop += li.getBoundingClientRect().top - this.path.getBoundingClientRect().top - this.path.clientHeight / 2 + 60;
  }

  toggleCard(li, l) {
    const old = this.path.querySelector('.start-card'), same = old?.parentElement === li;
    if (old) { old.parentElement.querySelector('.node').setAttribute('aria-expanded', 'false'); old.remove(); }
    if (same) return;
    const card = el('div', null, 'start-card'), done = this.done.has(l.id);
    card.append(el('h4', l.title));
    if (this.isOpen(l)) {
      card.append(el('p', `${l.text.length} kad ringkas, ${l.tasks.length} latihan`), button(`${done ? 'Ulang kaji' : 'Mula'} +${xpFor(!done, false)} XP`, 'push', () => this.startLesson(l)));
    } else card.append(el('p', `Siapkan “${LESSONS[LESSONS.indexOf(l) - 1].title}” dahulu untuk buka pelajaran ini.`));
    li.append(card);
    li.querySelector('.node').setAttribute('aria-expanded', 'true');
    card.scrollIntoView({ block: 'nearest' });
  }

  renderStats() {
    const s = viewOn(this.state, dateOf());
    const tile = (value, label, cls) => { const d = el('div', null, `tile ${cls}`); d.append(el('b', value), el('span', label)); return d; };
    const goal = el('div', null, 'goal'), bar = this.bar(Math.min(1, s.today / GOAL));
    goal.append(el('h3', 'Matlamat hari ini'), bar, el('p', s.today >= GOAL ? `Tercapai! ${s.today} XP hari ini` : `${s.today}/${GOAL} XP`));
    this.stats.replaceChildren(tile(s.streak, 'hari berturut', 'streak'), tile(s.xp, 'jumlah XP', 'xp'), goal, this.reader.card());
  }
  bar(part) {
    const b = el('div', null, 'progress'), i = el('i');
    i.style.transform = `translateX(${(part - 1) * 100}%)`; b.append(i); return b;
  }

  // ---------- Pemain pelajaran ----------
  startLesson(l) {
    this.stop(); sound.unlockSound();
    this.current = l;
    this.queue = [...l.text.map(text => ({ type: 'teach', text })), ...l.tasks];
    this.total = this.queue.length;
    this.cleared = 0;
    this.hearts = HEARTS;
    this.slipped = new Set(); // latihan yang pernah silap atau dilangkau
    this.openFrame('Kemajuan pelajaran', 'Keluar dari pelajaran');
    this.updateHead();
    this.next();
  }
  startReading() {
    this.stop(); sound.unlockSound(); this.marks.clear();
    this.reading = true;
    this.openFrame('Masa yang tinggal', 'Keluar dari latihan');
    this.life.classList.add('count');
    this.reader.start();
  }

  // Kepala, badan dan bar bawah; dikongsi oleh pelajaran dan latihan baca not.
  openFrame(meterLabel, quitLabel) {
    this.inLesson = true;
    this.path.hidden = this.stats.hidden = true;
    this.lesson.hidden = false;
    this.onLesson(true);

    const head = el('div', null, 'l-head'), x = button('✕', 'icon', () => this.askQuit());
    x.setAttribute('aria-label', quitLabel);
    this.meter = this.bar(this.reading ? 1 : 0);
    this.meter.setAttribute('role', 'progressbar'); this.meter.setAttribute('aria-label', meterLabel);
    this.life = el('span', null, 'life');
    head.append(x, this.meter, this.life);
    this.body = el('div', null, 'l-body');
    this.foot = el('div', null, 'l-foot');
    this.lesson.replaceChildren(head, this.body, this.foot);
  }

  updateHead() {
    this.meter.firstChild.style.transform = `translateX(${(this.cleared / this.total - 1) * 100}%)`;
    this.meter.setAttribute('aria-valuenow', Math.round(this.cleared / this.total * 100));
    this.life.textContent = `♥ ${this.hearts}`;
    this.life.setAttribute('aria-label', `${this.hearts} nyawa`);
  }
  askQuit() { if (!this.reading && this.cleared && this.queue.length && this.hearts) this.quit.showModal(); else this.exit(); }
  exit() {
    this.stop(); this.marks.clear();
    this.ex = this.task = null;
    this.inLesson = this.reading = false;
    this.lesson.hidden = true; this.lesson.replaceChildren();
    this.path.hidden = this.stats.hidden = false;
    this.onLesson(false);
    this.renderPath(); this.toCurrent(); this.onProgress();
  }

  // Bar bawah. kind: '' biasa, 'ok' atau 'bad' selepas dijawab.
  setFoot(kind, title, text, label, action, ...extra) {
    this.primary = button(label, `push ${kind}`, action);
    const say = el('div', null, 'say'); say.setAttribute('role', 'status');
    if (title) say.append(el('b', title));
    if (text) say.append(el('span', text));
    this.foot.className = `l-foot ${kind}`;
    this.foot.replaceChildren(say, ...extra, this.primary);
  }
  say(text, bad = false) {
    const s = this.foot.querySelector('.say');
    s.classList.toggle('warn', bad); s.replaceChildren(el('span', text));
  }

  next() {
    this.stop(); this.marks.clear();
    this.ex = null; this.hinting = false; this.answered = false;
    if (!this.queue.length) { this.finish(); return; }
    const t = this.task = this.queue[0];
    this.slip = false;
    this.body.className = `l-body t-${t.type}`;
    this.body.scrollTop = 0;
    if (t.type === 'teach') { this.renderTeach(t); return; }
    this.area = el('div', null, 'area');
    this.body.replaceChildren(el('h2', t.ask), this.area);
    if (this.slipped.has(t)) this.body.prepend(el('small', 'Cuba sekali lagi', 'again'));
    ({ quiz: () => this.renderQuiz(t), ear: () => this.renderEar(t), match: () => this.renderMatch(t), order: () => this.renderOrder(t), tap: () => this.renderTap(t) }[t.type] || (() => this.renderPiano(t)))();
  }

  // Satu latihan tolak paling banyak satu nyawa. Pulangkan false jika nyawa habis.
  lose() {
    this.slipped.add(this.task);
    if (this.slip) return true;
    this.slip = true;
    this.hearts--;
    this.updateHead();
    if (this.hearts) return true;
    this.answered = true; this.ex = null;
    this.stop(); this.marks.clear();
    this.setFoot('bad', 'Nyawa habis', 'Tak apa, cuba semula dari awal.', 'Teruskan', () => this.fail());
    return false;
  }
  chime(ok) {
    for (const [m, at] of ok ? [[79, 0], [84, .09]] : [[51, 0], [50, .12]]) this.after(at, () => sound.noteOn(m, 60, .15));
  }
  right(auto = false) {
    this.stop();
    this.answered = true; this.ex = null; this.marks.clear();
    this.queue.shift(); this.cleared++;
    this.updateHead(); this.chime(true);
    this.setFoot('ok', PRAISE[this.cleared % PRAISE.length], '', 'Teruskan', () => this.next());
    if (auto) this.after(1.5, () => this.next()); // tangan di piano, tak perlu capai tetikus
  }
  // Jawapan salah: tunjuk yang betul, ulang soalan di hujung pelajaran.
  wrong(answer) {
    this.stop();
    this.answered = true;
    if (!this.lose()) return;
    this.queue.push(this.queue.shift());
    this.chime(false);
    this.setFoot('bad', 'Belum tepat', `Jawapan: ${answer}`, 'Teruskan', () => this.next());
  }
  skip() { this.slipped.add(this.task); this.queue.shift(); this.cleared++; this.updateHead(); this.next(); }

  play(text, bpm, show) {
    this.stop(); sound.unlockSound();
    if (show) this.marks.clear();
    this.sounding = true;
    const { notes, beats } = parsePart(text, 'R', bpm);
    for (const n of notes) {
      this.after(n.t, () => { sound.noteOn(n.m, 85, n.d * 0.95); if (show) this.marks.set(n.m, 'L'); });
      if (show) this.after(n.t + n.d * 0.9, () => this.marks.delete(n.m));
    }
    this.after(beats * 60 / bpm, () => { this.sounding = false; });
  }

  renderTeach(t) {
    const l = this.current;
    this.body.replaceChildren(el('small', l.title, 'topic'), rich(t.text));
    if (l.staff) {
      const fig = el('figure');
      fig.append(staff(l.staff, l.clef), el('figcaption', l.staff.split(' ').map(n => pretty(n, this.solfa())).join('  ')));
      this.body.append(fig);
    }
    this.body.append(button('♪ Dengar contoh', 'listen', () => this.play(l.listen, l.tasks.some(x => x.type === 'tap') ? 76 : 96, true)));
    if (l.keys) l.keys.split(' ').forEach(n => this.marks.set(toMidi(n), 'L'));
    this.setFoot('', '', l.keys ? 'Key yang dimaksudkan menyala pada keyboard di bawah.' : '', 'Teruskan', () => { this.queue.shift(); this.cleared++; this.updateHead(); this.next(); });
  }

  renderOptions(t) {
    let picked = null;
    const options = shuffle(t.options.map((text, i) => ({ text, right: i === 0 })));
    const buttons = options.map((o, i) => {
      const b = button(null, 'opt', () => {
        if (this.answered) return;
        picked = o;
        buttons.forEach(x => x.setAttribute('aria-pressed', x === b));
        this.primary.disabled = false;
      });
      b.setAttribute('aria-pressed', 'false');
      b.append(el('kbd', i + 1), el('span', o.text)); return b;
    });
    const box = el('div', null, 'options'); box.append(...buttons);
    this.area.append(box);
    this.setFoot('', '', '', 'Semak', () => {
      buttons.forEach((b, i) => { if (options[i].right) b.classList.add('ok'); else if (options[i] === picked) b.classList.add('bad'); });
      if (picked.right) this.right(); else this.wrong(t.options[0]);
    });
    this.primary.disabled = true;
  }
  renderQuiz(t) { this.renderOptions(t); }
  renderEar(t) {
    const again = button('♪ Dengar lagi', 'listen', () => { if (!this.answered) this.play(t.play, 90, false); });
    this.area.append(again);
    this.renderOptions(t);
    this.after(.4, () => this.play(t.play, 90, false));
  }

  renderMatch(t) {
    let chosen = null, left = t.pairs.length;
    const make = side => shuffle(t.pairs).map(p => {
      const b = button(p[side], 'opt', () => {
        if (this.answered) return;
        if (!chosen || chosen.side === side) { chosen?.b.setAttribute('aria-pressed', 'false'); chosen = chosen?.b === b ? null : { b, p, side }; if (chosen) b.setAttribute('aria-pressed', 'true'); return; }
        const pair = [chosen.b, b], ok = chosen.p === p;
        chosen = null;
        pair.forEach(x => { x.setAttribute('aria-pressed', 'false'); x.classList.add(ok ? 'ok' : 'bad'); x.disabled = ok; });
        if (ok) { if (!--left) this.right(); return; }
        setTimeout(() => pair.forEach(x => x.classList.remove('bad')), 500);
        if (this.lose()) this.say('Bukan pasangannya. Cuba lagi.', true);
      });
      b.setAttribute('aria-pressed', 'false'); return b;
    });
    const box = el('div', null, 'pairs'), a = make(0), c = make(1);
    a.forEach((b, i) => box.append(b, c[i]));
    this.area.append(box);
    this.setFoot('', '', 'Pilih satu di kiri, kemudian pasangannya di kanan.', 'Teruskan', null);
    this.primary.disabled = true;
  }

  renderOrder(t) {
    const line = el('div', null, 'answer'), bank = el('div', null, 'bank');
    const given = () => [...line.children].map(b => b.textContent);
    let items;
    do items = shuffle(t.items); while (items.every((x, i) => x === t.items[i]));
    bank.append(...items.map(text => {
      const b = button(text, 'word', () => {
        if (this.answered) return;
        (b.parentElement === bank ? line : bank).append(b);
        this.primary.disabled = bank.children.length > 0;
      });
      return b;
    }));
    this.area.append(line, bank);
    this.setFoot('', '', 'Tekan ikut susunan. Tekan semula untuk keluarkan.', 'Semak', () => {
      const ok = given().every((x, i) => x === t.items[i]);
      line.classList.add(ok ? 'ok' : 'bad');
      if (ok) this.right(); else this.wrong(t.items.join(' → '));
    });
    this.primary.disabled = true;
  }

  // ---------- Latihan di piano ----------
  renderPiano(t) {
    this.ex = new Exercise(t);
    this.setFoot('', '', 'Jawab dengan menekan piano.', 'Langkau', () => this.skip(), button('Tunjuk key', 'quiet', e => { this.hint(); e.currentTarget.blur(); }));
    this.primary.className = 'quiet'; this.primary = null; // Enter tidak patut melangkau
    this.renderNotes();
  }
  hint() {
    if (!this.ex) return;
    this.hinting = true;
    this.marks.clear();
    this.ex.hints().forEach(m => this.marks.set(m, 'R'));
  }
  renderNotes() {
    const { ex } = this, t = ex.task, solfa = this.solfa();
    if (t.type === 'drill') {
      const now = ex.current;
      if (now) this.area.replaceChildren(t.clef ? staff(now, t.clef) : el('div', pretty(now, solfa), 'big'));
      else this.area.replaceChildren();
      this.area.append(el('small', `${ex.step}/${ex.need}`));
      return;
    }
    if (t.type === 'find') { this.area.replaceChildren(el('div', `${ex.step}/${ex.need}`, 'big')); return; }
    const pressed = t.type === 'chord' ? new Set([...ex.got.keys()].map(m => m % 12)) : null;
    this.area.replaceChildren(...t.notes.split(' ').map((n, i) => el('span', pretty(n, solfa), `chip${(pressed ? pressed.has(toMidi(n) % 12) : i < ex.step) ? ' ok' : !pressed && i === ex.step ? ' now' : ''}`)));
    if (t.type === 'chord') this.area.append(el('small', 'Tekan serentak. Dengan tetikus, klik satu demi satu.'));
  }

  // Dipanggil bagi setiap key yang ditekan. Pulangkan warna kilat untuk keyboard.
  note(m) {
    if (!this.inLesson || this.quit.open) return null;
    if (this.reading) return this.reader.note(m);
    if (this.taps) { this.taps.push(performance.now()); return 'ok'; }
    const { ex } = this;
    if (!ex || ex.done) return null;
    const r = ex.press(m, performance.now());
    if (r === 'wrong' || r === 'bass') {
      if (!this.lose()) return 'bad';
      this.say(r === 'bass' ? 'Not betul, tetapi not paling rendah belum betul.' : `Itu ${noteName(m, this.solfa())}. Cuba lagi.`, true);
      if (ex.task.type === 'chord') this.renderNotes();
      return 'bad';
    }
    if (r === 'again') { this.say('Yang itu sudah. Cari yang lain.'); return null; }
    this.say('');
    this.renderNotes();
    if (ex.done) this.right(true);
    else if (this.hinting) { if (['play', 'chord'].includes(ex.task.type)) this.hint(); else { this.hinting = false; this.marks.clear(); } }
    return 'ok';
  }

  renderTap(t) {
    const beats = beatsOf(t.pattern), dots = Array.from({ length: beats }, () => el('span', null, 'dot'));
    const onsets = onsetsOf(t.pattern);
    dots.forEach((d, i) => { d.textContent = i % t.bar + 1; if (onsets.includes(i)) d.classList.add('hit'); if (onsets.some(o => o > i && o < i + 1)) d.textContent += ' dan'; if (i && i % t.bar === 0) d.classList.add('bar-line'); });
    this.area.append(...dots);
    const go = () => {
      this.stop(); sound.unlockSound();
      const start = this.primary; start.blur(); start.disabled = true;
      const beat = 60 / t.bpm, lead = 0.15, zero = performance.now() + (lead + t.bar * beat) * 1000;
      for (let i = 0; i < t.bar + beats; i++) {
        sound.click(lead + i * beat, i % t.bar === 0);
        this.after(lead + i * beat, () => {
          dots.forEach((d, k) => d.classList.toggle('on', k === i - t.bar));
          this.say(i < t.bar ? `Sedia… ${i + 1}` : 'Sekarang!');
        });
      }
      this.taps = [];
      this.after(lead + (t.bar + beats) * beat, () => {
        const taps = this.taps.map(x => (x - zero) / 1000).filter(x => x > -0.3);
        this.taps = null;
        dots.forEach(d => d.classList.remove('on'));
        const r = judgeTaps(onsets.map(o => o * beat), taps);
        if (r.pass) { this.right(true); return; }
        start.disabled = false; start.textContent = 'Cuba lagi';
        if (!taps.length) { this.say('Tiada tekanan dikesan. Tekan key piano, atau A pada papan kekunci.', true); return; }
        if (this.lose()) this.say(r.extra && r.hits === onsets.length ? 'Terlalu banyak tekanan. Ikut bulatan yang berwarna sahaja.' : `${r.hits} daripada ${onsets.length} tepat. Dengar ketukan dan cuba lagi.`, true);
      });
    };
    this.setFoot('', '', 'Tekan Mula, dengar satu bar kiraan, kemudian tekan mana-mana key.', 'Mula', go, button('Langkau', 'quiet', () => this.skip()));
  }

  // ---------- Tamat ----------
  fail() {
    this.stop();
    this.body.className = 'l-body t-end';
    this.body.replaceChildren(el('div', '♥', 'badge lost'), el('h2', 'Nyawa habis'), el('p', 'Baca semula kad penerangan, kemudian cuba lagi. Guna “Tunjuk key” bila tersekat.'));
    this.setFoot('', '', '', 'Cuba lagi', () => this.startLesson(this.current), button('Kembali ke laluan', 'quiet', () => this.exit()));
  }
  earn(xp) { this.state = award(this.state, xp, dateOf()); save('learn', this.state); }
  finish() {
    const l = this.current, first = !this.done.has(l.id), perfect = !this.slipped.size, xp = xpFor(first, perfect);
    const was = viewOn(this.state, dateOf());
    this.earn(xp);
    this.done.add(l.id);
    save('lessons', [...this.done]);
    this.onProgress();
    const stats = el('div', null, 'tiles');
    const tile = (value, label, cls) => { const d = el('div', null, `tile ${cls}`); d.append(el('b', value), el('span', label)); stats.append(d); };
    tile(`+${xp}`, 'XP', 'xp');
    tile(`${Math.round((1 - this.slipped.size / l.tasks.length) * 100)}%`, 'betul kali pertama', 'acc');
    tile(this.state.streak, 'hari berturut', 'streak');
    const notes = el('div', null, 'confetti'); notes.setAttribute('aria-hidden', 'true');
    for (let i = 0; i < 16; i++) { const s = el('span', '♪♫♩'[i % 3]); s.style.cssText = `left:${(i * 37 + 5) % 100}%;animation-delay:${i % 5 * .12}s`; notes.append(s); }
    this.body.className = 'l-body t-end';
    this.body.replaceChildren(notes, el('div', '★', 'badge'), el('h2', perfect ? 'Sempurna!' : 'Pelajaran siap!'), el('p', this.done.size === LESSONS.length ? 'Awak sudah habiskan seluruh kursus.' : was.today < GOAL && this.state.today >= GOAL ? `${l.title} siap. Matlamat hari ini tercapai!` : `${l.title} siap.`), stats);
    [72, 76, 79, 84].forEach((m, i) => this.after(i * .11, () => sound.noteOn(m, 75, .4)));
    this.setFoot('', '', '', 'Teruskan', () => this.exit());
  }

  // Enter = butang utama, nombor = pilihan.
  key(e) {
    if (!this.inLesson || e.repeat || e.ctrlKey || e.metaKey || e.altKey || document.querySelector('dialog[open]')) return;
    if (e.key === 'Escape') { this.askQuit(); return; }
    if (e.key === 'Enter') {
      const b = e.target.closest?.('button');
      if (b && b !== this.primary && !(b.matches('.opt[aria-pressed=true]') && !this.primary?.disabled)) return;
      e.preventDefault();
      if (this.primary && !this.primary.disabled) this.primary.click();
    } else if (/^[1-9]$/.test(e.key)) this.body.querySelectorAll('.options .opt')[e.key - 1]?.click();
  }
}
