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

## Pelan harian

Kad **Pelan 15 minit** di skrin utama menggabungkan tiga langkah. Tekan **Mula** dan app membawa awak dari satu langkah ke langkah seterusnya.

| Langkah | Masa |
|---|---|
| Baca not | 3 minit (tiga pusingan) |
| Bar lemah | 5 minit |
| Main lagu | 7 minit, atau 12 minit jika tiada bar lemah |

- Masa dikira semasa awak benar-benar bermain; ia berhenti selepas 10 saat tanpa tekanan. Latihan di luar pelan juga dikira.
- Bar lemah disimpan selepas setiap lagu, maksimum lima bagi setiap lagu, tahap dan tangan. Ia dibuang bila awak memainkannya bersih,
  sama ada dalam lagu atau pada kelajuan sasaran dalam gelung.
- Siapkan semua langkah untuk 20 XP. Pelan baru bermula setiap hari (`app/plan.js`).

## Kemajuan

Butang **Kemajuan** pada kad pelan membuka dua carta: minit setiap hari minggu ini, dengan garis sasaran 15 minit, dan jumlah lapan minggu.
Minggu bermula Isnin. Perbandingan dengan minggu lepas dikira setakat hari yang sama, supaya minggu yang belum tamat tidak nampak merosot.
Masa dikira semasa baca not, mengulang bahagian dan main lagu; pelajaran teori dan **Dengar dulu** tidak dikira (`app/minutes.js`).
Rekod disimpan dalam browser ini sahaja; lihat **Sandaran data**.

## Sandaran data

**Kemajuan** > **Sandaran data** mengeksport satu fail JSON dengan semua kemajuan, tetapan dan lagu yang awak tambah. Simpan fail itu di luar browser.
Untuk memulihkannya, pilih **Import** atau seret fail ke dalam app, semak isinya, kemudian tekan **Gabungkan** (`app/backup.js`).

- Import menggabung dan tidak memadam: bintang, XP dan minit setiap hari mengambil nilai yang lebih tinggi. Nilai tidak dicampur,
  jadi fail yang sama boleh diimport berulang kali. Latihan pada hari yang sama di dua komputer tidak dijumlahkan.
- Lagu yang sudah dibuang akan kembali jika ia ada dalam fail.
- Tetapan dan tema hanya dipulihkan jika browser itu belum ada kemajuan.
- Fail tidak dikemas kini sendiri; eksport semula dari semasa ke semasa.

## Ulang bahagian

Semasa bermain, tekan **Ulang bahagian** untuk mengulang dua bar di kedudukan semasa, kemudian pilih bar mula dan akhir.
Kelajuan bermula pada 60% daripada kelajuan yang dipilih, dan berubah selepas setiap pusingan (`app/loop.js`):

| Pusingan | Kelajuan |
|---|---|
| 95% tepat atau lebih | Naik 5%, sampai ke sasaran |
| 80% hingga 94% | Kekal |
| Bawah 80% | Turun 5%, paling rendah 30% |

Dalam **Tunggu saya**, kelajuan juga kekal jika awak terlalu lama mencari key. Dalam **Dengar dulu**, kelajuan tidak berubah.
Gelung tidak mengubah bintang atau skor sejarah. Lagu yang ditambah sebelum ciri ini tiada maklumat bar, jadi ia dibahagi
setiap 4 saat; tambah semula lagu itu untuk mendapat bar sebenar.

## Laporan selepas lagu

Skrin tamat menunjukkan sehingga tiga bar paling lemah dengan butang **Latih**, yang terus mengulang bar itu (`app/report.js`).
Bar disusun ikut jumlah salah dan terlepas. Dalam **Tunggu saya**, bar juga dikira lemah jika awak mengambil 1.5 saat atau lebih
untuk mencari key. Laporan turut menyebut key yang kerap tertukar dan, dalam **Ikut rentak**, sama ada awak cenderung awal atau lewat.
Kelewatan Bluetooth termasuk dalam bacaan awal/lewat itu.

## Teori muzik

24 pelajaran pendek dalam tiga unit, disusun sebagai laluan: keyboard, nama not, rentak, baca staf, skala, interval, chord,
inversion, progression, cadence, mode dan secondary dominant.

Setiap pelajaran bermula dengan kad ringkas, diikuti latihan: pilih jawapan, padankan, susun, dengar, dan tekan piano.
Ada lima nyawa bagi setiap pelajaran; soalan yang salah keluar semula di hujung. Siapkan pelajaran untuk XP dan streak harian.
Pelajaran pertama setiap unit sentiasa terbuka. `Enter` semak/teruskan, `1`–`3` pilih jawapan.
Kandungan ada di `app/theory.js`, pemain pelajaran di `app/learn.js`.

### Baca not

Kad **Baca not** di sebelah laluan pelajaran memulakan latihan seminit: satu not keluar pada staf, tekan key yang betul secepat mungkin.
Pilih kunci treble, bass atau dua-dua, dengan atau tanpa garis tambahan. Hanya not putih buat masa ini.

App mengingati ketepatan dan kelajuan awak bagi setiap not (`app/sight.js`). Not yang silap keluar semula selepas dua not lain,
dan not yang kerap silap atau lambat (lebih 1.5 saat) dipilih lebih kerap. Not yang sudah lancar masih keluar sekali-sekala.
Skor ialah bilangan not yang betul pada tekanan pertama; oktaf mesti betul kecuali **Terima oktaf mana-mana** dihidupkan.

## Lagu

- **Kegemaran**: tekan ♡ untuk simpan, ♥ untuk buang.
- **Sejarah**: lagu yang pernah dimainkan, yang terbaru dahulu, dengan masa, bilangan main dan skor terakhir (`app/history.js`).
- **Kisah lagu**: latar belakang lagu yang dipilih, pada kad lagu (`app/stories.js`). Lagu online lain menunjukkan kisah komposer jika ada.
- 11 lagu terbina, semuanya melodi domain awam.
- **Pilihan ramai**: lagu piano terkenal yang dipilih tangan (`app/popular.js`), bukan statistik pengguna.
- **Cari online**: muzik klasik dari [Mutopia Project](https://www.mutopiaproject.org/). Lesen setiap lagu dipaparkan dalam app.
- **Tambah fail MIDI**: fail `.mid` sendiri. Lagu disimpan dalam browser sahaja.
  Jika kedua-dua tangan ada dalam satu track, **Bahagi dua tangan** meneka tangan setiap not daripada gerakan, regangan dan lintasan tangan
  (`app/hands.js`). Bagi lagu banyak alat tanpa piano, app mencadangkan melodi di kanan dan iringan rendah di kiri.
  Ini anggaran; fail dengan track berasingan untuk setiap tangan lebih tepat. Lagu lama perlu ditambah semula.

## Rupa

Tiga tema, ditukar dengan bulatan warna di bahagian atas: **Ungu** (asal), **Merah** dan **Vinil**.
Semua warna ialah token di awal `app/style.css`; canvas piano membaca token yang sama. Font Outfit ada dalam `app/fonts` (lesen OFL).
`/` fokus carian. `←` `→` pada gelombang undur atau maju 5 saat.

## Ujian

`npm test`
