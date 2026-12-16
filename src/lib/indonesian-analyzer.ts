import {
  analyzeDiText,
  isLikelyPrepositionTarget,
  type AnalysisSummary,
  type DiCategory,
  type DiFinding,
  type DiStatus,
} from "./di-analyzer.ts";
import { suggestWordCorrection } from "./word-correction.ts";

export type RuleCategory =
  | DiCategory
  | "ke-preposition"
  | "affix-ktsp"
  | "nonstandard";

export interface TextFinding {
  id: string;
  start: number;
  end: number;
  original: string;
  suggestion: string;
  status: DiStatus;
  category: RuleCategory;
  ruleLabel: string;
  reason: string;
  testHint: string;
  lookupWord: string;
}

export interface FullAnalysisResult {
  originalText: string;
  correctedText: string;
  findings: TextFinding[];
  summary: AnalysisSummary;
}

const KE_PREPOSITION_STUCK: Record<string, string> = {
  kerumah: "ke rumah",
  kekantor: "ke kantor",
  kesekolah: "ke sekolah",
  kekampus: "ke kampus",
  kekota: "ke kota",
  kedesa: "ke desa",
  kepasar: "ke pasar",
  ketoko: "ke toko",
  kesini: "ke sini",
  kesitu: "ke situ",
  kesana: "ke sana",
  kemana: "ke mana",
  "kemana-mana": "ke mana-mana",
  keatas: "ke atas",
  kebawah: "ke bawah",
  kedepan: "ke depan",
  kebelakang: "ke belakang",
  kesamping: "ke samping",
  ketengah: "ke tengah",
  keujung: "ke ujung",
  kesudut: "ke sudut",
  kelantai: "ke lantai",
  kekamar: "ke kamar",
};

const KTSP_AFFIX_MAP: Record<string, { fix: string; base: string }> = {
  mempengaruhi: { fix: "memengaruhi", base: "pengaruh" },
  mensukseskan: { fix: "menyukseskan", base: "sukses" },
  mengkonsumsi: { fix: "mengonsumsi", base: "konsumsi" },
  menterjemahkan: { fix: "menerjemahkan", base: "terjemah" },
  mempesona: { fix: "memesona", base: "pesona" },
  mensosialisasikan: { fix: "menyosialisasikan", base: "sosialisasi" },
  mensurvei: { fix: "menyurvei", base: "survei" },
  mensuplai: { fix: "menyuplai", base: "suplai" },
  mentertawakan: { fix: "menertawakan", base: "tawa" },
  mentargetkan: { fix: "menargetkan", base: "target" },
  mentoleransi: { fix: "menoleransi", base: "toleransi" },
  mensimulasikan: { fix: "menyimulasikan", base: "simulasi" },
  mensejahterakan: { fix: "menyejahterakan", base: "sejahtera" },
  mensejajarkan: { fix: "menyejajarkan", base: "sejajar" },
  menselaraskan: { fix: "menyelaraskan", base: "selaras" },
  mengkoordinasikan: { fix: "mengoordinasikan", base: "koordinasi" },
  mengkordinasikan: { fix: "mengoordinasikan", base: "koordinasi" },
  mengkomunikasikan: { fix: "mengomunikasikan", base: "komunikasi" },
  mengkonfirmasi: { fix: "mengonfirmasi", base: "konfirmasi" },
  penterjemah: { fix: "penerjemah", base: "terjemah" },
  pengkonsumsian: { fix: "pengonsumsian", base: "konsumsi" },
  pensuksesan: { fix: "penyuksesan", base: "sukses" },
  pemprosesan: { fix: "pemrosesan", base: "proses" },
  pengrusakan: { fix: "perusakan", base: "rusak" },
};

const VALID_KTSP_MAP: Record<string, string> = {};
for (const { fix, base } of Object.values(KTSP_AFFIX_MAP)) {
  VALID_KTSP_MAP[fix] = base;
}

const NONSTANDARD_WORDS: Record<string, string> = {
  analisa: "analisis",
  aktifitas: "aktivitas",
  apotik: "apotek",
  antri: "antre",
  atlit: "atlet",
  azas: "asas",
  cidera: "cedera",
  diagnosa: "diagnosis",
  ekstrim: "ekstrem",
  faham: "paham",
  fikir: "pikir",
  formil: "formal",
  fotocopy: "fotokopi",
  frekwensi: "frekuensi",
  hapal: "hafal",
  hakekat: "hakikat",
  hirarki: "hierarki",
  himbau: "imbau",
  ijin: "izin",
  indera: "indra",
  jadual: "jadwal",
  jaman: "zaman",
  jendral: "jenderal",
  karir: "karier",
  katagori: "kategori",
  kreatifitas: "kreativitas",
  kwalitas: "kualitas",
  kwantitas: "kuantitas",
  kwitansi: "kuitansi",
  lembab: "lembap",
  lobang: "lubang",
  mahluk: "makhluk",
  mahkluk: "makhluk",
  manager: "manajer",
  materai: "meterai",
  metoda: "metode",
  milyar: "miliar",
  nasehat: "nasihat",
  obyek: "objek",
  perduli: "peduli",
  praktek: "praktik",
  propinsi: "provinsi",
  putera: "putra",
  puteri: "putri",
  raport: "rapor",
  resiko: "risiko",
  rejeki: "rezeki",
  robah: "ubah",
  seksama: "saksama",
  sekedar: "sekadar",
  silahkan: "silakan",
  sistim: "sistem",
  sportifitas: "sportivitas",
  standarisasi: "standardisasi",
  subyek: "subjek",
  syurga: "surga",
  taqwa: "takwa",
  tehnik: "teknik",
  tekhnik: "teknik",
  tehnologi: "teknologi",
  terimakasih: "terima kasih",
  terlanjur: "telanjur",
  terlantar: "telantar",
  terpercaya: "tepercaya",
  trampil: "terampil",
  kerjasama: "kerja sama",
  tanggungjawab: "tanggung jawab",
  tandatangan: "tanda tangan",
};

// Bentuk baku satu kata yang juga dilacak sebagai "Tepat" (kecuali kata umum seperti "ubah" / "pikir" yang terlalu sering)
const TRACKED_STANDARD_SINGLE_WORDS = new Set(
  Object.values(NONSTANDARD_WORDS).filter((w) => !w.includes(" "))
);

const STANDARD_PHRASES = [
  "terima kasih",
  "kerja sama",
  "tanggung jawab",
  "tanda tangan",
];

const INDONESIAN_TYPOS: Record<string, string> = {
  yg: "yang",
  dgn: "dengan",
  utk: "untuk",
  krn: "karena",
  karna: "karena",
  kareana: "karena",
  dnegan: "dengan",
  sdh: "sudah",
  udah: "sudah",
  blm: "belum",
  tdk: "tidak",
  nggak: "tidak",
  ngga: "tidak",
  gak: "tidak",
  tsb: "tersebut",
  dlm: "dalam",
  kpd: "kepada",
  skrg: "sekarang",
  sekrang: "sekarang",
  bnyk: "banyak",
  smua: "semua",
  sbg: "sebagai",
  sprti: "seperti",
  msh: "masih",
  hrs: "harus",
  mngkin: "mungkin",
  slalu: "selalu",
  bbrp: "beberapa",
  bebeapa: "beberapa",
  org: "orang",
  gimana: "bagaimana",
  bagaiman: "bagaimana",
  kenapa: "mengapa",
  sampe: "sampai",
  pake: "pakai",
  liat: "lihat",
  emang: "memang",
  sebelm: "sebelum",
  setalh: "setelah",
  perusahan: "perusahaan",
  pemerintahaan: "pemerintahan",
  masyrakat: "masyarakat",
  kebijkan: "kebijakan",
  informsi: "informasi",
  komnikasi: "komunikasi",
  dokumnet: "dokumen",
  dokumn: "dokumen",
  laproan: "laporan",
  tangal: "tanggal",
  mingu: "minggu",
  seklah: "sekolah",
  kantr: "kantor",
  rumha: "rumah",
};

const INDONESIAN_COMMON_VOCAB = new Set([
  ...TRACKED_STANDARD_SINGLE_WORDS,
  "karena", "dengan", "untuk", "dalam", "kepada", "sekarang", "sebelum",
  "setelah", "antara", "tersebut", "adalah", "bahwa", "dapat", "harus",
  "sudah", "belum", "tidak", "masih", "selalu", "banyak", "semua",
  "sebagai", "seperti", "beberapa", "orang", "bagaimana", "mengapa",
  "sampai", "pakai", "lihat", "memang", "perusahaan", "pemerintah",
  "masyarakat", "kebijakan", "informasi", "komunikasi", "koordinasi",
  "konfirmasi", "verifikasi", "dokumen", "laporan", "tanggal", "minggu",
  "bulan", "tahun", "sekolah", "kantor", "rumah", "komputer", "aplikasi",
  "program", "bahasa", "indonesia", "jakarta", "bandung", "surabaya",
  "pekerjaan", "kegiatan", "masalah", "solusi", "proses", "hasil",
  "bagian", "tempat", "waktu", "surat", "pesan", "catatan", "rapat",
]);

const ID_AFFIXED_OR_PROPER = /^(me|ber|ter|pe|ke|se)[a-z]+|(kan|an|nya|ku|mu|lah|kah)$/i;

function preserveInitialCase(original: string, target: string): string {
  const first = original[0];
  if (first && first === first.toUpperCase() && first !== first.toLowerCase()) {
    return target[0].toUpperCase() + target.slice(1);
  }
  return target;
}

function extractLookupWord(finding: DiFinding): string {
  const parts = finding.suggestion.trim().split(/\s+/);
  return (parts[parts.length - 1] || finding.original).toLowerCase();
}

function markOccupied(occupied: Set<number>, start: number, end: number) {
  for (let i = start; i < end; i++) occupied.add(i);
}

function isOccupied(occupied: Set<number>, start: number, end: number): boolean {
  for (let i = start; i < end; i++) {
    if (occupied.has(i)) return true;
  }
  return false;
}

/**
 * Menganalisis teks bahasa Indonesia untuk penulisan kata depan di/ke, awalan di-,
 * peluluhan imbuhan meN-/peN- (K-T-S-P), serta kosakata baku sesuai EYD V & KBBI.
 */
export function analyzeIndonesianText(text: string): FullAnalysisResult {
  if (!text.trim()) {
    return {
      originalText: text,
      correctedText: text,
      findings: [],
      summary: { total: 0, correct: 0, incorrect: 0, ambiguous: 0 },
    };
  }

  const diResult = analyzeDiText(text);
  const findings: TextFinding[] = diResult.findings.map((item) => ({
    ...item,
    lookupWord: extractLookupWord(item),
  }));

  const occupied = new Set<number>();
  for (const f of findings) {
    markOccupied(occupied, f.start, f.end);
  }

  let extraIdx = 0;

  // 0a. Kata depan "ke <tempat/arah/nama diri>" yang sudah ditulis terpisah dengan tepat
  const keSepRegex = /\b(ke)\s+([A-Za-zÀ-ÿ]+(?:-[A-Za-zÀ-ÿ]+)?)\b/gi;
  let keMatch: RegExpExecArray | null;
  while ((keMatch = keSepRegex.exec(text)) !== null) {
    const start = keMatch.index;
    const original = keMatch[0];
    const end = start + original.length;
    if (isOccupied(occupied, start, end)) continue;

    const nextWord = keMatch[2];
    if (isLikelyPrepositionTarget(nextWord)) {
      findings.push({
        id: `extra-${extraIdx++}`,
        start,
        end,
        original,
        suggestion: original,
        status: "correct",
        category: "ke-preposition",
        ruleLabel: "Kata Depan ke (Dipisah)",
        reason: `"${keMatch[1]}" berfungsi sebagai kata depan yang menunjukkan arah atau tujuan sebelum "${nextWord}".`,
        testHint: `Uji kata depan: "${original}" sejajar dengan "di ${nextWord}" atau "dari ${nextWord}".`,
        lookupWord: nextWord.toLowerCase(),
      });
      markOccupied(occupied, start, end);
    }
  }

  // 0b. Frasa baku dua kata (mis. "terima kasih", "kerja sama")
  const phraseRegex = new RegExp(
    `\\b(${STANDARD_PHRASES.join("|").replace(/\s+/g, "\\s+")})\\b`,
    "gi"
  );
  let phraseMatch: RegExpExecArray | null;
  while ((phraseMatch = phraseRegex.exec(text)) !== null) {
    const start = phraseMatch.index;
    const original = phraseMatch[0];
    const end = start + original.length;
    if (isOccupied(occupied, start, end)) continue;

    const normalized = original.toLowerCase().replace(/\s+/g, " ");
    findings.push({
      id: `extra-${extraIdx++}`,
      start,
      end,
      original,
      suggestion: original,
      status: "correct",
      category: "nonstandard",
      ruleLabel: "Kata Baku (EYD V)",
      reason: `Penulisan gabungan kata "${original}" sudah ditulis terpisah sesuai kaidah EYD V.`,
      testHint: `Gabungan kata dasar tanpa imbuhan depan-belakang ditulis terpisah.`,
      lookupWord: normalized.split(" ")[0],
    });
    markOccupied(occupied, start, end);
  }

  const wordRegex = /\b([A-Za-zÀ-ÿ]+(?:-[A-Za-zÀ-ÿ]+)?)\b/g;
  let match: RegExpExecArray | null;

  while ((match = wordRegex.exec(text)) !== null) {
    const start = match.index;
    const original = match[1];
    const end = start + original.length;

    if (isOccupied(occupied, start, end)) continue;

    const lower = original.toLowerCase();

    // 1. Kata depan "ke" yang salah digabung
    if (KE_PREPOSITION_STUCK[lower]) {
      const suggestion = preserveInitialCase(original, KE_PREPOSITION_STUCK[lower]);
      findings.push({
        id: `extra-${extraIdx++}`,
        start,
        end,
        original,
        suggestion,
        status: "incorrect",
        category: "ke-preposition",
        ruleLabel: "Kata Depan ke (Dipisah)",
        reason: `Kata depan "ke" yang menyatakan arah atau tempat tujuan wajib ditulis terpisah menjadi "${suggestion}".`,
        testHint: `Uji kata depan: "${suggestion}" sejajar dengan "di ..." atau "dari ...".`,
        lookupWord: suggestion.split(/\s+/)[1] || lower,
      });
      continue;
    }

    // 2. Kata depan "ke" + huruf kapital yang salah digabung (mis. "keJakarta")
    if (/^ke[A-Z][a-zA-Z]+$/.test(original)) {
      const target = original.slice(2);
      const suggestion = `${original.slice(0, 2)} ${target}`;
      findings.push({
        id: `extra-${extraIdx++}`,
        start,
        end,
        original,
        suggestion,
        status: "incorrect",
        category: "ke-preposition",
        ruleLabel: "Kata Depan ke (Dipisah)",
        reason: `Kata depan "ke" sebelum nama tempat atau entitas "${target}" harus ditulis terpisah menjadi "${suggestion}".`,
        testHint: `Uji kata depan: bisa dipasangkan dengan "di ${target}" / "dari ${target}".`,
        lookupWord: target.toLowerCase(),
      });
      continue;
    }

    // 3a. Peluluhan imbuhan meN- / peN- (Salah)
    if (KTSP_AFFIX_MAP[lower]) {
      const { fix, base } = KTSP_AFFIX_MAP[lower];
      const suggestion = preserveInitialCase(original, fix);
      findings.push({
        id: `extra-${extraIdx++}`,
        start,
        end,
        original,
        suggestion,
        status: "incorrect",
        category: "affix-ktsp",
        ruleLabel: "Peluluhan K-T-S-P",
        reason: `Kata dasar "${base}" berawalan konsonan k/t/s/p yang diikuti vokal mengalami peluluhan saat diberi imbuhan, sehingga bentuk bakunya "${suggestion}".`,
        testHint: `Kaidah K-T-S-P: meN-/peN- + "${base}" → "${fix}".`,
        lookupWord: fix,
      });
      continue;
    }

    // 3b. Peluluhan imbuhan meN- / peN- (Sudah Tepat)
    if (VALID_KTSP_MAP[lower]) {
      const base = VALID_KTSP_MAP[lower];
      findings.push({
        id: `extra-${extraIdx++}`,
        start,
        end,
        original,
        suggestion: original,
        status: "correct",
        category: "affix-ktsp",
        ruleLabel: "Peluluhan K-T-S-P",
        reason: `Peluluhan imbuhan pada "${original}" (kata dasar "${base}") sudah sesuai kaidah EYD V.`,
        testHint: `Kaidah K-T-S-P: meN-/peN- + "${base}" → "${lower}".`,
        lookupWord: lower,
      });
      continue;
    }

    // 4a. Kosakata tidak baku menurut EYD V & KBBI (Salah)
    if (NONSTANDARD_WORDS[lower]) {
      const baku = NONSTANDARD_WORDS[lower];
      const suggestion = preserveInitialCase(original, baku);
      findings.push({
        id: `extra-${extraIdx++}`,
        start,
        end,
        original,
        suggestion,
        status: "incorrect",
        category: "nonstandard",
        ruleLabel: "Kata Baku (KBBI)",
        reason: `"${original}" merupakan bentuk tidak baku. Bentuk baku yang sesuai EYD V dan KBBI adalah "${suggestion}".`,
        testHint: `Gunakan "${suggestion}" untuk penulisan resmi atau formal.`,
        lookupWord: baku.split(/\s+/)[0],
      });
      continue;
    }

    // 4b. Kosakata baku EYD V & KBBI (Sudah Tepat)
    if (TRACKED_STANDARD_SINGLE_WORDS.has(lower)) {
      findings.push({
        id: `extra-${extraIdx++}`,
        start,
        end,
        original,
        suggestion: original,
        status: "correct",
        category: "nonstandard",
        ruleLabel: "Kata Baku (KBBI)",
        reason: `"${original}" sudah merupakan bentuk baku yang sesuai EYD V dan KBBI.`,
        testHint: `Ejaan baku terverifikasi untuk penulisan formal.`,
        lookupWord: lower,
      });
      continue;
    }

    // 5. Koreksi kata / salah ketik (typo & singkatan informal)
    if (INDONESIAN_TYPOS[lower]) {
      const suggestion = preserveInitialCase(original, INDONESIAN_TYPOS[lower]);
      findings.push({
        id: `extra-${extraIdx++}`,
        start,
        end,
        original,
        suggestion,
        status: "incorrect",
        category: "nonstandard",
        ruleLabel: "Koreksi Kata",
        reason: `"${original}" terdeteksi sebagai salah ketik atau singkatan informal. Perbaiki menjadi "${suggestion}".`,
        testHint: `Gunakan kata lengkap dan baku "${suggestion}".`,
        lookupWord: INDONESIAN_TYPOS[lower],
      });
      continue;
    }

    const isCapitalizedMidSentence =
      start > 0 &&
      /^[A-Z]/.test(original) &&
      !/[.!?]\s+$/.test(text.slice(0, start));

    if (!isCapitalizedMidSentence && !ID_AFFIXED_OR_PROPER.test(lower)) {
      const fuzzy = suggestWordCorrection(original, INDONESIAN_COMMON_VOCAB);
      if (fuzzy) {
        const suggestion = preserveInitialCase(original, fuzzy);
        findings.push({
          id: `extra-${extraIdx++}`,
          start,
          end,
          original,
          suggestion,
          status: "incorrect",
          category: "nonstandard",
          ruleLabel: "Koreksi Kata",
          reason: `"${original}" kemungkinan salah ketik. Maksud Anda "${suggestion}"?`,
          testHint: `Periksa kembali ejaan "${original}" → "${suggestion}".`,
          lookupWord: fuzzy,
        });
      }
    }
  }

  findings.sort((a, b) => a.start - b.start);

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
