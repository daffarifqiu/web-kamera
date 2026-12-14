export interface HelpStep {
  number: string;
  title: string;
  body: string;
  tip?: string;
}

export interface HelpFaq {
  q: string;
  a: string;
}

export interface HelpArticle {
  slug: string;
  category: 'host' | 'guest' | 'billing';
  categoryLabel: string;
  readTime: string;
  badge: string;
  title: string;
  subtitle: string;
  heroSummary: string;
  steps: HelpStep[];
  proTips: string[];
  faqs: HelpFaq[];
  relatedSlugs: string[];
}

export const HELP_ARTICLES: HelpArticle[] = [
  {
    slug: 'cara-kerja-kamera',
    category: 'guest',
    categoryLabel: 'Kamera & Simulasi Film',
    readTime: '2 mnt baca',
    badge: 'DASAR KUMA.',
    title: 'Cara kerja kamera disposable kuma.',
    subtitle:
      'Kenapa nggak ada tombol hapus dan gimana sensasi jepret 24 ekspose analog bekerja di HP tamu.',
    heroSummary:
      'kuma. ngubah browser HP tamu jadi kamera sekali pakai (disposable camera) klasik. Begitu scan QR, tamu langsung masuk ke viewfinder tanpa perlu download aplikasi atau bikin akun ribet.',
    steps: [
      {
        number: '01',
        title: 'Scan QR atau klik link acara',
        body: 'Tamu cukup arahkan kamera bawaan HP (iPhone maupun Android) ke kartu meja QR atau klik link dari grup WhatsApp. Layar kamera langsung kebuka di browser.',
        tip: 'Pastikan izin akses kamera di browser diizinkan saat pertama kali muncul pop-up.',
      },
      {
        number: '02',
        title: 'Jatah 24 ekspose per tamu',
        body: 'Tiap perangkat tamu punya 1 roll berisi 24 jepretan (kecuali tuan rumah mengaktifkan paket Unlimited Foto). Karena jatahnya terbatas, tamu bakal lebih niat motret momen yang beneran seru.',
      },
      {
        number: '03',
        title: 'Nggak ada preview & tombol hapus',
        body: 'Persis kayak kamera film beneran, hasil foto nggak langsung muncul setelah dijepret. Tujuannya biar tamu fokus nikmatin acara, bukan sibuk ngulang-ngulang pose.',
      },
      {
        number: '04',
        title: 'Otomatis masuk ke Galeri Kuma',
        body: 'Setiap jepretan langsung diproses dengan simulasi warna film pilihanmu (kayak Classic Chrome atau Classic Neg) dan tersimpan rapi di Galeri Kuma.',
      },
    ],
    proTips: [
      'Nyalakan ikon petir (Flash) di layar kamera pas acara malam atau indoor biar dapet vibe foto flash 90-an yang ikonik.',
      'Kalau koneksi internet di venue lagi agak lambat, jepretan tetap aman dan otomatis terunggah begitu sinyal stabil.',
    ],
    faqs: [
      {
        q: 'Apakah hasil foto ikut tersimpan di galeri HP tamu?',
        a: 'Nggak otomatis memenuhi memori HP tamu. Semua foto langsung masuk ke Galeri Kuma milik tuan rumah, dan tamu bisa melihat/unduh hasilnya kalau tuan rumah membuka akses galeri.',
      },
      {
        q: 'Bisa pakai kamera depan (selfie) nggak?',
        a: 'Bisa banget! Tinggal ketuk ikon putar kamera di layar buat foto bareng teman satu meja.',
      },
    ],
    relatedSlugs: ['panduan-tamu', 'siapkan-qr-hari-acara', 'unduh-semua-foto'],
  },
  {
    slug: 'unduh-semua-foto',
    category: 'host',
    categoryLabel: 'Galeri Kuma & Arsip',
    readTime: '2 mnt baca',
    badge: 'GALERI KUMA',
    title: 'Cara melihat & unduh semua foto HD',
    subtitle:
      'Semua momen candid dari sudut pandang tamu terkumpul dalam satu tempat dan siap diunduh sekaligus.',
    heroSummary:
      'Setelah acara selesai (atau saat waktu reveal tiba), kamu bisa membuka Galeri Kuma lewat Dashboard Tuan Rumah, memilih foto favorit, atau mengunduh semuanya dalam satu file ZIP kualitas penuh.',
    steps: [
      {
        number: '01',
        title: 'Masuk ke Dashboard Acaramu',
        body: 'Buka kuma.id dan masuk menggunakan email yang kamu daftarkan saat membuat acara, lalu pilih ruang acaramu.',
      },
      {
        number: '02',
        title: 'Buka tab Galeri Kuma',
        body: 'Di sini kamu bisa lihat seluruh foto yang dijepret tamu lengkap dengan nama pengirimnya. Kalau ada foto yang kurang pas, kamu bisa sembunyikan (hide) kapan saja.',
      },
      {
        number: '03',
        title: 'Unduh satuan atau borongan (ZIP)',
        body: 'Klik ikon unduh di pojok foto untuk simpan satu per satu, atau tekan tombol "Unduh Semua (ZIP)" buat narik seluruh arsip foto kualitas HD sekaligus.',
        tip: 'Untuk acara dengan ratusan foto, disarankan unduh file ZIP lewat laptop/PC dengan Wi-Fi biar super ngebut.',
      },
    ],
    proTips: [
      'Gunakan filter "Paling Disukai" di Galeri Kuma buat langsung nemuin foto-foto paling ikonik yang dapet banyak love dari tamu.',
      'Semua file foto tersimpan aman di Galeri Kuma selama 1 tahun penuh pasca-acara.',
    ],
    faqs: [
      {
        q: 'Apakah foto yang diunduh sudah termasuk bingkai & tone film?',
        a: 'Ya! Foto yang kamu unduh sudah menerapkan simulasi film dan gaya bingkai (atau full frame) sesuai pengaturan acaramu.',
      },
      {
        q: 'Bisa nggak foto langsung dibuka pas acara masih jalan?',
        a: 'Bisa, kalau kamu pilih mode "Langsung Muncul (Live Reveal)". Kalau kamu pakai mode Terjadwal/Terkunci, tamu baru bisa lihat setelah jam reveal tiba, sementara kamu sebagai Host tetap bisa memantau dari Dashboard.',
      },
    ],
    relatedSlugs: ['cara-kerja-kamera', 'pengelola-acara', 'ganti-email-whatsapp'],
  },
  {
    slug: 'panduan-tamu',
    category: 'guest',
    categoryLabel: 'Untuk Tamu Acara',
    readTime: '1 mnt baca',
    badge: 'PANDUAN TAMU',
    title: 'Panduan singkat buat tamu acara',
    subtitle:
      'Nggak perlu ribet install apa-apa—begini cara ikutan abadikan momen seru di acara teman atau keluargamu.',
    heroSummary:
      'Diundang ke acara yang pakai kuma.? Kamu dapet kesempatan buat motret momen candid di balik layar yang sering kelewat sama fotografer utama.',
    steps: [
      {
        number: '01',
        title: 'Cari kartu QR di meja atau layar venue',
        body: 'Buka kamera HP kamu (atau Google Lens / pemindai QR bawaan), arahkan ke QR Code acara, lalu ketuk tautan yang muncul.',
      },
      {
        number: '02',
        title: 'Tulis nama panggilanmu',
        body: 'Masukkan nama panggilan singkat biar tuan rumah tahu siapa di balik jepretan-jepretan seru tersebut. Nggak perlu bikin password atau verifikasi email.',
      },
      {
        number: '03',
        title: 'Potret momen paling jujur & seru',
        body: 'Abadikan tawa di meja makan, ekspresi haru pas momen inti, sampai keseruan dance floor. Ingat, kamu punya 24 jepretan spesial!',
      },
      {
        number: '04',
        title: 'Tunggu momen buka bareng di Galeri Kuma',
        body: 'Kalau tuan rumah mengatur waktu reveal, kamu bisa buka kembali link yang sama setelah acara selesai buat lihat hasil cuci cetak digital bareng tamu lainnya.',
      },
    ],
    proTips: [
      'Jaga jarak sekitar 1–2 meter dari objek saat menyalakan flash supaya cahaya jatuh merata dan estetik.',
      'Jangan tutup tab browser sebelum indikator upload selesai berkedip ya!',
    ],
    faqs: [
      {
        q: 'Apakah memakai kuma. bayar buat tamu?',
        a: 'Gratis 100% buat semua tamu! Seluruh biaya sudah ditanggung oleh tuan rumah acara.',
      },
      {
        q: 'Kenapa hasil fotoku belum langsung kelihatan?',
        a: 'Tuan rumah mengaktifkan mode "Cuci Cetak" supaya semua foto dibuka serentak pada jam yang sudah ditentukan. Cek lagi tautannya pas jam reveal tiba!',
      },
    ],
    relatedSlugs: ['cara-kerja-kamera', 'siapkan-qr-hari-acara'],
  },
  {
    slug: 'siapkan-qr-hari-acara',
    category: 'host',
    categoryLabel: 'Persiapan Hari-H',
    readTime: '3 mnt baca',
    badge: 'CHECKLIST HARI-H',
    title: 'Tips menyiapkan kartu QR biar ramai dipindai tamu',
    subtitle:
      'Cara paling efektif menempatkan QR Code di meja, buku tamu, dan layar LED biar nggak ada tamu yang kelewatan.',
    heroSummary:
      'Kunci biar Galeri Kuma penuh sama foto candid seru adalah penempatan QR Code yang gampang dilihat dan langsung dijangkau tangan tamu.',
    steps: [
      {
        number: '01',
        title: 'Unduh desain kartu meja A6 dari Dashboard',
        body: 'Masuk ke Dashboard acaramu, buka bagian Kartu Meja QR, lalu unduh file siap cetak resolusi tinggi dengan desain yang sudah kamu pilih.',
      },
      {
        number: '02',
        title: 'Cetak di kertas tebal (Art Carton 260–310 gsm)',
        body: 'Cetak ukuran A6 atau A5 menggunakan kertas bertekstur matte/doff supaya nggak mantulin cahaya lampu ruangan saat difoto kamera HP.',
        tip: 'Hindari laminasi glossy karena pantulan lampu bisa bikin kamera HP susah membaca QR Code.',
      },
      {
        number: '03',
        title: 'Sebar di titik-titik strategis',
        body: 'Taruh di meja penerima tamu (welcome table), di tengah setiap meja makan (standing acrylic tent card), dekat photobooth, dan area bar/minuman.',
      },
      {
        number: '04',
        title: 'Minta MC umumkan 15 detik di awal acara',
        body: 'Titip pesan ke MC buat ngajak tamu scan QR di meja masing-masing: "Yuk scan kartu kuma. di meja kalian, masing-masing dapet 24 jepretan film buat abadikan momen hari ini!"',
      },
    ],
    proTips: [
      'Sematkan juga link kuma.id/e/nama-acaramu di bio undangan digital atau grup WhatsApp keluarga/panitia.',
      'Lakukan tes scan sekali sebelum acara dimulai dari jarak duduk normal di meja tamu.',
    ],
    faqs: [
      {
        q: 'Apakah QR Code berubah kalau aku ganti pengaturan filter atau bingkai?',
        a: 'Nggak berubah sama sekali. QR Code terhubung permanen ke slug acaramu, jadi kamu bebas mengubah pengaturan kapan pun tanpa cetak ulang.',
      },
    ],
    relatedSlugs: ['panduan-tamu', 'pengelola-acara', 'cara-kerja-kamera'],
  },
  {
    slug: 'cara-membayar',
    category: 'billing',
    categoryLabel: 'Paket & Pembayaran',
    readTime: '2 mnt baca',
    badge: 'PEMBAYARAN INSTAN',
    title: 'Cara pembayaran & aktivasi paket acara',
    subtitle:
      'Sekali bayar tanpa langganan bulanan, mendukung QRIS seluruh e-wallet dan mobile banking Indonesia.',
    heroSummary:
      'Semua paket berbayar kuma. bersifat sekali bayar per acara—tanpa biaya tersembunyi atau perpanjangan otomatis.',
    steps: [
      {
        number: '01',
        title: 'Coba gratis dulu atau langsung pilih kapasitas tamu',
        body: 'Kamu bisa mulai dengan paket Uji Coba Gratis (hingga 5 tamu) buat ngetes langsung di HP-mu, atau langsung pilih kapasitas mulai dari 10 hingga Unlimited tamu.',
      },
      {
        number: '02',
        title: 'Scan kode QRIS yang muncul',
        body: 'Setelah klik lanjut bayar, kode QRIS otomatis muncul di layar. Kamu bisa bayar pakai GoPay, OVO, DANA, ShopeePay, LinkAja, maupun BCA, Mandiri, BRI, BNI, dan bank lainnya.',
      },
      {
        number: '03',
        title: 'Aktivasi otomatis dalam hitungan detik',
        body: 'Begitu pembayaran berhasil, sistem langsung menaikkan kapasitas tamu ruang acaramu secara otomatis tanpa perlu kirim bukti transfer manual.',
      },
    ],
    proTips: [
      'Kalau kamu mulai dari paket Gratis (5 tamu) lalu mau upgrade ke 50 atau 100 tamu di kemudian hari, cukup klik tombol "Upgrade Paket" di Dashboard acaramu—semua pengaturan tetap aman.',
    ],
    faqs: [
      {
        q: 'Bagaimana kalau di hari-H tamu yang scan ternyata lebih banyak dari paketku?',
        a: 'Kamu bisa langsung melakukan upgrade kapasitas kapan saja dari Dashboard bahkan saat acara sedang berlangsung, dan kuota langsung bertambah detik itu juga.',
      },
      {
        q: 'Apakah ada biaya tambahan untuk unduh file ZIP foto?',
        a: 'Nggak ada. Semua fitur unduh HD, kartu meja QR, dan penyimpanan 1 tahun sudah termasuk dalam satu kali pembayaran.',
      },
    ],
    relatedSlugs: ['pengelola-acara', 'siapkan-qr-hari-acara'],
  },
  {
    slug: 'pengelola-acara',
    category: 'host',
    categoryLabel: 'Manajemen Acara',
    readTime: '2 mnt baca',
    badge: 'CO-HOST & WO',
    title: 'Mengelola acara bersama pasangan atau Wedding Organizer',
    subtitle:
      'Cara koordinasi pengaturan acara, pantau jumlah foto masuk, dan kurasi Galeri Kuma bareng tim.',
    heroSummary:
      'Biar persiapan hari-H makin ringan, kamu bisa berbagi akses Dashboard dengan pasangan, saudara, atau tim Wedding Organizer (WO) untuk memantau jalannya kamera tamu.',
    steps: [
      {
        number: '01',
        title: 'Siapkan ruang acara lebih awal',
        body: 'Kamu sudah bisa membuat ruang acara berminggu-minggu sebelum hari-H. Masa aktif Galeri Kuma baru dihitung setelah tanggal acaramu berlangsung.',
      },
      {
        number: '02',
        title: 'Tes kamera & reset foto uji coba',
        body: 'Sebelum hari-H, coba jepret beberapa foto untuk memastikan pencahayaan dan simulasi film sudah sesuai selera. Kamu bisa menghapus foto uji coba di Dashboard sebelum acara mulai.',
      },
      {
        number: '03',
        title: 'Kurasi & moderasi foto secara real-time',
        body: 'Dari Dashboard Tuan Rumah, kamu atau WO bisa memantau berapa tamu yang sudah bergabung, berapa ekspose terpakai, serta menyembunyikan foto yang kurang pantas.',
      },
    ],
    proTips: [
      'Simpan tautan Dashboard di bookmark browser HP pasangan atau PIC WO agar mudah membuka Galeri Kuma saat momen resepsi berlangsung.',
    ],
    faqs: [
      {
        q: 'Apakah mengganti tanggal acara akan menghanguskan paket yang sudah dibayar?',
        a: 'Nggak sama sekali. Kalau jadwal acaramu bergeser, cukup ubah tanggal acara di pengaturan Dashboard dan masa aktif akan mengikuti tanggal terbaru.',
      },
    ],
    relatedSlugs: ['ganti-email-whatsapp', 'unduh-semua-foto', 'siapkan-qr-hari-acara'],
  },
  {
    slug: 'ganti-email-whatsapp',
    category: 'billing',
    categoryLabel: 'Akun & Kontak',
    readTime: '1 mnt baca',
    badge: 'AKUN & BANTUAN',
    title: 'Ganti email akun & hubungi tim support kuma.',
    subtitle:
      'Salah ketik alamat email saat checkout atau butuh bantuan mendesak di hari-H? Ini langkah cepatnya.',
    heroSummary:
      'Email digunakan sebagai identitas utama untuk mengakses Dashboard Tuan Rumah dan menerima notifikasi Galeri Kuma.',
    steps: [
      {
        number: '01',
        title: 'Periksa email yang terdaftar di Dashboard',
        body: 'Jika kamu masih masuk di browser yang sama saat membuat acara, kamu tetap bisa mengakses Dashboard langsung lewat menu "Dashboard" di pojok kanan atas.',
      },
      {
        number: '02',
        title: 'Minta pembaruan email jika salah ketik',
        body: 'Apabila kamu salah memasukkan huruf pada email saat checkout sehingga kesulitan login ulang di perangkat lain, siapkan nama acara atau link (kuma.id/e/...) milikmu.',
      },
      {
        number: '03',
        title: 'Hubungi tim kuma. untuk verifikasi cepat',
        body: 'Kirim pesan ke tim dukungan kami beserta bukti transaksi QRIS atau nama acaramu—kami bantu pindahkan kepemilikan ruang acara ke email barumu dalam beberapa menit.',
      },
    ],
    proTips: [
      'Gunakan email pribadi yang aktif dibuka di HP (seperti Gmail) agar akses masuk ke Dashboard selalu lancar di hari acara.',
    ],
    faqs: [
      {
        q: 'Apakah tamu perlu login pakai email?',
        a: 'Nggak perlu. Email hanya dibutuhkan oleh kamu sebagai Tuan Rumah/Penyelenggara acara.',
      },
    ],
    relatedSlugs: ['pengelola-acara', 'cara-membayar'],
  },
];