// Pembantu DOM kecil yang dikongsi oleh skrin pelajaran.
import { toMidi, noteName } from './notes.js';
export const el = (tag, text, cls) => { const e = document.createElement(tag); if (text != null) e.textContent = text; if (cls) e.className = cls; return e; };
export const button = (text, cls, onclick) => { const b = el('button', text, cls); b.type = 'button'; b.onclick = onclick; return b; };
export const pretty = (name, solfa) => solfa ? noteName(toMidi(name), true) : name.replace(/\d/, '').replace('#', '♯').replace('b', '♭');
