// Pelayan kecil tanpa pakej luar. Bluetooth/MIDI dalam browser perlukan http://localhost.
import http from 'node:http';
import { readFile } from 'node:fs/promises';
import { existsSync } from 'node:fs';
import { spawn } from 'node:child_process';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { search, download } from './mutopia.js';

const ROOT = path.join(path.dirname(fileURLToPath(import.meta.url)), 'app');
const PORT = 8765;
const URL_ = `http://localhost:${PORT}/`;
const TYPES = { '.html': 'text/html', '.css': 'text/css', '.js': 'text/javascript', '.svg': 'image/svg+xml' };

function openBrowser() {
  if (process.argv.includes('--no-open')) return;
  // Firefox tiada Web Bluetooth, jadi cari Chrome atau Edge dahulu.
  const dirs = [process.env.ProgramFiles, process.env['ProgramFiles(x86)'], process.env.LOCALAPPDATA].filter(Boolean);
  const exe = ['Google/Chrome/Application/chrome.exe', 'Microsoft/Edge/Application/msedge.exe']
    .flatMap(p => dirs.map(d => path.join(d, p))).find(existsSync);
  if (exe) spawn(exe, [URL_], { detached: true, stdio: 'ignore' }).unref();
  else console.log(`Buka ${URL_} dalam Chrome atau Edge.`);
}

async function api(url, res) {
  const p = url.searchParams;
  const send = (code, body) => res.writeHead(code, { 'Content-Type': 'application/json; charset=utf-8' }).end(JSON.stringify(body));
  try {
    if (url.pathname === '/api/mutopia') send(200, await search(p.get('q') || '', Math.max(0, parseInt(p.get('start'), 10) || 0), p.get('piano') !== '0'));
    else if (url.pathname === '/api/mutopia/file') send(200, await download(p.get('path') || ''));
    else send(404, {});
  } catch (e) {
    console.log(`Mutopia: ${e.message}`);
    send(502, { error: e.message });
  }
}

const server = http.createServer(async (req, res) => {
  if (req.url.startsWith('/api/')) return api(new URL(req.url, URL_), res);
  try {
    const name = decodeURIComponent(new URL(req.url, URL_).pathname);
    const file = path.join(ROOT, name === '/' ? 'index.html' : name);
    if (!file.startsWith(ROOT + path.sep)) throw new Error('luar folder');
    const body = await readFile(file);
    res.writeHead(200, { 'Content-Type': `${TYPES[path.extname(file)] || 'application/octet-stream'}; charset=utf-8`, 'Cache-Control': 'no-cache' });
    res.end(body);
  } catch {
    res.writeHead(404).end('Tidak dijumpai');
  }
});

server.on('error', err => {
  if (err.code !== 'EADDRINUSE') throw err;
  console.log('App sudah berjalan. Membuka browser...');
  openBrowser();
});
server.listen(PORT, 'localhost', () => {
  console.log(`Tuts berjalan di ${URL_}\nBiarkan tetingkap ini terbuka semasa bermain. Tutup untuk berhenti.`);
  openBrowser();
});
