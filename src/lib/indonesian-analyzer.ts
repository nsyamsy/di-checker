import {
  analyzeDiText,
  type AnalysisSummary,
  type DiCategory,
  type DiFinding,
  type DiStatus,
} from "./di-analyzer.ts";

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
    for (let i = f.start; i < f.end; i++) occupied.add(i);
  }

  const wordRegex = /\b([A-Za-zÀ-ÿ]+(?:-[A-Za-zÀ-ÿ]+)?)\b/g;
  let match: RegExpExecArray | null;
  let extraIdx = 0;

  while ((match = wordRegex.exec(text)) !== null) {
    const start = match.index;
    const original = match[1];
    const end = start + original.length;

    let overlaps = false;
    for (let i = start; i < end; i++) {
      if (occupied.has(i)) {
        overlaps = true;
        break;
      }
    }
    if (overlaps) continue;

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

    // 3. Peluluhan imbuhan meN- / peN- (K-T-S-P)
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

    // 4. Kosakata tidak baku menurut EYD V & KBBI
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
