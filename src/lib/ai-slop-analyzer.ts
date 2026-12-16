import rulesId from "../data/ai-slop-rules.json" with { type: "json" };
import rulesEn from "../data/ai-slop-rules-en.json" with { type: "json" };

export type AnalyzerLang = "id" | "en";

export interface AiSlopFinding {
  id: string;
  start: number;
  end: number;
  original: string;
  suggestion: string;
  ruleLabel: string;
  reason: string;
  testHint: string;
  lookupWord: string;
}

export type AiDensityLevel = "Rendah" | "Sedang" | "Tinggi";

export interface AiSlopResult {
  findings: AiSlopFinding[];
  density: AiDensityLevel;
  wordCount: number;
}

function escapeRegex(str: string): string {
  return str.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

function preserveCase(original: string, target: string): string {
  if (!target) return "";
  const first = original[0];
  if (first && first === first.toUpperCase() && first !== first.toLowerCase()) {
    return target[0].toUpperCase() + target.slice(1);
  }
  return target;
}

/**
 * Menganalisis pola tulisan yang sering menjadi ciri "AI slop"
 * (tanda baca em dash, frasa klise, buzzword, pola triplet, dan daftar simetris).
 */
export function analyzeAiSlopText(
  text: string,
  lang: AnalyzerLang = "id"
): AiSlopResult {
  const trimmed = text.trim();
  if (!trimmed) {
    return { findings: [], density: "Rendah", wordCount: 0 };
  }

  const rulesData = lang === "en" ? rulesEn : rulesId;

  const wordCount = trimmed.split(/\s+/).length;
  const findings: AiSlopFinding[] = [];
  const occupied = new Set<number>();
  let idx = 0;

  const mark = (start: number, end: number) => {
    for (let i = start; i < end; i++) occupied.add(i);
  };
  const isUsed = (start: number, end: number) => {
    for (let i = start; i < end; i++) {
      if (occupied.has(i)) return true;
    }
    return false;
  };

  // 1. Em dash (—)
  const emDashRegex = /\s*—\s*/g;
  let m: RegExpExecArray | null;
  while ((m = emDashRegex.exec(text)) !== null) {
    const start = m.index;
    const end = start + m[0].length;
    findings.push({
      id: `ai-${idx++}`,
      start,
      end,
      original: m[0],
      suggestion: ", ",
      ruleLabel: "Em Dash (AI)",
      reason:
        "Penggunaan em dash (—) berulang sering menjadi ciri teks hasil AI; gunakan koma, titik, atau tanda kurung.",
      testHint: "Ganti em dash (—) dengan koma (,) atau pisahkan menjadi dua kalimat.",
      lookupWord: "koma",
    });
    mark(start, end);
  }

  // 2. Frasa klise dari ai-slop-rules.json
  for (const item of rulesData.cliches) {
    const regex = new RegExp(`\\b${escapeRegex(item.phrase)}\\b`, "gi");
    while ((m = regex.exec(text)) !== null) {
      const start = m.index;
      const end = start + m[0].length;
      if (isUsed(start, end)) continue;

      const suggestion = item.suggestion
        ? preserveCase(m[0], item.suggestion)
        : "";
      findings.push({
        id: `ai-${idx++}`,
        start,
        end,
        original: m[0],
        suggestion,
        ruleLabel: "Frasa Klise",
        reason: item.reason,
        testHint: suggestion
          ? `Pertimbangkan ganti dengan "${suggestion}" atau tulis lebih spesifik.`
          : "Pertimbangkan menghapus frasa pembuka ini agar kalimat lebih langsung.",
        lookupWord: m[0].split(/\s+/)[0].toLowerCase(),
      });
      mark(start, end);
    }
  }

  // 3. Buzzword dari ai-slop-rules.json
  for (const item of rulesData.buzzwords) {
    const regex = new RegExp(`\\b${escapeRegex(item.word)}\\b`, "gi");
    while ((m = regex.exec(text)) !== null) {
      const start = m.index;
      const end = start + m[0].length;
      if (isUsed(start, end)) continue;

      const suggestion = preserveCase(m[0], item.suggestion);
      findings.push({
        id: `ai-${idx++}`,
        start,
        end,
        original: m[0],
        suggestion,
        ruleLabel: "Kata Klise",
        reason: item.reason,
        testHint: `Ganti dengan kata yang lebih konkret, misalnya "${suggestion}".`,
        lookupWord: item.word.split(/[\s-]+/)[0].toLowerCase(),
      });
      mark(start, end);
    }
  }

  // 4. Pola tiga kata sifat/benda sekaligus ("cepat, aman, dan andal" / "fast, safe, and reliable")
  const tripletRegex =
    lang === "en"
      ? /\b([A-Za-z]+),\s+([A-Za-z]+),?\s+and\s+([A-Za-z]+)\b/gi
      : /\b([A-Za-zÀ-ÿ]+),\s+([A-Za-zÀ-ÿ]+),\s+dan\s+([A-Za-zÀ-ÿ]+)\b/gi;
  while ((m = tripletRegex.exec(text)) !== null) {
    const start = m.index;
    const end = start + m[0].length;
    if (isUsed(start, end)) continue;

    findings.push({
      id: `ai-${idx++}`,
      start,
      end,
      original: m[0],
      suggestion: m[0],
      ruleLabel: "Pola Tiga Kata",
      reason:
        "Pola tiga kata berurutan ('A, B, dan C') sangat sering dipakai AI; pastikan ketiganya benar-benar perlu dan bukan pengisi.",
      testHint: "Pilih 1–2 sifat yang paling spesifik atau beri contoh nyatanya.",
      lookupWord: m[1].toLowerCase(),
    });
    mark(start, end);
  }

  // 5. Pola daftar Markdown simetris ("- **Label**: penjelasan") jika >= 2 baris
  const boldBulletRegex = /^[ \t]*[-*]\s+\*\*([^*]{2,40})\*\*:/gm;
  const bulletMatches: Array<{ start: number; end: number; original: string; label: string }> = [];
  while ((m = boldBulletRegex.exec(text)) !== null) {
    bulletMatches.push({
      start: m.index,
      end: m.index + m[0].length,
      original: m[0],
      label: m[1],
    });
  }
  if (bulletMatches.length >= 2) {
    for (const bm of bulletMatches) {
      if (isUsed(bm.start, bm.end)) continue;
      findings.push({
        id: `ai-${idx++}`,
        start: bm.start,
        end: bm.end,
        original: bm.original,
        suggestion: bm.original,
        ruleLabel: "Format Daftar Kaku",
        reason:
          "Format daftar berulang '**Judul**: penjelasan' di banyak poin sekaligus merupakan ciri khas keluaran AI.",
        testHint: "Variasikan struktur paragraf atau gabungkan menjadi kalimat alami.",
        lookupWord: bm.label.split(/\s+/)[0].toLowerCase(),
      });
      mark(bm.start, bm.end);
    }
  }

  findings.sort((a, b) => a.start - b.start);

  const ratio = (findings.length / Math.max(wordCount, 1)) * 100;
  let density: AiDensityLevel = "Rendah";
  if (findings.length >= 4 || (findings.length >= 2 && ratio >= 8)) {
    density = "Tinggi";
  } else if (findings.length >= 2 || ratio >= 4) {
    density = "Sedang";
  }

  return {
    findings,
    density,
    wordCount,
  };
}
