// Simpanan dalam browser: tetapan & rekod (localStorage), lagu import (IndexedDB).
export const load = (key, fallback) => { try { return JSON.parse(localStorage.getItem(`tuts.${key}`)) ?? fallback; } catch { return fallback; } };
export const save = (key, value) => { try { localStorage.setItem(`tuts.${key}`, JSON.stringify(value)); } catch { /* penuh atau disekat */ } };
// Tulis semuanya atau tidak langsung: jika satu gagal, nilai lama dikembalikan dan ralat dibaling.
export function saveAll(data) {
  const old = Object.keys(data).map(k => [`tuts.${k}`, localStorage.getItem(`tuts.${k}`)]);
  try { for (const k in data) if (data[k] != null) localStorage.setItem(`tuts.${k}`, JSON.stringify(data[k])); }
  catch (e) { for (const [k] of old) localStorage.removeItem(k); for (const [k, v] of old) if (v != null) localStorage.setItem(k, v); throw e; }
}

const db = () => new Promise((ok, no) => {
  const r = indexedDB.open('tuts', 1);
  r.onupgradeneeded = () => r.result.createObjectStore('songs', { keyPath: 'id' });
  r.onsuccess = () => ok(r.result);
  r.onerror = () => no(r.error);
});
async function run(mode, fn) {
  const d = await db();
  try {
    return await new Promise((ok, no) => {
      const tx = d.transaction('songs', mode), r = fn(tx.objectStore('songs'));
      tx.oncomplete = () => ok(r.result);
      tx.onerror = tx.onabort = () => no(tx.error);
    });
  } finally { d.close(); }
}
export const mySongs = () => run('readonly', s => s.getAll());
export const addSong = song => run('readwrite', s => s.put(song));
export const addSongs = list => run('readwrite', s => { for (const x of list) s.put(x); return {}; });
export const removeSong = id => run('readwrite', s => s.delete(id));
