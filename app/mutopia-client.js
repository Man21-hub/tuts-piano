import { parseMidiFile, suggestRoles, buildNotes, buildBars } from './midi-file.js';

async function api(path, params) {
  const r = await fetch(`/api/${path}?${new URLSearchParams(params)}`);
  if (!r.ok) throw new Error((await r.json().catch(() => ({}))).error || 'ralat');
  return r.json();
}
export const searchOnline = (q, start, piano) => api('mutopia', { q, start, piano: piano ? 1 : 0 });

// Muat turun satu karya dan jadikan satu lagu bagi setiap bahagian (movement).
export async function fetchSongs(item) {
  const { files } = await api('mutopia/file', { path: item.path });
  const songs = [];
  for (const f of files) {
    try {
      const parts = parseMidiFile(Uint8Array.from(atob(f.data), c => c.charCodeAt(0)).buffer);
      const roles = suggestRoles(parts), notes = buildNotes(parts, roles);
      if (notes.length) songs.push({ id: `own-${crypto.randomUUID()}`, title: item.title, by: byline(item), notes, bars: buildBars(parts, roles), source: item.path, license: shortLicense(item.license), info: item.info });
    } catch { /* langkau bahagian yang rosak */ }
  }
  if (!songs.length) throw new Error('tiada not');
  if (songs.length > 1) songs.forEach((s, i) => { s.title += ` (bahagian ${i + 1})`; });
  return songs;
}

export const byline = item => [item.by.replace(/ \(\d.*\)$/, ''), item.opus].filter(Boolean).join(', ');
const shortLicense = s => s.replace('Creative Commons ', 'CC ').replace('Attribution-ShareAlike', 'BY-SA').replace('Attribution', 'BY');
