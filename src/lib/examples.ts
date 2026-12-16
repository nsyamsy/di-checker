export interface SamplePreset {
  id: string;
  label: string;
  description: string;
  text: string;
}

export const SAMPLE_PRESETS: SamplePreset[] = [
  {
    id: "campuran-lengkap",
    label: "Teks Campuran",
    description: "Menguji kata depan di/ke, peluluhan K-T-S-P, dan kata tidak baku sekaligus.",
    text: "Analisa resiko ini sudah di simpan diruang arsip dan akan dikirim keJakarta. Hal ini sangat mempengaruhi aktifitas tim saat mensukseskan acara.",
  },
  {
    id: "email-kantor",
    label: "Email Kantor",
    description: "Campuran kata depan tempat dan kata kerja pasif yang sering tertukar.",
    text: "Halo tim, dokumen rapat sudah di simpan diruang arsip dan salinannya diletakkan di atas meja. Mohon di periksa sebelum dikirim ke klien di Jakarta. Terimakasih atas kerjasamanya.",
  },
  {
    id: "imbuhan-ktsp",
    label: "Imbuhan K-T-S-P",
    description: "Menguji peluluhan awalan meN- dan peN- pada kata berawalan k, t, s, p.",
    text: "Pemerintah terus mensosialisasikan kebijakan baru untuk mensejahterakan warga dan mengkonsumsi produk lokal. Penterjemah resmi sudah mengkonfirmasi jadwalnya.",
  },
  {
    id: "kontekstual",
    label: "Uji Kontekstual",
    description: "Kata seperti balik, kunci, dan daftar yang maknanya bergantung kalimat.",
    text: "Kunci cadangan ada di balik pot bunga, sedangkan pintu gudang sudah dikunci sejak sore. Nama peserta tercantum di daftar hadir dan berkasnya sudah di verifikasi.",
  },
  {
    id: "gaya-ai",
    label: "Contoh Teks AI",
    description: "Menguji deteksi frasa klise, kata klise, em dash, dan pola tulisan AI.",
    text: "Di era digital saat ini, solusi revolusioner kami hadir — cepat, aman, dan andal untuk memberdayakan tim Anda secara holistik. Lebih dari sekadar alat biasa, platform ini dirancang tanpa hambatan.",
  },
];
