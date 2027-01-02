// Carta lajur kecil satu siri dalam HTML, dengan petunjuk pada tetikus dan papan kekunci.
import { el } from './dom.js';
import { scale } from './minutes.js';

export const minText = secs => secs > 0 && secs < 60 ? '<1 minit' : `${Math.round(secs / 60)} minit`;

// items: { label, title, secs, rows: [[nama, saat]], now, future }; mark: { at, text } garis rujukan dalam minit.
export function columns(items, { label, mark = null }) {
  const { max, ticks } = scale(Math.max(mark?.at || 0, ...items.map(i => i.secs / 60)));
  const box = el('div', null, 'chart'), plot = el('div', null, 'plot'), tip = el('div', null, 'tip');
  box.setAttribute('role', 'group'); box.setAttribute('aria-label', label);
  tip.hidden = true; tip.setAttribute('aria-hidden', 'true');
  for (const t of ticks) { const g = el('div', null, 'grid'); g.style.setProperty('--y', t / max); g.append(el('small', t)); plot.append(g); }
  const show = (col, i) => {
    tip.replaceChildren(el('b', minText(i.secs)), el('span', i.title), ...i.rows.filter(r => r[1] > 0).map(([name, secs]) => { const p = el('span', null, 'part'); p.append(el('span', name), el('b', minText(secs))); return p; }));
    tip.hidden = false;
    const half = tip.offsetWidth / 2, x = col.offsetLeft + col.offsetWidth / 2;
    tip.style.left = `${Math.max(half, Math.min(plot.clientWidth - half, x)) - half}px`;
    tip.style.bottom = `${col.querySelector('i').offsetHeight + 26}px`;
  };
  const cols = el('div', null, 'cols');
  for (const i of items) {
    const col = el('div', null, `col${i.now ? ' latest' : ''}`), bar = el('i');
    bar.style.height = `${i.secs / 60 / max * 100}%`;
    if (i.now && i.secs > 0) { const v = el('b', i.secs < 60 ? '<1' : Math.round(i.secs / 60)); v.style.bottom = bar.style.height; col.append(v); }
    col.append(bar, el('small', i.label));
    if (!i.future) {
      col.tabIndex = 0; col.setAttribute('role', 'img'); col.setAttribute('aria-label', `${i.title}: ${minText(i.secs)}`);
      col.onpointerenter = col.onfocus = () => show(col, i);
      col.onpointerleave = col.onblur = () => { tip.hidden = true; };
    }
    cols.append(col);
  }
  plot.append(cols);
  if (mark) { const m = el('div', null, 'target'); m.style.setProperty('--y', mark.at / max); m.append(el('small', mark.text)); plot.append(m); }
  plot.append(tip); box.append(plot); return box;
}
