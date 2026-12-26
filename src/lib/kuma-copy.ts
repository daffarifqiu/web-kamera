export type KumaLocale = 'id' | 'en';

export const KUMA_COPY = {
  id: {
    login: {
      eyebrow: 'Selamat datang kembali',
      title: 'Masuk ke kuma.',
      subtitle: 'Siapkan rol tamu, bingkai, dan cerita yang sering luput dari kamera utama.',
      cta: 'Masuk',
      passkey: 'Masuk dengan passkey',
      noAccount: 'Belum punya akun?',
      register: 'Daftar',
      polaroids: [
        'Akad · 18.04',
        'Meja keluarga',
        'Lantai dansa · 21.10',
        'Meja 7',
      ],
      polaroidCaption: 'Setiap kursi melihat malam yang berbeda.',
    },
    dashboard: {
      eyebrow: 'Ruang kerja penyelenggara',
      title: 'Acaramu',
      subtitle: 'Satu tempat untuk menata bingkai, QR, dan semua momen yang pulang dari meja tamu.',
      createCta: '+ Buat acara',
      emptyTitle: 'Buat acara baru',
      emptyDesc: 'Siapkan kamera tamu, bingkai, dan poster QR dalam hitungan menit.',
    },
    eventDetail: {
      supportBanner: 'Ada kendala di acara? Hari ini hari-H: kirim pesan ke tim, kami balas paling dulu.',
      supportCta: 'Hubungi kuma.',
      scheduleNote: 'Kamera aktif 2 hari: mulai pukul 00:00 hari H sampai 23:59 keesokan harinya; galeri tetap tersimpan setelahnya.',
      upgradeTitle: 'Tamunya bertambah?',
      upgradeDesc: 'Ganti ke rol yang lebih panjang. Cukup bayar selisihnya.',
      posterTitle: 'Poster untuk meja dan pintu masuk.',
      posterSubtitle: 'Pilih desain, lalu kirim ke WO atau percetakan.',
      shareLine: 'Sekali scan, kamera terbuka.',
      noAppNoLogin: 'Tanpa aplikasi, tanpa login.',
      galleryTitle: 'Galeri.',
      downloadZip: 'Unduh ZIP',
    },
    setup: {
      title: 'Siapkan kamera tamu.',
      subtitle: 'Atur rasa foto dan pilih paket. Belum ada yang tersimpan sampai langkah terakhir.',
      shotsFit: 'Pas — Tamu tetap memilih momennya.',
      galleryUploadNote: 'Tamu juga bisa memilih foto dari galeri HP. Tetap memakai satu jatah jepretan dan diberi preset pilihan mereka.',
      captionHint: 'Maksimal 40 karakter. Nama panjang otomatis turun baris sebelum "&", atau tekan Enter untuk baris baru.',
      activatedTitle: 'sudah aktif.',
      activatedDesc: 'Acaramu sudah aktif. Bagikan QR ke tamu dari halaman kelola acara.',
    },
    referral: {
      subtitle: 'Berikan tiketmu ke teman yang sedang menyiapkan acara. Setiap teman yang membayar memberimu satu stempel, plus komisi.',
      discountLine: 'Temanmu dapat diskon 10% untuk paketnya.',
      commissionLine: 'Kamu dapat 10% dari harga paket yang ia bayar di pesanan pertamanya.',
      stampEmpty: 'Satu stempel tercetak di sini begitu teman membayar paket pertamanya.',
      payoutHint: 'Kamu bisa mengajukan pencairan seluruh saldo setelah mencapai Rp 50.000.',
    },
    kabar: {
      empty: 'Belum ada kabar. Kabar soal pesanan, galeri, dan pengumuman kuma. akan muncul di sini.',
    },
    settings: {
      profileSubtitle: 'Nama, email, dan nomor WhatsApp kamu.',
      lockedContact: 'Demi keamanan akun, email dan nomor WhatsApp kamu diganti oleh tim kuma.',
      securitySubtitle: 'Kelola kata sandi, 2FA TOTP, dan passkey untuk masuk tanpa kata sandi.',
    },
  },
  en: {
    login: {
      eyebrow: 'Welcome back',
      title: 'Sign in to kuma.',
      subtitle: 'Prepare guest rolls, frames, and the stories that usually slip past the main lens.',
      cta: 'Sign in',
      passkey: 'Sign in with passkey',
      noAccount: 'New here?',
      register: 'Create account',
      polaroids: [
        'Ceremony · 18.04',
        'Family table',
        'Dance floor · 21.10',
        'Table 7',
      ],
      polaroidCaption: 'Every seat sees a different night.',
    },
    dashboard: {
      eyebrow: 'Host workspace',
      title: 'Your events',
      subtitle: 'One place to set frames, QR codes, and every moment coming back from guest tables.',
      createCta: '+ New event',
      emptyTitle: 'Create an event',
      emptyDesc: 'Set up the guest camera, frames, and QR posters in minutes.',
    },
    eventDetail: {
      supportBanner: 'Issue during the event? Today is event day: message the team and we reply first.',
      supportCta: 'Contact kuma.',
      scheduleNote: 'Camera stays open for 2 days: from 00:00 on event day until 23:59 the next day; the gallery remains accessible after.',
      upgradeTitle: 'More guests coming?',
      upgradeDesc: 'Switch to a longer roll. Only pay the difference.',
      posterTitle: 'Posters for tables and entrances.',
      posterSubtitle: 'Pick a layout, then send it to your planner or print shop.',
      shareLine: 'One scan, camera opens.',
      noAppNoLogin: 'No app, no login.',
      galleryTitle: 'Gallery.',
      downloadZip: 'Download ZIP',
    },
    setup: {
      title: 'Set up the guest camera.',
      subtitle: 'Tune the photo look and pick a roll. Nothing is saved until the final step.',
      shotsFit: 'Just right — Guests still choose their moments.',
      galleryUploadNote: 'Guests can also upload from their phone gallery. It still uses one shot and applies their chosen preset.',
      captionHint: 'Up to 40 characters. Long names wrap before "&", or press Enter for a new line.',
      activatedTitle: 'is live.',
      activatedDesc: 'Your event is active. Share the QR from the event management page.',
    },
    referral: {
      subtitle: 'Pass your ticket to a friend planning an event. Every paying friend stamps your card and earns commission.',
      discountLine: 'Your friend gets 10% off their roll.',
      commissionLine: 'You earn 10% of what they pay on their first order.',
      stampEmpty: 'One stamp prints here as soon as a friend pays for their first roll.',
      payoutHint: 'Request a full payout once your balance reaches Rp 50.000.',
    },
    kabar: {
      empty: 'No updates yet. Order, gallery, and kuma. announcements will appear here.',
    },
    settings: {
      profileSubtitle: 'Your name, email, and WhatsApp number.',
      lockedContact: 'For account security, email and WhatsApp changes are handled by the kuma. team.',
      securitySubtitle: 'Manage your password, TOTP 2FA, and passkeys for passwordless sign-in.',
    },
  },
} as const;

export function getKumaCopy(locale?: string | null) {
  return locale === 'en' ? KUMA_COPY.en : KUMA_COPY.id;
}