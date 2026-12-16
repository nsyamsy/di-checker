import { NextRequest, NextResponse } from "next/server";
import type { KbbiLookupResponse } from "../kbbi/route";

interface FreeDictMeaning {
  partOfSpeech?: string;
  definitions?: Array<{ definition?: string }>;
}

interface FreeDictEntry {
  word?: string;
  meanings?: FreeDictMeaning[];
}

/**
 * English dictionary lookup via Free Dictionary API (no database, cached via Vercel CDN).
 */
export async function GET(request: NextRequest) {
  const rawWord = request.nextUrl.searchParams.get("word") ?? "";
  const word = rawWord.trim().toLowerCase();

  if (!word || word.length > 60 || !/^[a-z\s-]+$/i.test(word)) {
    return NextResponse.json(
      { error: "Enter a valid English word (letters, spaces, or hyphens)." },
      { status: 400 }
    );
  }

  const sourceUrl = `https://dictionary.cambridge.org/dictionary/english/${encodeURIComponent(word)}`;
  const apiUrl = `https://api.dictionaryapi.dev/api/v2/entries/en/${encodeURIComponent(word)}`;

  try {
    const res = await fetch(apiUrl, {
      headers: { Accept: "application/json" },
      signal: AbortSignal.timeout(6000),
    });

    if (res.status === 404) {
      const payload: KbbiLookupResponse = {
        status: "not_found",
        word,
        lemma: null,
        partOfSpeech: [],
        definitions: [],
        isNonStandard: false,
        kbbiUrl: sourceUrl,
        message: `No entry found for "${word}" in the English dictionary.`,
      };
      return NextResponse.json(payload, {
        status: 200,
        headers: {
          "Cache-Control": "public, s-maxage=3600, stale-while-revalidate=86400",
        },
      });
    }

    if (!res.ok) {
      const payload: KbbiLookupResponse = {
        status: "unavailable",
        word,
        lemma: null,
        partOfSpeech: [],
        definitions: [],
        isNonStandard: false,
        kbbiUrl: sourceUrl,
        message: "English dictionary service is temporarily unavailable.",
      };
      return NextResponse.json(payload, { status: 200 });
    }

    const entries = (await res.json()) as FreeDictEntry[];
    const first = entries[0];
    const partOfSpeech = Array.from(
      new Set(
        (first?.meanings ?? [])
          .map((m) => m.partOfSpeech)
          .filter((p): p is string => Boolean(p))
      )
    );

    const definitions: string[] = [];
    for (const meaning of first?.meanings ?? []) {
      for (const def of meaning.definitions ?? []) {
        if (def.definition && definitions.length < 3) {
          definitions.push(
            meaning.partOfSpeech
              ? `${meaning.partOfSpeech} — ${def.definition}`
              : def.definition
          );
        }
      }
    }

    const payload: KbbiLookupResponse = {
      status: definitions.length > 0 ? "found" : "not_found",
      word,
      lemma: first?.word || word,
      partOfSpeech,
      definitions,
      isNonStandard: false,
      kbbiUrl: sourceUrl,
    };

    return NextResponse.json(payload, {
      status: 200,
      headers: {
        "Cache-Control": "public, s-maxage=86400, stale-while-revalidate=604800",
      },
    });
  } catch {
    const payload: KbbiLookupResponse = {
      status: "unavailable",
      word,
      lemma: null,
      partOfSpeech: [],
      definitions: [],
      isNonStandard: false,
      kbbiUrl: sourceUrl,
      message: "Dictionary lookup timed out. Use the direct link.",
    };
    return NextResponse.json(payload, { status: 200 });
  }
}
