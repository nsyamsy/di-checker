export interface SamplePreset {
  id: string;
  label: string;
  description: string;
  text: string;
}

export const SAMPLE_PRESETS: SamplePreset[] = [
  {
    id: "email-kantor",
    label: "Email Kantor",
    description: "Campuran kata depan tempat dan kata kerja pasif yang sering tertukar.",
    text: "Halo tim, dokumen rapat sudah di simpan diruang arsip dan salinannya diletakkan di atas meja. Mohon di periksa sebelum dikirim ke klien di Jakarta. Jika ada revisi, catatan bisa di tulis dibagian akhir.",
  },
  {
    id: "artikel-edukasi",
    label: "Paragraf Artikel",
    description: "Penggunaan di mana, di antara, dan verba pasif berimbuhan.",
    text: "Dimana pun kita berada, kebiasaan membaca perlu di bangun sejak dini. Di antara banyak pilihan buku, materi yang di sajikan dengan bahasa sederhana lebih mudah dipahami. Hasil diskusi tersebut kemudian dirangkum di halaman utama.",
  },
  {
    id: "kontekstual",
    label: "Uji Kontekstual",
    description: "Kata seperti balik, kunci, dan daftar yang maknanya bergantung kalimat.",
    text: "Kunci cadangan ada di balik pot bunga, sedangkan pintu gudang sudah dikunci sejak sore. Nama peserta tercantum di daftar hadir dan berkasnya sudah di verifikasi.",
  },
  {
    id: "teks-baku",
    label: "Sudah Baku",
    description: "Contoh kalimat yang seluruh penulisan di-nya sudah sesuai EYD V.",
    text: "Laporan keuangan disimpan di brankas kantor dan diperiksa di akhir bulan. Semua data yang diperlukan telah dikumpulkan di ruang rapat lantai tiga.",
  },
];
