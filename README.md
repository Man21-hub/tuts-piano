# Tuts

Belajar piano gaya Piano Tiles, dengan piano sebenar melalui Bluetooth MIDI atau USB.

## Mula

Perlukan Windows, [Node.js](https://nodejs.org) dan Chrome atau Edge. Tiada pakej lain untuk dipasang.

1. Dwiklik `Mula.bat` (atau `npm start`). App dibuka di http://localhost:8765.
2. Klik **Sambung piano**, pilih **Bluetooth** atau **Kabel USB**.
3. Tekan key pada piano. Ia patut menyala pada keyboard di bawah skrin.
4. Pilih lagu, tahap dan cara main, kemudian **Mula main**.

Bluetooth piano mesti jenis **Bluetooth MIDI**. Jika piano hanya ada Bluetooth Audio, guna kabel USB.

Tanpa piano: klik keyboard di skrin, atau tekan `A W S E D F T G Y H U J K` (bermula C4).
`Space` jeda, `Esc` kembali.

## Tahap

| Tahap | Apa yang dimainkan |
|---|---|
| Mudah | Melodi sahaja, satu not pada satu masa |
| Sederhana | Melodi dengan bass ringkas |
| Susah | Semua not asal |

Label kesukaran dalam senarai ialah anggaran untuk versi asal, dikira daripada kelajuan, chord,
key hitam, lompatan dan panjang lagu (`app/arrange.js`).

## Lagu

- 11 lagu terbina, semuanya melodi domain awam.
- **Pilihan ramai**: lagu piano terkenal yang dipilih tangan (`app/popular.js`), bukan statistik pengguna.
- **Cari online**: muzik klasik dari [Mutopia Project](https://www.mutopiaproject.org/). Lesen setiap lagu dipaparkan dalam app.
- **Tambah fail MIDI**: fail `.mid` sendiri. Lagu disimpan dalam browser sahaja.

## Ujian

`npm test`
