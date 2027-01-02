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

Not tangan kiri yang tidak dimainkan awak dibunyikan oleh komputer sebagai bass (boleh dimatikan di **Tetapan lain**).

## Teori muzik

24 pelajaran pendek dalam tiga unit, disusun sebagai laluan: keyboard, nama not, rentak, baca staf, skala, interval, chord,
inversion, progression, cadence, mode dan secondary dominant.

Setiap pelajaran bermula dengan kad ringkas, diikuti latihan: pilih jawapan, padankan, susun, dengar, dan tekan piano.
Ada lima nyawa bagi setiap pelajaran; soalan yang salah keluar semula di hujung. Siapkan pelajaran untuk XP dan streak harian.
Pelajaran pertama setiap unit sentiasa terbuka. `Enter` semak/teruskan, `1`–`3` pilih jawapan.
Kandungan ada di `app/theory.js`, pemain pelajaran di `app/learn.js`.

## Lagu

- **Kegemaran**: tekan ♡ untuk simpan, ♥ untuk buang.
- 11 lagu terbina, semuanya melodi domain awam.
- **Pilihan ramai**: lagu piano terkenal yang dipilih tangan (`app/popular.js`), bukan statistik pengguna.
- **Cari online**: muzik klasik dari [Mutopia Project](https://www.mutopiaproject.org/). Lesen setiap lagu dipaparkan dalam app.
- **Tambah fail MIDI**: fail `.mid` sendiri. Lagu disimpan dalam browser sahaja.

## Rupa

Tiga tema, ditukar dengan bulatan warna di bahagian atas: **Ungu** (asal), **Merah** dan **Vinil**.
Semua warna ialah token di awal `app/style.css`; canvas piano membaca token yang sama. Font Outfit ada dalam `app/fonts` (lesen OFL).
`/` fokus carian. `←` `→` pada gelombang undur atau maju 5 saat.

## Ujian

`npm test`
