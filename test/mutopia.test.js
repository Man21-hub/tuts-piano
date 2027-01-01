import test from 'node:test';
import assert from 'node:assert/strict';
import { deflateRawSync } from 'node:zlib';
import { parseResults, midisFromZip, download } from '../mutopia.js';

test('Mutopia: hurai jadual hasil', () => {
  const f = 'https://www.mutopiaproject.org/ftp/B/x/x';
  const r = parseResults(`<table class="table-bordered result-table"><tr><td>F&uuml;r &amp; Elise</td><td>by L. V. Beethoven</td><td>WoO 59</td><td>&nbsp;</td></tr>
    <tr><td>for Piano</td><td>1810</td><td>Classical</td><td></td></tr><tr><td>B</td><td><a href="../legal.html">Public Domain</a></td><td><a href="piece-info.cgi?id=931">More</a></td></tr>
    <tr><td><a href="${f}.mid">.mid</a></td></tr></table><a>Next 10</a>`);
  assert.ok(r.more);
  assert.equal(r.items[0].path, 'B/x/x.mid');
  assert.equal(r.items[0].by, 'L. V. Beethoven');
  assert.equal(r.items[0].license, 'Public Domain');
  assert.deepEqual(parseResults('<p>Sorry</p>'), { items: [], more: false });
});
test('Mutopia: zip dibaca ikut susunan', () => {
  const local = [], dir = []; let at = 0;
  for (const name of ['a-10.mid', 'a-2.mid', 'baca.txt']) {
    const data = deflateRawSync(Buffer.from(name)), h = Buffer.alloc(30), d = Buffer.alloc(46);
    h.writeUInt32LE(0x04034b50); h.writeUInt16LE(name.length, 26);
    d.writeUInt32LE(0x02014b50); d.writeUInt16LE(8, 10); d.writeUInt32LE(data.length, 20); d.writeUInt16LE(name.length, 28); d.writeUInt32LE(at, 42);
    local.push(h, Buffer.from(name), data); dir.push(d, Buffer.from(name)); at += 30 + name.length + data.length;
  }
  const end = Buffer.alloc(22); end.writeUInt32LE(0x06054b50); end.writeUInt16LE(3, 10); end.writeUInt32LE(at, 16);
  assert.deepEqual(midisFromZip(Buffer.concat([...local, ...dir, end])).map(f => [f.name, f.data.toString()]), [['a-2.mid', 'a-2.mid'], ['a-10.mid', 'a-10.mid']]);
});
test('Mutopia: alamat luar ditolak', async () => {
  for (const p of ['https://example.com/a.mid', '../cgibin/x.mid', '//example.com/a.mid', 'a.exe']) await assert.rejects(download(p), /tidak sah/);
});
