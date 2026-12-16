import type { AnalysisSummary } from "./di-analyzer.ts";
import type { TextFinding } from "./indonesian-analyzer.ts";
import { suggestWordCorrection } from "./word-correction.ts";

export interface EnglishAnalysisResult {
  originalText: string;
  correctedText: string;
  findings: TextFinding[];
  summary: AnalysisSummary;
}

const TYPOS_MAP: Record<string, string> = {
  recieve: "receive",
  seperate: "separate",
  definately: "definitely",
  occured: "occurred",
  untill: "until",
  wich: "which",
  teh: "the",
  alot: "a lot",
  beleive: "believe",
  acheive: "achieve",
  accomodate: "accommodate",
  enviroment: "environment",
  goverment: "government",
  independant: "independent",
  neccessary: "necessary",
  occurence: "occurrence",
  publically: "publicly",
  tommorow: "tomorrow",
  wierd: "weird",
  grammer: "grammar",
  becuase: "because",
  becasue: "because",
  beacuse: "because",
  thier: "their",
  freind: "friend",
  buisness: "business",
  calender: "calendar",
  comming: "coming",
  commitee: "committee",
  completly: "completely",
  experiance: "experience",
  foriegn: "foreign",
  fourty: "forty",
  foward: "forward",
  guarentee: "guarantee",
  happend: "happened",
  immediatly: "immediately",
  intresting: "interesting",
  knowlege: "knowledge",
  maintainance: "maintenance",
  mispell: "misspell",
  ocassion: "occasion",
  paralel: "parallel",
  prefered: "preferred",
  profesional: "professional",
  realy: "really",
  reccomend: "recommend",
  refered: "referred",
  similiar: "similar",
  sincerly: "sincerely",
  succesful: "successful",
  suprise: "surprise",
  truely: "truly",
  unfortunatly: "unfortunately",
  usefull: "useful",
  writting: "writing",
};

const ENGLISH_COMMON_VOCAB = new Set([
  ...Object.values(TYPOS_MAP).filter((w) => !w.includes(" ")),
  "important", "different", "possible", "business", "document",
  "meeting", "project", "system", "people", "because", "through",
  "between", "example", "problem", "company", "service", "country",
  "program", "student", "question", "already", "without", "another",
  "however", "usually", "always", "before", "should", "would",
  "could", "please", "thank", "thanks", "morning", "evening",
  "message", "office", "report", "school", "family", "internet",
  "website", "computer", "language", "english", "schedule", "status",
  "hello", "apple", "outcome", "positive", "check", "update",
]);

const EN_INFLECTED = /(ing|ed|ly|ers|ies|tion|ment|ness)$/i;

const VALID_SPELLING_SET = new Set(
  Object.values(TYPOS_MAP).filter((w) => !w.includes(" "))
);

const UNCOUNTABLE_ERRORS: Record<string, string> = {
  informations: "information",
  advices: "advice",
  equipments: "equipment",
  furnitures: "furniture",
  childrens: "children",
  knowledges: "knowledge",
  feedbacks: "feedback",
};

const VALID_UNCOUNTABLE_SET = new Set(Object.values(UNCOUNTABLE_ERRORS));

const REDUNDANT_PHRASES: Array<{
  pattern: RegExp;
  fix: string;
  reason: string;
  hint: string;
}> = [
  {
    pattern: /\bdiscuss\s+about\b/gi,
    fix: "discuss",
    reason: '"Discuss" already means "talk about", so "about" is redundant.',
    hint: 'Use "discuss [topic]" directly without "about".',
  },
  {
    pattern: /\breturn\s+back\b/gi,
    fix: "return",
    reason: '"Return" already means "go/come back", so "back" is redundant.',
    hint: 'Use "return" instead of "return back".',
  },
  {
    pattern: /\brepeat\s+again\b/gi,
    fix: "repeat",
    reason: '"Repeat" already means "say or do again".',
    hint: 'Use "repeat" without "again".',
  },
  {
    pattern: /\brevert\s+back\b/gi,
    fix: "revert",
    reason: '"Revert" already means "go back to a previous state".',
    hint: 'Use "revert" instead of "revert back".',
  },
  {
    pattern: /\bcomprise\s+of\b/gi,
    fix: "comprise",
    reason: '"Comprise" means "consist of" and should not be followed by "of".',
    hint: 'Use "comprise" or "consist of".',
  },
  {
    pattern: /\bcope\s+up\s+with\b/gi,
    fix: "cope with",
    reason: 'The standard idiom is "cope with", not "cope up with".',
    hint: 'Remove "up" and use "cope with".',
  },
];

const CONTEXTUAL_GROUPS: Array<{
  words: string[];
  reason: string;
  hint: string;
}> = [
  {
    words: ["there", "their", "they're"],
    reason: 'Verify context: "there" (place), "their" (possessive), or "they\'re" (they are).',
    hint: 'Try replacing with "they are": if it fits, use "they\'re".',
  },
  {
    words: ["your", "you're"],
    reason: 'Verify context: "your" (possessive) vs "you\'re" (you are).',
    hint: 'Try replacing with "you are": if it fits, use "you\'re".',
  },
  {
    words: ["its", "it's"],
    reason: 'Verify context: "its" (possessive) vs "it\'s" (it is / it has).',
    hint: 'Try replacing with "it is": if it fits, use "it\'s".',
  },
  {
    words: ["then", "than"],
    reason: 'Verify context: "then" (time/sequence) vs "than" (comparison).',
    hint: 'Use "than" after comparatives like "better", "more", or "faster".',
  },
  {
    words: ["affect", "effect"],
    reason: 'Verify context: "affect" (usually a verb) vs "effect" (usually a noun).',
    hint: 'If you need an action verb, use "affect"; for a result, use "effect".',
  },
];

const VOWEL_SOUND_CONSONANT_EXCEPTIONS = /^(hour|honest|honor|honour|heir)/i;
const CONSONANT_SOUND_VOWEL_EXCEPTIONS = /^(uni|use|user|unit|uniform|euro|one)/i;

function preserveCase(original: string, target: string): string {
  const first = original[0];
  if (first && first === first.toUpperCase() && first !== first.toLowerCase()) {
    return target[0].toUpperCase() + target.slice(1);
  }
  return target;
}

function markRange(set: Set<number>, start: number, end: number) {
  for (let i = start; i < end; i++) set.add(i);
}

function isRangeUsed(set: Set<number>, start: number, end: number): boolean {
  for (let i = start; i < end; i++) {
    if (set.has(i)) return true;
  }
  return false;
}

/**
 * Analyzes English text for common grammar, preposition, article, spelling, and homophone issues.
 */
export function analyzeEnglishText(text: string): EnglishAnalysisResult {
  if (!text.trim()) {
    return {
      originalText: text,
      correctedText: text,
      findings: [],
      summary: { total: 0, correct: 0, incorrect: 0, ambiguous: 0 },
    };
  }

  const findings: TextFinding[] = [];
  const occupied = new Set<number>();
  let idx = 0;

  // 1. Preposition with days: "in Monday" -> "on Monday"
  const dayPrepRegex = /\b(in)\s+(Monday|Tuesday|Wednesday|Thursday|Friday|Saturday|Sunday)\b/gi;
  let m: RegExpExecArray | null;
  while ((m = dayPrepRegex.exec(text)) !== null) {
    const start = m.index;
    const original = m[0];
    const end = start + original.length;
    const suggestion = `${preserveCase(m[1], "on")} ${m[2]}`;
    findings.push({
      id: `en-${idx++}`,
      start,
      end,
      original,
      suggestion,
      status: "incorrect",
      category: "nonstandard",
      ruleLabel: "Preposition (on + day)",
      reason: `Days of the week take "on" rather than "in" (${suggestion}).`,
      testHint: `Rule: use "on" for specific days and dates.`,
      lookupWord: m[2].toLowerCase(),
    });
    markRange(occupied, start, end);
  }

  // 2. Redundant phrases ("discuss about", "return back", etc.)
  for (const rule of REDUNDANT_PHRASES) {
    rule.pattern.lastIndex = 0;
    while ((m = rule.pattern.exec(text)) !== null) {
      const start = m.index;
      const original = m[0];
      const end = start + original.length;
      if (isRangeUsed(occupied, start, end)) continue;

      const suggestion = preserveCase(original, rule.fix);
      findings.push({
        id: `en-${idx++}`,
        start,
        end,
        original,
        suggestion,
        status: "incorrect",
        category: "nonstandard",
        ruleLabel: "Redundancy",
        reason: rule.reason,
        testHint: rule.hint,
        lookupWord: rule.fix.split(" ")[0],
      });
      markRange(occupied, start, end);
    }
  }

  // 3. Article "a" vs "an"
  const articleRegex = /\b(a|an)\s+([A-Za-z]+)/gi;
  while ((m = articleRegex.exec(text)) !== null) {
    const start = m.index;
    const original = m[0];
    const end = start + original.length;
    if (isRangeUsed(occupied, start, end)) continue;

    const art = m[1].toLowerCase();
    const nextWord = m[2];
    const startsVowelLetter = /^[aeiou]/i.test(nextWord);
    const needsAn =
      (startsVowelLetter && !CONSONANT_SOUND_VOWEL_EXCEPTIONS.test(nextWord)) ||
      VOWEL_SOUND_CONSONANT_EXCEPTIONS.test(nextWord);

    if (art === "a" && needsAn) {
      const suggestion = `${preserveCase(m[1], "an")} ${nextWord}`;
      findings.push({
        id: `en-${idx++}`,
        start,
        end,
        original,
        suggestion,
        status: "incorrect",
        category: "nonstandard",
        ruleLabel: "Article (a / an)",
        reason: `"${nextWord}" begins with a vowel sound, so use "an" instead of "a".`,
        testHint: `Rule: "an" before vowel sounds (${suggestion}).`,
        lookupWord: nextWord.toLowerCase(),
      });
      markRange(occupied, start, end);
    } else if (art === "an" && !needsAn) {
      const suggestion = `${preserveCase(m[1], "a")} ${nextWord}`;
      findings.push({
        id: `en-${idx++}`,
        start,
        end,
        original,
        suggestion,
        status: "incorrect",
        category: "nonstandard",
        ruleLabel: "Article (a / an)",
        reason: `"${nextWord}" begins with a consonant sound, so use "a" instead of "an".`,
        testHint: `Rule: "a" before consonant sounds (${suggestion}).`,
        lookupWord: nextWord.toLowerCase(),
      });
      markRange(occupied, start, end);
    }
  }

  // 4. Single-word typos, uncountables, valid tracked words, and homophones
  const wordRegex = /\b([A-Za-z]+(?:'[A-Za-z]+)?)\b/g;
  while ((m = wordRegex.exec(text)) !== null) {
    const start = m.index;
    const original = m[1];
    const end = start + original.length;
    if (isRangeUsed(occupied, start, end)) continue;

    const lower = original.toLowerCase();

    if (TYPOS_MAP[lower]) {
      const suggestion = preserveCase(original, TYPOS_MAP[lower]);
      findings.push({
        id: `en-${idx++}`,
        start,
        end,
        original,
        suggestion,
        status: "incorrect",
        category: "nonstandard",
        ruleLabel: "Spelling",
        reason: `"${original}" is misspelled. The standard spelling is "${suggestion}".`,
        testHint: `Replace with "${suggestion}".`,
        lookupWord: TYPOS_MAP[lower].split(" ")[0],
      });
      continue;
    }

    if (UNCOUNTABLE_ERRORS[lower]) {
      const suggestion = preserveCase(original, UNCOUNTABLE_ERRORS[lower]);
      findings.push({
        id: `en-${idx++}`,
        start,
        end,
        original,
        suggestion,
        status: "incorrect",
        category: "nonstandard",
        ruleLabel: "Uncountable Noun",
        reason: `"${UNCOUNTABLE_ERRORS[lower]}" is uncountable/irregular in English and should be "${suggestion}".`,
        testHint: `Use "${suggestion}" without "-s".`,
        lookupWord: UNCOUNTABLE_ERRORS[lower],
      });
      continue;
    }

    const group = CONTEXTUAL_GROUPS.find((g) => g.words.includes(lower));
    if (group) {
      findings.push({
        id: `en-${idx++}`,
        start,
        end,
        original,
        suggestion: original,
        status: "ambiguous",
        category: "contextual",
        ruleLabel: "Word Choice",
        reason: group.reason,
        testHint: group.hint,
        lookupWord: lower.replace(/'[a-z]+$/, ""),
      });
      continue;
    }

    if (VALID_SPELLING_SET.has(lower) || VALID_UNCOUNTABLE_SET.has(lower)) {
      findings.push({
        id: `en-${idx++}`,
        start,
        end,
        original,
        suggestion: original,
        status: "correct",
        category: "nonstandard",
        ruleLabel: "Standard Spelling",
        reason: `"${original}" is spelled and used correctly.`,
        testHint: `Verified standard English form.`,
        lookupWord: lower,
      });
      continue;
    }

    // 5. Fuzzy word correction for typos not in explicit map
    const isCapitalizedMidSentence =
      start > 0 &&
      /^[A-Z]/.test(original) &&
      !/[.!?]\s+$/.test(text.slice(0, start));

    if (
      !isCapitalizedMidSentence &&
      !original.includes("'") &&
      !EN_INFLECTED.test(lower)
    ) {
      const fuzzy = suggestWordCorrection(original, ENGLISH_COMMON_VOCAB);
      if (fuzzy) {
        const suggestion = preserveCase(original, fuzzy);
        findings.push({
          id: `en-${idx++}`,
          start,
          end,
          original,
          suggestion,
          status: "incorrect",
          category: "nonstandard",
          ruleLabel: "Word Correction",
          reason: `"${original}" looks misspelled. Did you mean "${suggestion}"?`,
          testHint: `Suggested spelling correction: "${suggestion}".`,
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
