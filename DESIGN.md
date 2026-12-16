# DESIGN.md — CekDi

## Identitas & Suasana
- **Produk**: CekDi — alat editorial berbahasa Indonesia untuk memeriksa ketepatan penulisan kata depan `di` dan awalan pasif `di-` sesuai EYD V.
- **Karakter**: Kertas editorial yang tenang, fokus pada keterbacaan teks, dan memberi umpan balik koreksi yang jelas tanpa distraksi dekoratif.
- **Dials**: `ENERGY 1` (tenang dan fungsional), `RHYTHM 2` (komposisi dua kolom konsisten dengan variasi panel panduan dan ringkasan), `MOTION 1` (transisi halus saat hover dan scroll ke kartu temuan).

## Keputusan Desain & Alasan (R-31)
- **Palet Warna**: Latar kertas hangat (`#faf8f5` / mode gelap `#121110`) dengan tinta netral (`#1c1917` / `#f5f5f4`) serta tiga warna status fungsional (merah = salah, kuning/amber = kontekstual, hijau/emerald = tepat) — dipilih agar fokus pembaca tertuju pada teks dan status koreksi dengan kontras WCAG AA di kedua mode.
- **Tipografi**: `Plus Jakarta Sans` untuk antarmuka dan penjelasan kaidah agar nyaman dibaca pada paragraf bahasa Indonesia, dipadukan dengan `JetBrains Mono` untuk token kata `di` / `di-` agar perbedaan spasi (dipisah vs digabung) langsung terlihat jelas.
- **Tata Letak**: Dua kolom di layar lebar (editor + pratinjau sorotan di kiri, ringkasan + daftar temuan di kanan) dan menumpuk vertikal di mobile — dipilih agar pengguna dapat mengetik sekaligus memantau hasil koreksi tanpa berpindah halaman.
- **Spasi & Radius**: Sudut membulat moderat (`rounded-md` / `rounded-lg`) dan jarak antar-panel yang lega — menjaga hierarki antara area input utama dan kartu temuan tanpa membuat semua elemen berbentuk kapsul.
- **Tanpa Kartu Fitur Dekoratif**: Tidak menggunakan grid kartu pemasaran, statistik tiruan, atau ikon dekoratif — seluruh ruang dipakai untuk alat pemeriksaan yang langsung bekerja.
