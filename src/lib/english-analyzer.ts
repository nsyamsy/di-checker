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

const GRAMMAR_PATTERNS: Array<{
  pattern: RegExp;
  getFix: (match: RegExpExecArray) => string;
  ruleLabel: string;
  reason: (orig: string, fix: string) => string;
  hint: string;
}> = [
  // Subject-verb agreement
  {
    pattern: /\b(he|she|it)\s+don't\b/gi,
    getFix: (m) => `${m[1]} doesn't`,
    ruleLabel: "Subject-Verb Agreement",
    reason: (_o, fix) => `Third-person singular subject takes "doesn't" (${fix}).`,
    hint: 'Use "doesn\'t" with he, she, or it.',
  },
  {
    pattern: /\b(I|you|we|they)\s+doesn't\b/gi,
    getFix: (m) => `${m[1]} don't`,
    ruleLabel: "Subject-Verb Agreement",
    reason: (_o, fix) => `Use "don't" instead of "doesn't" (${fix}).`,
    hint: 'Use "don\'t" with I, you, we, or they.',
  },
  {
    pattern: /\bI\s+(is|are)\b/g,
    getFix: () => "I am",
    ruleLabel: "Subject-Verb Agreement",
    reason: () => '"I" always pairs with "am" in the present tense.',
    hint: 'Replace with "I am".',
  },
  {
    pattern: /\b(he|she|it)\s+are\b/gi,
    getFix: (m) => `${m[1]} is`,
    ruleLabel: "Subject-Verb Agreement",
    reason: (_o, fix) => `Singular subject takes "is" (${fix}).`,
    hint: 'Use "is" with he, she, or it.',
  },
  {
    pattern: /\b(he|she|it)\s+were\b/gi,
    getFix: (m) => `${m[1]} was`,
    ruleLabel: "Subject-Verb Agreement",
    reason: (_o, fix) => `Singular subject takes "was" in past tense (${fix}).`,
    hint: 'Use "was" with he, she, or it.',
  },
  {
    pattern: /\b(we|they|you)\s+is\b/gi,
    getFix: (m) => `${m[1]} are`,
    ruleLabel: "Subject-Verb Agreement",
    reason: (_o, fix) => `Plural/you subject takes "are" (${fix}).`,
    hint: 'Use "are" with we, you, or they.',
  },
  {
    pattern: /\b(we|they|you)\s+was\b/gi,
    getFix: (m) => `${m[1]} were`,
    ruleLabel: "Subject-Verb Agreement",
    reason: (_o, fix) => `Plural/you subject takes "were" in past tense (${fix}).`,
    hint: 'Use "were" with we, you, or they.',
  },
  {
    pattern: /\b(he|she|it)\s+have\b/gi,
    getFix: (m) => `${m[1]} has`,
    ruleLabel: "Subject-Verb Agreement",
    reason: (_o, fix) => `Third-person singular takes "has" (${fix}).`,
    hint: 'Use "has" with he, she, or it.',
  },
  {
    pattern: /\b(there)\s+is\s+(many|several|two|three|four|five|lots of|a lot of)\b/gi,
    getFix: (m) => `${m[1]} are ${m[2]}`,
    ruleLabel: "Subject-Verb Agreement",
    reason: (_o, fix) => `Plural quantifier requires "there are" (${fix}).`,
    hint: 'Use "there are" before plural nouns.',
  },
  // Modal / Auxiliary + base verb
  {
    pattern: /\b(did|didn't)\s+(went|saw|came|ate|wrote|took|made|knew|gave)\b/gi,
    getFix: (m) => {
      const base: Record<string, string> = {
        went: "go", saw: "see", came: "come", ate: "eat",
        wrote: "write", took: "take", made: "make", knew: "know", gave: "give",
      };
      return `${m[1]} ${base[m[2].toLowerCase()] || m[2]}`;
    },
    ruleLabel: "Verb Tense (Base Form)",
    reason: (_o, fix) => `After "did/didn't", use the base verb form (${fix}).`,
    hint: 'Use base infinitive after did / didn\'t.',
  },
  {
    pattern: /\b(can|could|will|would|should|must|may|might)\s+to\s+([a-z]+)\b/gi,
    getFix: (m) => `${m[1]} ${m[2]}`,
    ruleLabel: "Modal Verb",
    reason: (_o, fix) => `Modal verbs are followed directly by the base verb without "to" (${fix}).`,
    hint: 'Remove "to" after modal verbs.',
  },
  {
    pattern: /\b(have|has|had)\s+(went|saw|did|wrote|ate|came|took|gave|broke|spoke)\b/gi,
    getFix: (m) => {
      const pp: Record<string, string> = {
        went: "gone", saw: "seen", did: "done", wrote: "written",
        ate: "eaten", came: "come", took: "taken", gave: "given",
        broke: "broken", spoke: "spoken",
      };
      return `${m[1]} ${pp[m[2].toLowerCase()] || m[2]}`;
    },
    ruleLabel: "Past Participle",
    reason: (_o, fix) => `Perfect tense requires the past participle form (${fix}).`,
    hint: 'Use V3 (past participle) after have/has/had.',
  },
  // Preposition grammar
  {
    pattern: /\binterested\s+on\b/gi,
    getFix: (m) => `${m[0].slice(0, 10)} in`,
    ruleLabel: "Preposition",
    reason: () => '"Interested" pairs with "in", not "on".',
    hint: 'Use "interested in".',
  },
  {
    pattern: /\bdepend\s+of\b/gi,
    getFix: (m) => `${m[0].slice(0, 6)} on`,
    ruleLabel: "Preposition",
    reason: () => '"Depend" pairs with "on", not "of".',
    hint: 'Use "depend on".',
  },
  {
    pattern: /\bmarried\s+with\b/gi,
    getFix: (m) => `${m[0].slice(0, 7)} to`,
    ruleLabel: "Preposition",
    reason: () => 'Use "married to" someone, not "married with".',
    hint: 'Use "married to".',
  },
  {
    pattern: /\b(listen|explain)\s+(me|him|her|us|them)\b/gi,
    getFix: (m) => `${m[1]} to ${m[2]}`,
    ruleLabel: "Preposition",
    reason: (orig, fix) => `"${orig.split(" ")[0]}" requires "to" before an indirect object (${fix}).`,
    hint: 'Insert "to" before the person.',
  },
  // Contractions & standalone lowercase 'i'
  {
    pattern: /\b(dont|cant|didnt|doesnt|wont|isnt|arent|wasnt|werent)\b/gi,
    getFix: (m) => {
      const map: Record<string, string> = {
        dont: "don't", cant: "can't", didnt: "didn't", doesnt: "doesn't",
        wont: "won't", isnt: "isn't", arent: "aren't", wasnt: "wasn't", werent: "weren't",
      };
      return preserveCase(m[1], map[m[1].toLowerCase()] || m[1]);
    },
    ruleLabel: "Contraction",
    reason: (_o, fix) => `Missing apostrophe in contraction (${fix}).`,
    hint: 'Add the apostrophe in negative contractions.',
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

  // 2b. Grammar patterns (subject-verb agreement, modals, tenses, prepositions, contractions)
  for (const rule of GRAMMAR_PATTERNS) {
    rule.pattern.lastIndex = 0;
    while ((m = rule.pattern.exec(text)) !== null) {
      const start = m.index;
      const original = m[0];
      const end = start + original.length;
      if (isRangeUsed(occupied, start, end)) continue;

      const suggestion = rule.getFix(m);
      findings.push({
        id: `en-${idx++}`,
        start,
        end,
        original,
        suggestion,
        status: "incorrect",
        category: "nonstandard",
        ruleLabel: rule.ruleLabel,
        reason: rule.reason(original, suggestion),
        testHint: rule.hint,
        lookupWord: suggestion.split(" ").pop()?.replace(/[^a-z']/gi, "") || original.toLowerCase(),
      });
      markRange(occupied, start, end);
    }
  }

  // Standalone lowercase "i" -> "I"
  const lowercaseIRegex = /\bi\b/g;
  while ((m = lowercaseIRegex.exec(text)) !== null) {
    const start = m.index;
    const end = start + 1;
    if (isRangeUsed(occupied, start, end)) continue;
    findings.push({
      id: `en-${idx++}`,
      start,
      end,
      original: "i",
      suggestion: "I",
      status: "incorrect",
      category: "nonstandard",
      ruleLabel: "Capitalization",
      reason: 'The personal pronoun "I" is always capitalized in English.',
      testHint: 'Replace lowercase "i" with "I".',
      lookupWord: "i",
    });
    markRange(occupied, start, end);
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
