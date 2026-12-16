/**
 * Menghitung jarak Damerau-Levenshtein (mendukung pertukaran dua huruf bersebelahan sebagai 1 langkah).
 */
export function damerauLevenshtein(a: string, b: string): number {
  const lenA = a.length;
  const lenB = b.length;
  if (Math.abs(lenA - lenB) > 2) return 99;

  const dp: number[][] = Array.from({ length: lenA + 1 }, () =>
    new Array<number>(lenB + 1).fill(0)
  );

  for (let i = 0; i <= lenA; i++) dp[i][0] = i;
  for (let j = 0; j <= lenB; j++) dp[0][j] = j;

  for (let i = 1; i <= lenA; i++) {
    for (let j = 1; j <= lenB; j++) {
      const cost = a[i - 1] === b[j - 1] ? 0 : 1;
      let val = Math.min(
        dp[i - 1][j] + 1,
        dp[i][j - 1] + 1,
        dp[i - 1][j - 1] + cost
      );
      if (
        i > 1 &&
        j > 1 &&
        a[i - 1] === b[j - 2] &&
        a[i - 2] === b[j - 1]
      ) {
        val = Math.min(val, dp[i - 2][j - 2] + cost);
      }
      dp[i][j] = val;
    }
  }

  return dp[lenA][lenB];
}

/**
 * Mencari koreksi salah ketik (typo) berdasarkan:
 * 1) Pengulangan 3+ huruf identik berturut-turut (mis. "helllo" -> "hello")
 * 2) Jarak Damerau-Levenshtein = 1 terhadap kosakata referensi
 */
export function suggestWordCorrection(
  word: string,
  vocabulary: Set<string>
): string | null {
  const lower = word.toLowerCase();
  if (lower.length < 4 || vocabulary.has(lower)) return null;

  // 1. Cek huruf berulang >= 3 kali (mis. "sekaranggg" / "helllo")
  if (/([a-z])\1{2,}/.test(lower)) {
    const singleCollapsed = lower.replace(/([a-z])\1{2,}/g, "$1");
    if (vocabulary.has(singleCollapsed)) return singleCollapsed;
    const doubleCollapsed = lower.replace(/([a-z])\1{2,}/g, "$1$1");
    if (vocabulary.has(doubleCollapsed)) return doubleCollapsed;
    return singleCollapsed;
  }

  // 2. Cek jarak edit 1 untuk kata minimal 5 huruf agar minim false positive
  if (lower.length < 5) return null;

  let bestMatch: string | null = null;
  let matchCount = 0;

  for (const candidate of vocabulary) {
    if (Math.abs(candidate.length - lower.length) > 1) continue;
    if (damerauLevenshtein(lower, candidate) === 1) {
      bestMatch = candidate;
      matchCount++;
      if (matchCount > 1) return null; // Ambigu: jangan tebak jika lebih dari 1 kandidat
    }
  }

  return matchCount === 1 ? bestMatch : null;
}
