import { COURSE, LESSONS } from './theory.js';
import { Exercise, judgeTaps, onsetsOf, beatsOf } from './exercise.js';
import { parsePart } from './songs.js';
import { toMidi, noteName } from './notes.js';
import { staff } from './staff.js';
import * as sound from './sound.js';
import { load, save } from './store.js';

const el = (tag, text, cls) => { const e = document.createElement(tag); if (text != null) e.textContent = text; if (cls) e.className = cls; return e; };
const rich = text => { const p = el('p'); text.split('**').forEach((t, i) => p.append(i % 2 ? el('b', t) : t)); return p; };
const pretty = (name, solfa) => solfa ? noteName(toMidi(name), true) : name.replace(/\d/, '').replace('#', '♯').replace('b', '♭');
const PRAISE = ['Betul!', 'Bagus!', 'Tepat!'];

// Skrin belajar: senarai pelajaran di kiri, pelajaran semasa di kanan.
export class Learn {
  constructor({ list, lesson, solfa, onProgress }) {
    Object.assign(this, { list, lesson, solfa, onProgress });
    this.done = new Set(load('lessons', []).filter(id => LESSONS.some(l => l.id === id)));
    this.marks = new Map();
    this.timers = [];
    this.active = false;
  }

  get progress() { return `${this.done.size}/${LESSONS.length}`; }
  nextLesson() { return LESSONS.find(l => !this.done.has(l.id)); }

  show() {
    this.active = true;
    if (!this.current) this.open(this.nextLesson() || LESSONS[0]);
    else { this.renderList(); this.openTask(this.index); }
  }
  hide() { this.active = false; this.stop(); this.marks.clear(); }

  stop() {
    this.timers.forEach(clearTimeout);
    this.timers = [];
    this.taps = null;
    if (this.sounding) sound.allOff();
    this.sounding = false;
  }
  after(sec, fn) { this.timers.push(setTimeout(fn, sec * 1000)); }

  renderList() {
    const next = this.nextLesson();
    this.list.replaceChildren(...COURSE.flatMap(level => {
      const count = level.lessons.filter(l => this.done.has(l.id)).length;
      const head = el('div', null, 'level-head');
      head.append(el('h3', level.name), el('small', `${count}/${level.lessons.length}`), el('p', level.about));
      const ol = el('ol');
      for (const l of level.lessons) {
        const li = el('li'), b = el('button'), ok = this.done.has(l.id);
        b.type = 'button';
        b.setAttribute('aria-pressed', l === this.current);
        b.append(el('span', l.title), el('small', ok ? '✓ Siap' : l === next ? (this.done.size ? 'Seterusnya' : 'Mula di sini') : '', ok ? 'ok' : 'next'));
        b.onclick = () => this.open(l);
        li.append(b); ol.append(li);
      }
      return [head, ol];
    }));
  }

  open(l) {
    this.stop();
    this.current = l;
    this.renderList();
    const box = this.lesson, listen = el('button', 'Dengar contoh');
    listen.type = 'button';
    listen.onclick = () => this.playExample(l.listen, l.tasks[0].type === 'tap' ? 76 : 96);
    this.card = el('section', null, 'task');
    const explain = el('div', null, 'explain');
    explain.append(el('h2', l.title), ...l.text.map(rich));
    if (l.staff) {
      const fig = el('figure');
      fig.append(staff(l.staff, l.clef), el('figcaption', l.staff.split(' ').map(n => pretty(n, this.solfa())).join('  ')));
      explain.append(fig);
    }
    explain.append(listen);
    box.replaceChildren(explain, this.card);
    box.scrollTop = 0;
    this.openTask(0);
    if (l.keys) l.keys.split(' ').forEach(n => this.marks.set(toMidi(n), 'L')); // ilustrasi, hilang bila mula menekan
    this.illustrating = Boolean(l.keys);
  }

  playExample(text, bpm) {
    this.stop();
    sound.unlockSound();
    if (this.illustrating) this.marks.clear();
    this.illustrating = false;
    this.sounding = true;
    const { notes, beats } = parsePart(text, 'R', bpm);
    for (const n of notes) {
      this.after(n.t, () => { sound.noteOn(n.m, 85, n.d * 0.95); this.marks.set(n.m, 'L'); });
      this.after(n.t + n.d * 0.9, () => this.marks.delete(n.m));
    }
    this.after(beats * 60 / bpm, () => { this.sounding = false; });
  }

  openTask(i) {
    this.stop();
    this.marks.clear();
    this.illustrating = false;
    this.index = i;
    const tasks = this.current.tasks, card = this.card;
    if (i >= tasks.length) { this.finish(); return; }
    const t = tasks[i];
    this.ex = ['quiz', 'tap'].includes(t.type) ? null : new Exercise(t);
    this.says = el('p', '', 'says'); this.says.setAttribute('role', 'status');
    this.body = el('div', null, 'body');
    const row = el('div', null, 'row'), skip = el('button', 'Langkau', 'quiet');
    skip.type = 'button'; skip.onclick = () => this.openTask(i + 1);
    card.replaceChildren(el('small', `Latihan ${i + 1} daripada ${tasks.length}`), el('h3', t.ask), this.body, this.says, row);
    if (this.ex) {
      const hint = el('button', 'Tunjuk key', 'quiet');
      hint.type = 'button'; hint.onclick = () => this.hint();
      row.append(hint);
      this.renderNotes();
    } else if (t.type === 'quiz') this.renderQuiz(t);
    else this.renderTap(t, row);
    row.append(skip);
  }

  hint() {
    this.hinting = true;
    this.marks.clear(); this.illustrating = false;
    this.ex.hints().forEach(m => this.marks.set(m, 'R'));
  }

  renderNotes() {
    const { ex } = this, t = ex.task, solfa = this.solfa();
    if (t.type === 'drill') {
      const now = ex.current;
      if (now) this.body.replaceChildren(t.clef ? staff(now, t.clef) : el('div', pretty(now, solfa), 'big'));
      this.body.append(el('small', `${ex.step}/${ex.need}`));
      return;
    }
    if (t.type === 'find') { this.body.replaceChildren(el('div', `${ex.step}/${ex.need}`, 'big')); return; }
    const pressed = t.type === 'chord' ? new Set([...ex.got.keys()].map(m => m % 12)) : null;
    this.body.replaceChildren(...t.notes.split(' ').map((n, i) => el('span', pretty(n, solfa), `chip${(pressed ? pressed.has(toMidi(n) % 12) : i < ex.step) ? ' ok' : !pressed && i === ex.step ? ' now' : ''}`)));
    if (t.type === 'chord') this.body.append(el('small', 'Tekan serentak. Dengan tetikus, klik satu demi satu.'));
  }

  // Dipanggil bagi setiap key yang ditekan. Pulangkan warna kilat untuk keyboard.
  note(m) {
    if (!this.active) return null;
    if (this.taps) { this.taps.push(performance.now()); return 'ok'; }
    if (this.illustrating) { this.marks.clear(); this.illustrating = false; }
    const { ex } = this;
    if (!ex || ex.done || this.sounding) return null;
    const r = ex.press(m, performance.now());
    if (r === 'wrong' || r === 'bass') {
      this.says.className = 'says bad';
      this.says.textContent = r === 'bass' ? 'Not betul, tetapi not paling rendah belum betul.' : `Itu ${noteName(m, this.solfa())}. Cuba lagi.`;
      if (ex.task.type === 'chord') this.renderNotes();
      return 'bad';
    }
    if (r === 'again') { this.say('Yang itu sudah. Cari yang lain.'); return null; }
    this.say('');
    this.renderNotes();
    if (ex.done) this.pass();
    else if (this.hinting) { if (['play', 'chord'].includes(ex.task.type)) this.hint(); else { this.hinting = false; this.marks.clear(); } }
    return 'ok';
  }

  say(text) { this.says.className = 'says'; this.says.textContent = text; }
  pass() {
    this.hinting = false; this.marks.clear();
    this.says.className = 'says ok';
    this.says.textContent = PRAISE[this.index % PRAISE.length];
    const next = this.index + 1;
    this.after(1, () => this.openTask(next));
  }

  renderQuiz(t) {
    const options = t.options.map((text, i) => ({ text, right: i === 0 })).sort(() => Math.random() - 0.5);
    this.body.className = 'body quiz';
    this.body.replaceChildren(...options.map(o => {
      const b = el('button', o.text); b.type = 'button';
      b.onclick = () => {
        b.disabled = true; b.classList.add(o.right ? 'ok' : 'bad');
        if (o.right) { this.body.querySelectorAll('button').forEach(x => { x.disabled = true; }); this.pass(); }
        else { this.says.className = 'says bad'; this.says.textContent = 'Belum tepat. Cuba pilihan lain.'; }
      };
      return b;
    }));
  }

  renderTap(t, row) {
    const beats = beatsOf(t.pattern), dots = Array.from({ length: beats }, () => el('span', null, 'dot'));
    const onsets = onsetsOf(t.pattern);
    dots.forEach((d, i) => { d.textContent = i % t.bar + 1; if (onsets.includes(i)) d.classList.add('hit'); if (onsets.some(o => o > i && o < i + 1)) d.textContent += ' dan'; if (i && i % t.bar === 0) d.classList.add('bar'); });
    this.body.replaceChildren(...dots);
    this.say('Tekan Mula, dengar satu bar kiraan, kemudian tekan mana-mana key.');
    const go = el('button', 'Mula', 'primary'); go.type = 'button';
    go.onclick = () => {
      this.stop(); sound.unlockSound(); go.blur(); go.disabled = true;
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
        this.taps = null; go.disabled = false; go.textContent = 'Cuba lagi';
        dots.forEach(d => d.classList.remove('on'));
        const r = judgeTaps(onsets.map(o => o * beat), taps);
        if (r.pass) { this.pass(); return; }
        this.says.className = 'says bad';
        this.says.textContent = !taps.length ? 'Tiada tekanan dikesan. Tekan key piano, atau A pada papan kekunci.'
          : r.extra && r.hits === onsets.length ? 'Terlalu banyak tekanan. Ikut bulatan yang berwarna sahaja.' : `${r.hits} daripada ${onsets.length} tepat. Dengar ketukan dan cuba lagi.`;
      });
    };
    row.append(go);
  }

  finish() {
    this.ex = null;
    this.done.add(this.current.id);
    save('lessons', [...this.done]);
    this.renderList(); this.onProgress();
    const i = LESSONS.indexOf(this.current), next = LESSONS[i + 1];
    const b = el('button', next ? `Seterusnya: ${next.title}` : 'Kembali ke pelajaran pertama', 'primary'), again = el('button', 'Ulang latihan', 'quiet');
    b.type = again.type = 'button';
    b.onclick = () => this.open(next || LESSONS[0]);
    again.onclick = () => this.openTask(0);
    const row = el('div', null, 'row'); row.append(again, b);
    this.card.replaceChildren(el('h3', 'Pelajaran siap'), el('p', next ? 'Ulang bila-bila masa, atau teruskan.' : 'Awak sudah habiskan seluruh kursus.'), row);
  }
}
