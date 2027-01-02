// Kisah ringkas di sebalik lagu. Kunci: id lagu terbina, atau alamat Mutopia.
const ELISE = ['1810', 'Beethoven menulisnya pada 1810, tetapi ia hanya diterbitkan pada 1867, 40 tahun selepas kematiannya. Siapa Elise yang sebenar masih menjadi teka-teki.'];
const SONG = {
  mary: ['1830', 'Liriknya puisi Sarah Josepha Hale yang terbit di Boston pada 1830. Pada 1877, Thomas Edison membacakan puisi ini untuk menguji fonograf ciptaannya.'],
  twinkle: ['Abad ke-18', 'Melodinya daripada lagu Perancis “Ah! vous dirai-je, maman”. Liriknya puisi “The Star” oleh Jane Taylor, terbit pada 1806. Mozart juga menulis 12 variasi untuk melodi ini.'],
  ode: ['1824', 'Melodi daripada bahagian akhir Simfoni No. 9, dengan puisi Friedrich Schiller. Beethoven sudah hampir pekak sepenuhnya semasa persembahan pertamanya di Vienna. Kini ia lagu rasmi Kesatuan Eropah.'],
  birthday: ['1893', 'Asalnya “Good Morning to All”, lagu tadika yang biasanya dikaitkan dengan dua beradik Patty dan Mildred Hill di Kentucky. Tuntutan hak cipta ke atas lirik hari jadi hanya ditolak oleh mahkamah Amerika pada 2015.'],
  jingle: ['1857', 'James Lord Pierpont menerbitkannya dengan tajuk “The One Horse Open Sleigh”. Liriknya langsung tidak menyebut Krismas. Pada 1965, angkasawan Gemini 6 memainkannya dari angkasa.'],
  saints: ['Sekitar awal abad ke-20', 'Lagu rohani Afrika-Amerika yang penulis asalnya tidak diketahui. Ia sebati dengan perarakan jazz New Orleans, dan rakaman Louis Armstrong pada 1938 menjadikannya terkenal.'],
  silent: ['1818', 'Pertama kali dinyanyikan pada malam Krismas 1818 di Oberndorf, Austria, dengan iringan gitar. Liriknya oleh Joseph Mohr, seorang paderi, dan melodinya oleh Franz Xaver Gruber, seorang guru.'],
  grace: ['1772', 'Liriknya oleh John Newton, bekas pedagang hamba yang menjadi paderi dan kemudian menentang perdagangan itu. Melodi yang dikenali hari ini, “New Britain”, dipadankan dengannya pada 1835.'],
  canon: ['Sekitar 1680–1706', 'Ditulis untuk tiga biola dan bass. Lapan not bass yang sama berulang dari awal hingga akhir. Karya ini lama dilupakan, sehingga rakaman Jean-François Paillard menjadikannya popular sekitar 1970.'],
  minuet: ['Sebelum 1725', 'Tersimpan dalam buku nota muzik Anna Magdalena, isteri Bach. Ia lama disangka karya Bach, sehingga penyelidik pada 1970-an mengenal pasti penulisnya sebagai Christian Petzold.'],
  elise: ELISE,
  'BeethovenLv/WoO59/fur_Elise_WoO59/fur_Elise_WoO59.mid': ELISE,
  'BeethovenLv/O27/moonlight/moonlight-mids.zip': ['1801', 'Beethoven mendedikasikannya kepada muridnya, Countess Giulietta Guicciardi. Nama “Moonlight” bukan daripadanya. Ia berpunca daripada pengkritik Ludwig Rellstab, yang membandingkan bahagian pertamanya dengan tasik di bawah cahaya bulan.'],
  'MozartWA/KV331/KV331_3_RondoAllaTurca/KV331_3_RondoAllaTurca.mid': ['Terbit 1784', 'Bahagian akhir Sonata Piano No. 11. Mozart meniru bunyi pancaragam tentera Turki Uthmaniyah, gaya yang sangat digemari di Vienna ketika itu.'],
  'DebussyC/L75/debussy_Ste_Bergamesq_Clair/debussy_Ste_Bergamesq_Clair.mid': ['1905', 'Bahagian ketiga Suite bergamasque. Debussy memulakannya sekitar 1890 dan menyemaknya semula sebelum terbit pada 1905. Tajuknya, “cahaya bulan”, daripada puisi Paul Verlaine.'],
  'JoplinS/entertainer/entertainer.mid': ['1902', 'Ragtime oleh Scott Joplin. Ia kembali meletup lebih 70 tahun kemudian apabila digunakan dalam filem The Sting (1973), yang memenangi Oscar untuk muziknya.'],
  'ChopinFF/O9/chopin_nocturne_op9_n2/chopin_nocturne_op9_n2.mid': ['1832', 'Ditulis semasa Chopin berumur awal 20-an dan didedikasikan kepada pemain piano Marie Pleyel. Bentuk nocturne, muzik bersuasana malam, dipelopori oleh John Field dari Ireland.'],
  'BachJS/BWV846/wtk1-prelude1/wtk1-prelude1.mid': ['1722', 'Karya pembuka The Well-Tempered Clavier, koleksi prelude dan fugue dalam semua 24 kunci. Charles Gounod kemudian menulis melodi “Ave Maria” di atas prelude ini.'],
  'JoplinS/maple/maple.mid': ['1899', 'Karya yang menjadikan Scott Joplin terkenal sebagai raja ragtime. Namanya sama dengan Maple Leaf Club di Sedalia, Missouri, tempat Joplin pernah bermain.'],
  'GriegE/O46/Dans_l_antre_du_roi_de_la_montagne/Dans_l_antre_du_roi_de_la_montagne.mid': ['1875', 'Ditulis untuk drama Peer Gynt karya Henrik Ibsen. Ia mengiringi adegan Peer dalam istana raja troll, dan muziknya makin laju serta makin kuat hingga ke akhir.'],
  'StraussJJ/O314/blue_danube/blue_danube.mid': ['1867', 'Persembahan pertamanya di Vienna ialah versi koir. Versi orkestra kemudian menjadi waltz paling terkenal di dunia, dan digunakan dalam filem 2001: A Space Odyssey (1968).'],
  'MozartWA/KV545/K545-1/K545-1.mid': ['1788', 'Mozart sendiri menyenaraikannya sebagai sonata “untuk pemula”. Ia tidak diterbitkan semasa hayatnya, tetapi kini antara sonata yang paling kerap dipelajari.'],
  'ChopinFF/O64/chopin_valse_op64_no1/chopin_valse_op64_no1.mid': ['1847', 'Didedikasikan kepada Countess Delfina Potocka. “Minute” di sini bermaksud kecil, bukan seminit. Ia biasanya mengambil masa satu setengah hingga dua setengah minit. Ada cerita bahawa ilhamnya seekor anjing yang mengejar ekor sendiri.'],
  'DebussyC/L66/debussy_Arabesque_1/debussy_Arabesque_1.mid': ['1890–1891', 'Antara karya piano awal Debussy, ditulis semasa umurnya 20-an. “Arabesque” merujuk kepada corak hiasan yang melengkung, seperti garis melodinya.'],
  'BurgmullerJFF/O100/25EF-02/25EF-02.mid': ['Sekitar 1851', 'Latihan kedua dalam 25 Études faciles, Op. 100. Burgmüller menulis koleksi itu untuk pelajar muda, dan ia masih digunakan di kelas piano di seluruh dunia.'],
  'ChopinFF/O28/Chop-28-4/Chop-28-4.mid': ['1839', 'Salah satu daripada 24 Prelude Op. 28 oleh Chopin. Ia dimainkan dengan organ di majlis pengebumian Chopin di Paris pada 1849.'],
  'BrahmsJ/O39/waltz-op39-15/waltz-op39-15.mid': ['1865', 'Yang paling terkenal daripada 16 waltz Op. 39. Brahms asalnya menulis set ini untuk dua orang pada satu piano, dan mendedikasikannya kepada pengkritik Eduard Hanslick.'],
  'ClementiM/O36/sonatina-1/sonatina-1-mids.zip': ['1797', 'Yang pertama daripada enam sonatina Op. 36, ditulis khas untuk pelajar. Clementi juga guru, penerbit dan pembuat piano di London.'],
};
// Untuk lagu lain daripada komposer yang dikenali. Dipadankan dengan nama penuh seperti dalam Mutopia.
const COMPOSER = {
  'Beethoven': ['1770–1827', 'Lahir di Bonn dan menetap di Vienna. Pendengarannya merosot sejak umur 20-an, tetapi banyak karya besarnya, termasuk Simfoni No. 9, ditulis selepas itu.'],
  'J. S. Bach': ['1685–1750', 'Komposer dan pemain organ Jerman dari zaman Baroque. Beliau menulis lebih 1,000 karya, dan beberapa orang anaknya turut menjadi komposer.'],
  'W. A. Mozart': ['1756–1791', 'Lahir di Salzburg dan mula menulis muzik sekitar umur lima tahun. Beliau meninggal dunia pada umur 35 tahun dengan lebih 800 karya.'],
  'Chopin': ['1810–1849', 'Lahir di Poland dan menetap di Paris. Semua karyanya yang diketahui melibatkan piano, daripada nocturne dan waltz kepada mazurka dan polonaise.'],
  'R. Schumann': ['1810–1856', 'Komposer Romantik Jerman. Masalah pada tangan kanan menamatkan cita-citanya sebagai pemain piano, lalu beliau menumpukan kerja kepada gubahan. Isterinya, Clara, pemain piano terkenal.'],
  'Satie': ['1866–1925', 'Komposer Perancis yang pernah bermain piano di kabaret Montmartre, Paris. Karyanya ringkas dan tenang, seperti Gymnopédies (1888).'],
  'Joplin': ['Sekitar 1868–1917', 'Digelar raja ragtime. Selain rag untuk piano, beliau menulis opera Treemonisha dan menerima Hadiah Pulitzer khas pada 1976, lama selepas kematiannya.'],
  'Debussy': ['1862–1918', 'Komposer Perancis yang mengubah cara harmoni digunakan. Muziknya sering dipanggil impresionis, walaupun beliau sendiri tidak suka label itu.'],
  'Grieg': ['1843–1907', 'Komposer Norway yang banyak menggunakan warna muzik rakyat negaranya, termasuk dalam koleksi piano Lyric Pieces.'],
  'Brahms': ['1833–1897', 'Lahir di Hamburg dan berkarya di Vienna. Semasa muda beliau mencari nafkah dengan bermain piano, dan menjadi sahabat rapat Robert dan Clara Schumann.'],
  'Clementi': ['1752–1832', 'Lahir di Rom dan membesar di England. Pemain piano, guru, penerbit dan pembuat piano yang pernah bertanding main piano dengan Mozart.'],
};

// Pulangkan { about, year, text }, atau null jika tiada kisah.
export function storyOf(song) {
  const own = SONG[song.id] || SONG[song.source];
  if (own) return { about: 'Kisah lagu ini', year: own[0], text: own[1] };
  const name = song.source && Object.keys(COMPOSER).find(n => song.by.split(',')[0].endsWith(n));
  return name ? { about: 'Tentang komposer', year: COMPOSER[name][0], text: COMPOSER[name][1] } : null;
}
