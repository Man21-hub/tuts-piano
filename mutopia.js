// Carian dan muat turun dari Mutopia Project (muzik domain awam / Creative Commons).
// Mutopia tiada API, jadi halaman hasil carian mereka dihuraikan di sini.
import { inflateRawSync } from 'node:zlib';

const BASE = 'https://www.mutopiaproject.org/';
const FTP = `${BASE}ftp/`;
const MAX = 4 * 1024 * 1024;
const cache = new Map();

const ENT = { amp: '&', lt: '<', gt: '>', quot: '"', nbsp: ' ', apos: "'" };
const text = html => html.replace(/<[^>]*>/g, '')
  .replace(/&(?:#(\d+)|#x([\da-f]+)|(\w+));/gi, (all, d, h, n) => d || h ? String.fromCodePoint(d ? +d : parseInt(h, 16)) : ENT[n] ?? all)
  .replace(/\s+/g, ' ').trim();

export function parseResults(html) {
  const items = [];
  for (const chunk of html.split(/<table class="[^"]*result-table[^"]*">/).slice(1)) {
    const table = chunk.split('</table>')[0];
    const cells = [...table.matchAll(/<td>([\s\S]*?)<\/td>/g)].map(m => text(m[1]));
    const links = [...table.matchAll(/href="([^"]+)"/g)].map(m => m[1]);
    const file = links.find(l => l.startsWith(FTP) && /(\.mid|-mids\.zip)$/.test(l));
    if (!file || cells.length < 10) continue;
    const info = links.find(l => l.startsWith('piece-info.cgi?id='));
    items.push({
      path: file.slice(FTP.length), title: cells[0], by: cells[1].replace(/^by /, ''), opus: cells[2],
      instrument: cells[4].replace(/^for /, ''), license: cells[9], multi: file.endsWith('.zip'),
      info: info ? `${BASE}cgibin/${info}` : BASE,
    });
  }
  return { items, more: />Next \d+</.test(html) };
}

// Ambil setiap .mid daripada zip melalui central directory.
export function midisFromZip(buf) {
  let e = buf.length - 22;
  while (e >= 0 && buf.readUInt32LE(e) !== 0x06054b50) e--;
  if (e < 0) throw new Error('zip rosak');
  const out = [];
  let p = buf.readUInt32LE(e + 16);
  for (let n = Math.min(buf.readUInt16LE(e + 10), 60); n > 0 && buf.readUInt32LE(p) === 0x02014b50; n--) {
    const method = buf.readUInt16LE(p + 10), size = buf.readUInt32LE(p + 20), nameLen = buf.readUInt16LE(p + 28);
    const name = buf.toString('utf8', p + 46, p + 46 + nameLen), at = buf.readUInt32LE(p + 42);
    if (/\.midi?$/i.test(name) && (method === 0 || method === 8)) {
      const start = at + 30 + buf.readUInt16LE(at + 26) + buf.readUInt16LE(at + 28);
      const raw = buf.subarray(start, start + size);
      out.push({ name: name.split('/').pop(), data: method ? inflateRawSync(raw, { maxOutputLength: MAX }) : raw });
    }
    p += 46 + nameLen + buf.readUInt16LE(p + 30) + buf.readUInt16LE(p + 32);
  }
  return out.sort((a, b) => a.name.localeCompare(b.name, undefined, { numeric: true }));
}

async function get(url) {
  const res = await fetch(url, { signal: AbortSignal.timeout(20000) });
  if (!res.ok || !res.url.startsWith(BASE)) throw new Error(`Mutopia ${res.status}`);
  if (Number(res.headers.get('content-length')) > MAX) throw new Error('fail terlalu besar');
  const buf = Buffer.from(await res.arrayBuffer());
  if (buf.length > MAX) throw new Error('fail terlalu besar');
  return buf;
}

export async function search(query, start, pianoOnly) {
  // Carian Mutopia tidak mengenal huruf beraksen dalam pertanyaan ("für").
  const q = query.normalize('NFD').replace(/[\u0300-\u036f]/g, '').trim().slice(0, 80);
  const url = `${BASE}cgibin/make-table.cgi?${new URLSearchParams({ startat: start, searchingfor: q, Instrument: pianoOnly ? 'Piano' : '' })}`;
  if (!cache.has(url)) {
    const found = parseResults((await get(url)).toString('utf8'));
    if (cache.size > 200) cache.clear();
    cache.set(url, found);
  }
  return cache.get(url);
}

export async function download(path) {
  const url = new URL(path, FTP).href;
  if (!url.startsWith(FTP) || !/(\.mid|-mids\.zip)$/.test(url)) throw new Error('alamat tidak sah');
  const buf = await get(url);
  const files = url.endsWith('.zip') ? midisFromZip(buf) : [{ name: path.split('/').pop(), data: buf }];
  return { files: files.map(f => ({ name: f.name, data: f.data.toString('base64') })) };
}
