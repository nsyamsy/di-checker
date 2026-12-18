import { NextRequest, NextResponse } from "next/server";

export interface RemoteGrammarMatch {
  start: number;
  end: number;
  original: string;
  suggestion: string;
  ruleLabel: string;
  reason: string;
  testHint: string;
}

export interface GrammarCheckResponse {
  status: "ok" | "unavailable";
  matches: RemoteGrammarMatch[];
}

interface LtMatch {
  offset: number;
  length: number;
  message: string;
  shortMessage?: string;
  replacements?: Array<{ value: string }>;
  rule?: {
    category?: { name?: string };
  };
}

interface LtApiResponse {
  matches?: LtMatch[];
}

/**
 * Deep English grammar checking via LanguageTool public API (no database, no API key).
 */
export async function POST(request: NextRequest) {
  try {
    const body = (await request.json()) as { text?: unknown };
    const text = typeof body?.text === "string" ? body.text : "";

    if (!text.trim() || text.length > 4000) {
      return NextResponse.json<GrammarCheckResponse>(
        { status: "ok", matches: [] },
        { status: 200 }
      );
    }

    const form = new URLSearchParams();
    form.set("text", text);
    form.set("language", "en-US");

    const res = await fetch("https://api.languagetool.org/v2/check", {
      method: "POST",
      headers: {
        "Content-Type": "application/x-www-form-urlencoded",
        Accept: "application/json",
      },
      body: form.toString(),
      signal: AbortSignal.timeout(6000),
    });

    if (!res.ok) {
      return NextResponse.json<GrammarCheckResponse>(
        { status: "unavailable", matches: [] },
        { status: 200 }
      );
    }

    const data = (await res.json()) as LtApiResponse;
    const matches: RemoteGrammarMatch[] = [];

    for (const m of data.matches ?? []) {
      const replacement = m.replacements?.[0]?.value;
      if (replacement === undefined || m.length <= 0) continue;
      const start = m.offset;
      const end = m.offset + m.length;
      const original = text.slice(start, end);
      if (!original || original === replacement) continue;

      const label =
        m.shortMessage?.trim() ||
        m.rule?.category?.name?.trim() ||
        "Grammar";

      matches.push({
        start,
        end,
        original,
        suggestion: replacement,
        ruleLabel: label,
        reason: m.message,
        testHint: `Grammar suggestion: "${original}" → "${replacement}"`,
      });
    }

    return NextResponse.json<GrammarCheckResponse>(
      { status: "ok", matches },
      { status: 200 }
    );
  } catch {
    return NextResponse.json<GrammarCheckResponse>(
      { status: "unavailable", matches: [] },
      { status: 200 }
    );
  }
}
