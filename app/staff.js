// Lukis not pada staf sebagai SVG.
const NS = 'http://www.w3.org/2000/svg';
const LETTERS = 'CDEFGAB';
const BOTTOM = { treble: 4 * 7 + 2, bass: 2 * 7 + 4 }; // garis bawah: E4, G2

export function staff(names, clef) {
  const notes = names.split(' '), gap = 7, top = 44, width = 90 + notes.length * 52;
  const svg = document.createElementNS(NS, 'svg');
  const add = (tag, attrs, text) => { const e = document.createElementNS(NS, tag); for (const k in attrs) e.setAttribute(k, attrs[k]); if (text) e.textContent = text; svg.append(e); return e; };
  svg.setAttribute('viewBox', `0 0 ${width} 150`);
  svg.setAttribute('class', 'staff'); svg.setAttribute('role', 'img');
  svg.setAttribute('aria-label', `Staf ${clef} dengan ${notes.length} not`);
  svg.style.maxWidth = `${width * 1.3}px`;
  for (let i = 0; i < 5; i++) add('line', { x1: 8, x2: width - 8, y1: top + i * gap * 2, y2: top + i * gap * 2 });
  if (clef === 'treble') add('text', { x: 14, y: top + gap * 8 - 2, 'font-size': 62, class: 'clef' }, '\u{1D11E}');
  else add('text', { x: 14, y: top + gap * 6 - 1, 'font-size': 50, class: 'clef' }, '\u{1D122}');
  notes.forEach((name, i) => {
    const pos = Number(name.at(-1)) * 7 + LETTERS.indexOf(name[0]) - BOTTOM[clef], x = 92 + i * 52, y = top + gap * (8 - pos);
    for (let p = -2; p >= pos; p -= 2) add('line', { x1: x - 15, x2: x + 15, y1: top + gap * (8 - p), y2: top + gap * (8 - p) });
    for (let p = 10; p <= pos; p += 2) add('line', { x1: x - 15, x2: x + 15, y1: top + gap * (8 - p), y2: top + gap * (8 - p) });
    add('ellipse', { cx: x, cy: y, rx: 9, ry: 6.3, transform: `rotate(-18 ${x} ${y})` });
    const up = pos < 4;
    add('line', { x1: up ? x + 8.4 : x - 8.4, x2: up ? x + 8.4 : x - 8.4, y1: y, y2: up ? y - 42 : y + 42, class: 'stem' });
  });
  return svg;
}
