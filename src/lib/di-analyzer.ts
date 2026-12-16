export type DiStatus = "correct" | "incorrect" | "ambiguous";
export type DiCategory = "preposition" | "prefix" | "contextual";

export interface DiFinding {
  id: string;
  start: number;
  end: number;
  original: string;
  suggestion: string;
  status: DiStatus;
  category: DiCategory;
  ruleLabel: string;
  reason: string;
  testHint: string;
}

export interface AnalysisSummary {
  total: number;
  correct: number;
  incorrect: number;
  ambiguous: number;
}

export interface AnalysisResult {
  originalText: string;
  correctedText: string;
  findings: DiFinding[];
  summary: AnalysisSummary;
}

/**
 * Kata tempat, posisi, arah, waktu, dan kata benda umum yang didahului kata depan "di" (dipisah).
 */
const PREPOSITION_TARGETS = new Set([
  // Penunjuk tempat & posisi
  "sini", "situ", "sana", "mana", "mana-mana", "sana-sini",
  "atas", "bawah", "dalam", "luar", "depan", "belakang",
  "samping", "sebelah", "kanan", "kiri", "antara", "tengah",
  "pinggir", "tepi", "ujung", "sudut", "pojok", "seberang",
  "sekitar", "lingkungan", "sekeliling", "balik", "muka",
  "hadap", "hadapan", "pangkal", "puncak", "dasar", "permukaan",
  "utara", "selatan", "timur", "barat", "tenggara", "timur laut",
  "barat daya", "barat laut",
  // Tempat & bangunan umum
  "tempat", "lokasi", "posisi", "titik", "area", "zona", "wilayah",
  "daerah", "kawasan", "ruang", "ruangan", "kamar", "rumah", "kantor",
  "sekolah", "kampus", "kelas", "universitas", "fakultas", "jurusan",
  "kota", "desa", "kampung", "negeri", "negara", "provinsi", "kabupaten",
  "kecamatan", "kelurahan", "dunia", "bumi", "langit", "surga", "neraka",
  "jalan", "jalanan", "gang", "lorong", "persimpangan", "perempatan",
  "bundaran", "trotoar", "jembatan", "terowongan", "halte", "stasiun",
  "terminal", "bandara", "pelabuhan", "dermaga", "parkiran", "garasi",
  "pasar", "toko", "warung", "kafe", "restoran", "mal", "pusat",
  "gedung", "menara", "lantai", "teras", "balkon", "atap", "dapur",
  "halaman", "pekarangan", "kebun", "taman", "hutan", "gunung", "bukit",
  "lembah", "pantai", "laut", "samudra", "sungai", "danau", "kolam",
  "sawah", "ladang", "lapangan", "stadion", "masjid", "musala", "gereja",
  "pura", "wihara", "klenteng", "hotel", "penginapan", "asrama", "kos",
  "kontrakan", "apartemen", "istana", "kerajaan", "museum", "galeri",
  "perpustakaan", "laboratorium", "klinik", "apotek", "puskesmas",
  "pabrik", "gudang", "bengkel", "bank", "pengadilan", "penjara",
  // Benda fisik & media
  "meja", "kursi", "sofa", "kasur", "ranjang", "lemari", "brankas", "rak", "laci",
  "pintu", "jendela", "dinding", "tembok", "pagar", "kaca", "cermin",
  "tas", "kotak", "kardus", "karung", "botol", "gelas", "piring",
  "mangkuk", "panci", "wajan", "kompor", "kulkas", "mobil", "motor",
  "bus", "kereta", "pesawat", "kapal", "perahu", "sepeda", "truk",
  "kertas", "buku", "catatan", "halaman", "paragraf", "kalimat", "baris",
  "kolom", "tabel", "daftar", "dokumen", "berkas", "map", "folder",
  "file", "layar", "monitor", "ponsel", "hp", "laptop", "komputer",
  "aplikasi", "situs", "web", "website", "internet", "jaringan", "sistem",
  "server", "awan", "cloud", "grup", "kanal", "media", "sosial",
  // Waktu & momen
  "awal", "akhir", "pertengahan", "penghujung", "pagi", "siang", "sore",
  "malam", "subuh", "senja", "fajar", "hari", "minggu", "pekan", "bulan",
  "tahun", "dekade", "abad", "masa", "era", "zaman", "waktu", "saat",
  "ketika", "momen", "periode", "tahap", "fase", "sesi", "babak",
  // Abstrak & bagian
  "bagian", "sisi", "pihak", "kalangan", "masyarakat", "sektor", "bidang",
  "tingkat", "level", "jenjang", "mata", "hati", "kepala", "otak",
  "pikiran", "ingatan", "benak", "jiwa", "tubuh", "badan", "tangan",
  "kaki", "wajah", "mulut", "telinga", "dada", "punggung", "rapat",
  "pertemuan", "acara", "seminar", "diskusi", "ujian", "lomba",
  "pertandingan", "konser", "pameran", "upacara", "sidang", "kasus",
  "masalah", "kondisi", "situasi", "keadaan", "posisi",
]);

/**
 * Kata benda non-verba yang berakhiran -nya/-ku/-mu dan sering menempel setelah "di".
 */
const SUFFIX_BASE_NOUNS = new Set([
  "atas", "bawah", "dalam", "luar", "depan", "belakang", "samping",
  "sebelah", "antara", "sekitar", "tengah", "pinggir", "tepi", "ujung",
  "sudut", "pojok", "seberang", "balik", "rumah", "kantor", "sekolah",
  "kampus", "kota", "desa", "kamar", "meja", "kursi", "tangan", "hati",
  "kepala", "mata", "pikiran", "tempat", "lokasi", "sisi", "bagian",
  "awal", "akhir", "sana", "sini", "situ",
]);

/**
 * Kata-kata dasar bahasa Indonesia (dan serapan baku) yang memang dimulai dengan huruf "di",
 * bukan gabungan imbuhan pasif "di-" + kata kerja.
 */
const LEXICAL_DI_WORDS = new Set([
  "di", "dia", "diakah", "dialah", "diam", "diam-diam", "dian", "diare",
  "diari", "diaspora", "diatonis", "didik", "diet", "diferensial",
  "diferensiasi", "diftong", "digestif", "digit", "digital", "digitalisasi",
  "dignitas", "dikau", "diksi", "diktat", "diktator", "diktum", "dilatasi",
  "dilema", "diletan", "dimensi", "dimsum", "dinamik", "dinamika",
  "dinamis", "dinamit", "dinamo", "dinar", "dinas", "dinasti", "dinding",
  "dingin", "dingklik", "dini", "dinihari", "dinosaurus", "dioda",
  "dioksida", "diorama", "diploma", "diplomasi", "diplomat", "diplomatik",
  "diplomatis", "diraja", "direksi", "direktorat", "direktori", "direktur",
  "dirgahayu", "dirgantara", "diri", "dirham", "disabilitas", "disain",
  "disertasi", "disfagia", "disfungsi", "disharmoni", "disiden",
  "disinfektan", "disintegrasi", "disiplin", "disipliner", "disket",
  "disko", "diskon", "diskonto", "diskotek", "diskredit", "diskresi",
  "diskriminasi", "diskriminatif", "diskursus", "diskusi", "disleksia",
  "dislokasi", "dismenor", "disparitas", "dispensasi", "dispenser",
  "dispersi", "disposisi", "disputa", "disrupsi", "disruptif", "distal",
  "distansi", "distilasi", "distingsi", "distingtif", "distorsi",
  "distribusi", "distributor", "distrik", "disuria", "ditjen", "diuretik",
  "diva", "divergen", "divergensi", "diversifikasi", "diversitas",
  "dividen", "divisi", "divonis", // note: divonis is passive of vonis, keep out? Wait, remove divonis!
]);
// Pastikan kata pasif seperti divonis tidak masuk kata leksikal
LEXICAL_DI_WORDS.delete("divonis");

/**
 * Kata kerja / kata dasar yang sangat umum menjadi bentuk pasif dengan awalan "di-".
 */
const COMMON_PASSIVE_VERBS = new Set([
  "makan", "minum", "baca", "tulis", "buat", "bikin", "kerja", "kerjakan",
  "lakukan", "ambil", "beri", "berikan", "kirim", "kirimkan", "terima",
  "simpan", "hapus", "ubah", "ganti", "tambah", "tambahkan", "kurangi",
  "kurangkan", "pilih", "cari", "temukan", "lihat", "dengar", "rasakan",
  "pikirkan", "tanya", "tanyakan", "jawab", "jelaskan", "bahas", "uji",
  "cek", "periksa", "pantau", "ukur", "hitung", "analisis", "evaluasi",
  "nilai", "bandingkan", "hubungkan", "gabungkan", "pisahkan", "bagi",
  "bagikan", "susun", "atur", "kelola", "kendalikan", "jalankan",
  "laksanakan", "selenggarakan", "bangun", "rancang", "desain", "kembangkan",
  "terapkan", "pasang", "lepas", "buka", "tutup", "mulai", "hentikan",
  "lanjutkan", "selesaikan", "tunda", "batalkan", "tolak", "setujui",
  "izinkan", "larang", "wajibkan", "haruskan", "butuhkan", "perlukan",
  "gunakan", "pakai", "manfaatkan", "olah", "proses", "produksi", "cetak",
  "terbitkan", "unggah", "unduh", "muat", "simpulkan", "catat", "rekam",
  "arsipkan", "sebarkan", "umumka", "umumkan", "publikasikan", "tayangkan",
  "tampilkan", "sembunyikan", "lindungi", "jaga", "rawat", "perbaiki",
  "tingkatkan", "turunkan", "naikkan", "geser", "pindahkan", "tarik",
  "dorong", "angkat", "letakkan", "taruh", "tempel", "tempelkan", "ikat",
  "potong", "belah", "pecahkan", "campur", "masak", "goreng", "rebus",
  "panggang", "sajikan", "antar", "antarkan", "jemput", "undang", "sambut",
  "hormati", "hargai", "puji", "kritik", "hukum", "tangkap", "tahan",
  "bebaskan", "selamatkan", "tolong", "bantu", "dukung", "biayai", "bayar",
  "beli", "jual", "sewa", "pinjam", "kembalikan", "tukar", "curi", "rusak",
  "hancurkan", "bakar", "cuci", "jemur", "setrika", "lipat", "jahit",
  "kenakan", "kenai", "serahkan", "titipkan", "percaya", "percayai", "duga",
  "kira", "anggap", "akui", "nyatakan", "buktikan", "tunjukkan", "arahkan",
  "pandu", "bimbing", "ajarkan", "ajari", "latih", "sebut", "sebutkan",
  "panggil", "kenal", "ingat", "lupakan", "abaikan", "biarkan", "tinggal",
  "tinggalkan", "temani", "ikuti", "dahului", "kejar", "susul", "capai",
  "raih", "menangkan", "kalahkan", "kuasai", "pimpin", "wakili", "gagas",
  "luncurkan", "resmikan", "sahkan", "tetapkan", "putuskan", "tentukan",
  "jamin", "pastikan", "verifikasi", "validasi", "konfirmasi", "audit",
  "tinjau", "koreksi", "revisi", "sunting", "edit", "ketik", "salin",
  "klik", "tekan", "centang", "balas", "teruskan", "blokir", "laporkan",
  "aktifkan", "nonaktifkan", "nyalakan", "matikan", "hidupkan", "putus",
  "sinkronkan", "ekspor", "impor", "deploy", "build", "instal",
  "konfigurasi", "optimalkan", "percepat", "perlambat", "perluas",
  "persempit", "perjelas", "persingkat", "rangkum", "ringkas", "terjemahkan",
  "tafsirkan", "artikan", "maknai", "definisikan", "perbarui", "perhatikan",
  "pertimbangkan", "pertanyakan", "pergunakan", "perbolehkan", "permudah",
  "peroleh", "ketahui", "keluarkan", "kemukakan", "kesampingkan", "tunggu",
  "harapkan", "impikan", "inginkan", "sukai", "cintai", "benci", "takuti",
  "khawatirkan", "sesali", "syukuri", "nikmati", "alami", "rasai", "jalani",
  "hadapi", "lewati", "atasi", "hindari", "cegah", "tanggulangi", "sembuhkan",
  "obati", "vaksinasi", "perkuat", "perlemah", "perdalam", "perbanyak",
  "persiapkan", "siapkan", "sediakan", "lengkap", "lengkapi", "penuhi",
  "isi", "kosongkan", "bersihkan", "rapikan", "tata", "hias", "warnai",
  "gambar", "lukis", "potret", "foto", "rekam", "putar", "hentikan",
  "tonton", "simak", "pelajari", "kaji", "teliti", "amati", "observasi",
  "wawancarai", "survei", "kumpulkan", "himpun", "klasifikasikan",
  "kelompokkan", "urutkan", "saring", "filter", "pilah", "seleksi",
  "rekrut", "angkat", "lantik", "tugaskan", "tempatkan", "mutasi",
  "promosikan", "berhentikan", "pecat", "gaji", "upah", "beri", "kasih",
  "pinjami", "hutangi", "tagih", "lunasi", "cicil", "transfer", "kredit",
  "debit", "investasikan", "tabung", "belanjakan", "habiskan", "hemat",
  "pangkas", "potong", "subsidi", "danai", "anggarkan", "alokasikan",
  "distribusikan", "salurkan", "kirimkan", "ekspedisi", "kemas", "bungkus",
  "segel", "buka", "bongkar", "rakit", "produksi", "ekstrak", "saring",
]);

/**
 * Kata dasar yang bisa menjadi preposisi tempat jika dipisah ("di balik", "di kunci", "di daftar")
 * ATAU kata kerja pasif jika digabung ("dibalik", "dikunci", "didaftar") tergantung konteks.
 */
const CONTEXTUAL_BASES = new Set([
  "balik",
  "kunci",
  "daftar",
  "gambar",
  "cap",
  "tutup",
  "ikat",
  "lipat",
  "potong",
  "cetak",
  "parkir",
  "blok",
  "stempel",
]);

const VERBAL_PREFIX_PATTERNS = /^(per|ke|ter|ber|se|me)[a-z]{2,}$/;
const VERBAL_SUFFIX_PATTERNS = /(kan|i)$/;

function stripPronounSuffix(word: string): string {
  return word.replace(/(nya|ku|mu)$/, "");
}

export function isLikelyPrepositionTarget(rawNextWord: string): boolean {
  const lower = rawNextWord.toLowerCase();
  if (PREPOSITION_TARGETS.has(lower)) return true;

  const base = stripPronounSuffix(lower);
  if (base !== lower && (PREPOSITION_TARGETS.has(base) || SUFFIX_BASE_NOUNS.has(base))) {
    return true;
  }

  // Nama tempat / entitas berhuruf kapital di awal (mis. "di Jakarta", "di Indonesia")
  if (/^[A-Z][a-zA-Z0-9-]+$/.test(rawNextWord)) {
    return true;
  }

  return false;
}

function isLikelyPassiveStem(stem: string): boolean {
  const lower = stem.toLowerCase();
  if (COMMON_PASSIVE_VERBS.has(lower)) return true;
  if (VERBAL_PREFIX_PATTERNS.test(lower)) return true;
  // Kata berakhiran -kan atau -i (kecuali kata tempat seperti "kiri", "pagi", "hari", "bumi", "negeri", "sini")
  if (
    VERBAL_SUFFIX_PATTERNS.test(lower) &&
    !PREPOSITION_TARGETS.has(lower) &&
    lower.length >= 4
  ) {
    return true;
  }
  return false;
}

function matchCasePrefix(originalDi: string, isSeparated: boolean, target: string): string {
  const firstChar = originalDi[0];
  const isUpper = firstChar === firstChar.toUpperCase() && firstChar !== firstChar.toLowerCase();
  const diPart = isUpper ? "Di" : "di";
  return isSeparated ? `${diPart} ${target}` : `${diPart}${target}`;
}

function activeExample(stem: string): string {
  const lower = stem.toLowerCase();
  return `Uji pasif→aktif: "di${lower}" ↔ bentuk aktif "me-${lower}"`;
}

/**
 * Menganalisis teks bahasa Indonesia untuk memeriksa ketepatan penulisan "di"
 * (kata depan yang dipisah vs imbuhan/awalan pasif yang digabung) sesuai EYD V.
 */
export function analyzeDiText(text: string): AnalysisResult {
  if (!text.trim()) {
    return {
      originalText: text,
      correctedText: text,
      findings: [],
      summary: { total: 0, correct: 0, incorrect: 0, ambiguous: 0 },
    };
  }

  const findings: DiFinding[] = [];
  // Cocokkan:
  // 1) "di <kata>" (kata depan terpisah)
  // 2) "di<kata>" (kata gabung berawalan di-)
  const pattern = /\b(di)\s+([A-Za-zÀ-ÿ]+(?:-[A-Za-zÀ-ÿ]+)?)\b|\b(di[A-Za-zÀ-ÿ]+(?:-[A-Za-zÀ-ÿ]+)?)\b/gi;

  let match: RegExpExecArray | null;
  let idx = 0;

  while ((match = pattern.exec(text)) !== null) {
    const start = match.index;
    const original = match[0];
    const end = start + original.length;

    // Kasus 1: Tertulis TERPISAH ("di <kata>")
    if (match[1] && match[2]) {
      const diToken = match[1];
      const nextWord = match[2];
      const nextLower = nextWord.toLowerCase();

      if (CONTEXTUAL_BASES.has(nextLower)) {
        findings.push({
          id: `di-${idx++}`,
          start,
          end,
          original,
          suggestion: original,
          status: "ambiguous",
          category: "contextual",
          ruleLabel: "Kontekstual (EYD V)",
          reason: `Penulisan "${original}" benar jika "${nextWord}" bermakna tempat/benda, tetapi harus digabung menjadi "${matchCasePrefix(diToken, false, nextWord)}" jika bermakna kata kerja pasif.`,
          testHint: `Coba ganti "${diToken}" dengan "ke": jika masuk akal, tetap pisah. Jika bisa jadi "me-${nextLower}", gabung.`,
        });
        continue;
      }

      if (isLikelyPrepositionTarget(nextWord)) {
        findings.push({
          id: `di-${idx++}`,
          start,
          end,
          original,
          suggestion: original,
          status: "correct",
          category: "preposition",
          ruleLabel: "Kata Depan (Dipisah)",
          reason: `"${diToken}" berfungsi sebagai kata depan yang menunjukkan tempat, posisi, atau waktu sebelum "${nextWord}".`,
          testHint: `Uji kata depan: "${original}" dapat dipasangkan dengan "ke ${nextWord}" atau "dari ${nextWord}".`,
        });
        continue;
      }

      if (isLikelyPassiveStem(nextLower)) {
        const fixed = matchCasePrefix(diToken, false, nextWord.toLowerCase());
        findings.push({
          id: `di-${idx++}`,
          start,
          end,
          original,
          suggestion: fixed,
          status: "incorrect",
          category: "prefix",
          ruleLabel: "Awalan Pasif (Harus Digabung)",
          reason: `"${nextWord}" adalah kata kerja pasif, sehingga awalan "di-" harus ditulis serangkai menjadi "${fixed}".`,
          testHint: activeExample(nextLower),
        });
        continue;
      }

      // Kata benda atau kata lain yang belum ada di kamus -> umumnya kata depan jika dipisah, tandai kontekstual ringan
      findings.push({
        id: `di-${idx++}`,
        start,
        end,
        original,
        suggestion: original,
        status: "ambiguous",
        category: "contextual",
        ruleLabel: "Perlu Cek Konteks",
        reason: `Pastikan apakah "${nextWord}" merujuk pada tempat/benda (tetap pisah) atau kata kerja pasif (gabung menjadi "${matchCasePrefix(diToken, false, nextLower)}").`,
        testHint: `Jika bisa diganti "ke ${nextLower}", penulisan terpisah sudah tepat.`,
      });
      continue;
    }

    // Kasus 2: Tertulis DIGABUNG ("di<kata>")
    if (match[3]) {
      const whole = match[3];
      const lowerWhole = whole.toLowerCase();

      // Lewati kata dasar yang memang berawalan "di" (seperti "dia", "diam", "diskusi", "digital")
      if (LEXICAL_DI_WORDS.has(lowerWhole) || lowerWhole.length <= 3) {
        continue;
      }

      const stem = whole.slice(2);
      const stemLower = stem.toLowerCase();
      const diToken = whole.slice(0, 2);

      // Cek apakah kata gabung ini sebenarnya kata depan yang salah digabung (mis. "dirumah", "disini", "diatas", "diJakarta")
      const isCapitalizedTarget = /^[A-Z]/.test(stem);
      if (isCapitalizedTarget || PREPOSITION_TARGETS.has(stemLower) || SUFFIX_BASE_NOUNS.has(stripPronounSuffix(stemLower))) {
        // Pengecualian: kata pasif valid seperti "dijalankan" (dari jalan+kan), "diatasi" (atas+i), "ditempatkan"
        if (
          !COMMON_PASSIVE_VERBS.has(stemLower) &&
          !(VERBAL_SUFFIX_PATTERNS.test(stemLower) && !PREPOSITION_TARGETS.has(stemLower))
        ) {
          const fixed = matchCasePrefix(diToken, true, isCapitalizedTarget ? stem : stemLower);
          findings.push({
            id: `di-${idx++}`,
            start,
            end,
            original,
            suggestion: fixed,
            status: "incorrect",
            category: "preposition",
            ruleLabel: "Kata Depan (Harus Dipisah)",
            reason: `"${stem}" menunjukkan tempat, arah, waktu, atau nama diri, sehingga kata depan "di" wajib dipisah menjadi "${fixed}".`,
            testHint: `Uji kata depan: bisa diubah menjadi "ke ${stem}" / "dari ${stem}".`,
          });
          continue;
        }
      }

      if (CONTEXTUAL_BASES.has(stemLower)) {
        findings.push({
          id: `di-${idx++}`,
          start,
          end,
          original,
          suggestion: original,
          status: "ambiguous",
          category: "contextual",
          ruleLabel: "Kontekstual (EYD V)",
          reason: `"${original}" benar sebagai kata kerja pasif, tetapi harus dipisah menjadi "${matchCasePrefix(diToken, true, stemLower)}" jika merujuk pada lokasi atau benda.`,
          testHint: activeExample(stemLower),
        });
        continue;
      }

      if (isLikelyPassiveStem(stemLower)) {
        findings.push({
          id: `di-${idx++}`,
          start,
          end,
          original,
          suggestion: original,
          status: "correct",
          category: "prefix",
          ruleLabel: "Awalan Pasif (Digabung)",
          reason: `Awalan pasif "di-" pada "${original}" sudah ditulis serangkai dengan tepat.`,
          testHint: activeExample(stemLower),
        });
      }
    }
  }

  // Bangun teks hasil perbaikan otomatis untuk temuan berstatus "incorrect"
  let correctedText = "";
  let cursor = 0;
  for (const item of findings) {
    if (item.start < cursor) continue;
    correctedText += text.slice(cursor, item.start);
    correctedText += item.status === "incorrect" ? item.suggestion : item.original;
    cursor = item.end;
  }
  correctedText += text.slice(cursor);

  const summary: AnalysisSummary = {
    total: findings.length,
    correct: findings.filter((f) => f.status === "correct").length,
    incorrect: findings.filter((f) => f.status === "incorrect").length,
    ambiguous: findings.filter((f) => f.status === "ambiguous").length,
  };

  return {
    originalText: text,
    correctedText,
    findings,
    summary,
  };
}
