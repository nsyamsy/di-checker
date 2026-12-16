# CekDi

Aplikasi web berbasis Next.js (siap deploy ke Vercel) untuk memeriksa ketepatan penulisan **kata depan `di`** (dipisah) dan **awalan pasif `di-`** (digabung) dalam bahasa Indonesia sesuai kaidah **EYD V**.

## Fitur Utama

- **Pemeriksaan Instan**: Mendeteksi kesalahan penulisan `di` pada kata tempat, posisi, arah, waktu, nama diri, maupun kata kerja pasif.
- **Pratinjau Sorotan Interaktif**: Menandai temuan langsung di dalam teks dengan warna berbeda untuk status *Salah*, *Kontekstual*, dan *Tepat*.
- **Perbaikan Otomatis & Selektif**: Mendukung penerapan seluruh perbaikan sekaligus atau memilih pisah/gabung untuk kata kontekstual (seperti `di balik` vs `dibalik`).
- **Uji Kaidah EYD V**: Menampilkan alasan dan uji cepat (`ke`/`dari` untuk kata depan, `me-` untuk kata kerja pasif) pada setiap temuan.
- **Berjalan Lokal di Peramban**: Analisis berjalan di sisi klien tanpa mengirim teks ke layanan eksternal.

## Menjalankan Secara Lokal

```bash
npm install
npm run dev
```

Buka `http://localhost:3000` di peramban.

## Pengujian & Build

```bash
npm test
npm run lint
npm run build
```

## Deploy ke Vercel

Proyek ini menggunakan Next.js App Router tanpa konfigurasi tambahan:

1. Impor repositori ini di dashboard [Vercel](https://vercel.com), atau jalankan `npx vercel`.
2. Vercel otomatis mendeteksi Next.js (`npm run build`).
