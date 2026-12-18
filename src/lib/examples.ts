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
    text: "Analisa resiko ini sudah di simpan diruang arsip dan dikirim keJakarta. Hal ini sangat mempengaruhi aktifitas tim saat mensukseskan acara.",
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

export const ENGLISH_PRESETS: SamplePreset[] = [
  {
    id: "en-mixed",
    label: "Grammar & Spelling",
    description: "Tests subject-verb agreement, tenses, prepositions, articles, and spelling.",
    text: "She don't likes go to school yesterday and there is many peoples. We will discuss about the informations in Monday.",
  },
  {
    id: "en-homophones",
    label: "Word Choice",
    description: "Tests contextual pairs such as their/there, your/you're, and affect/effect.",
    text: "Their team will check if your report has a positive effect on there schedule, then update its status.",
  },
  {
    id: "en-ai",
    label: "English AI Sample",
    description: "Tests English AI clichés, buzzwords, em dash, and triplet patterns.",
    text: "In today's fast-paced world, let's delve into our revolutionary platform — fast, reliable, and seamless to empower your team.",
  },
];
