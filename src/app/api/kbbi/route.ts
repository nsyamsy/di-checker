import { NextRequest, NextResponse } from "next/server";

export interface KbbiLookupResponse {
  status: "found" | "not_found" | "rate_limited" | "unavailable";
  word: string;
  lemma: string | null;
  partOfSpeech: string[];
  definitions: string[];
  isNonStandard: boolean;
  kbbiUrl: string;
  message?: string;
}

const POS_LABELS: Record<string, string> = {
  n: "Nomina (Kata Benda)",
  v: "Verba (Kata Kerja)",
  a: "Adjektiva (Kata Sifat)",
  adv: "Adverbia (Kata Keterangan)",
  p: "Partikel",
  pron: "Pronomina (Kata Ganti)",
  num: "Numeralia (Kata Bilangan)",
};

function stripHtml(raw: string): string {
  return raw
    .replace(/<[^>]+>/g, " ")
    .replace(/&nbsp;/gi, " ")
    .replace(/&amp;/gi, "&")
    .replace(/&quot;/gi, '"')
    .replace(/&#39;/gi, "'")
    .replace(/\s+/g, " ")
    .trim();
}

function extractPosTags(htmlSnippet: string): string[] {
  const found = new Set<string>();
  const posRegex = /title="([^"]+)"[^>]*>\s*([a-z]{1,4})\s*<\/span>/gi;
  let match: RegExpExecArray | null;
  while ((match = posRegex.exec(htmlSnippet)) !== null) {
    const code = match[2].toLowerCase();
    if (POS_LABELS[code]) {
      found.add(POS_LABELS[code]);
    }
  }
  return Array.from(found);
}

/**
 * Proxy ringan ke KBBI Daring tanpa database, memanfaatkan Vercel CDN Cache-Control.
 */
export async function GET(request: NextRequest) {
  const rawWord = request.nextUrl.searchParams.get("kata") ?? "";
  const word = rawWord.trim().toLowerCase();

  if (!word || word.length > 60 || !/^[a-z\s-]+$/i.test(word)) {
    return NextResponse.json(
      { error: "Masukkan kata bahasa Indonesia yang valid (huruf, spasi, atau tanda hubung)." },
      { status: 400 }
    );
  }

  const kbbiUrl = `https://kbbi.kemendikdasmen.go.id/entri/${encodeURIComponent(word)}`;

  try {
    const res = await fetch(kbbiUrl, {
      headers: {
        "User-Agent": "CekBaku/1.0 (https://github.com/nsyamsy/di-checker)",
        Accept: "text/html,application/xhtml+xml",
      },
      signal: AbortSignal.timeout(6000),
    });

    if (res.status === 429) {
      const payload: KbbiLookupResponse = {
        status: "rate_limited",
        word,
        lemma: null,
        partOfSpeech: [],
        definitions: [],
        isNonStandard: false,
        kbbiUrl,
        message: "KBBI Daring sedang membatasi permintaan sementara. Buka tautan langsung di bawah.",
      };
      return NextResponse.json(payload, { status: 200 });
    }

    if (!res.ok) {
      const payload: KbbiLookupResponse = {
        status: res.status === 404 ? "not_found" : "unavailable",
        word,
        lemma: null,
        partOfSpeech: [],
        definitions: [],
        isNonStandard: false,
        kbbiUrl,
        message:
          res.status === 404
            ? `Entri "${word}" tidak ditemukan di KBBI Daring.`
            : "KBBI Daring sedang tidak dapat dijangkau.",
      };
      return NextResponse.json(payload, { status: 200 });
    }

    const html = await res.text();

    if (/Entri tidak ditemukan/i.test(html)) {
      const payload: KbbiLookupResponse = {
        status: "not_found",
        word,
        lemma: null,
        partOfSpeech: [],
        definitions: [],
        isNonStandard: false,
        kbbiUrl,
        message: `Entri "${word}" tidak ditemukan di KBBI Daring.`,
      };
      return NextResponse.json(payload, {
        status: 200,
        headers: {
          "Cache-Control": "public, s-maxage=3600, stale-while-revalidate=86400",
        },
      });
    }

    if (/batas pencarian|Silakan masuk/i.test(html) && !/<ol>|<ul class="adjusted-par">/i.test(html)) {
      const payload: KbbiLookupResponse = {
        status: "rate_limited",
        word,
        lemma: null,
        partOfSpeech: [],
        definitions: [],
        isNonStandard: false,
        kbbiUrl,
        message: "Batas pencarian harian KBBI Daring tercapai. Silakan buka langsung halaman KBBI.",
      };
      return NextResponse.json(payload, { status: 200 });
    }

    const h2Match = html.match(/<h2[^>]*>([\s\S]*?)<\/h2>/i);
    const lemma = h2Match
      ? stripHtml(h2Match[1].replace(/<sup[^>]*>[\s\S]*?<\/sup>/gi, ""))
      : word;

    const listMatch =
      html.match(/<ol[^>]*>([\s\S]*?)<\/ol>/i) ||
      html.match(/<ul[^>]*class="[^"]*adjusted-par[^"]*"[^>]*>([\s\S]*?)<\/ul>/i);

    const definitions: string[] = [];
    if (listMatch) {
      const liRegex = /<li[^>]*>([\s\S]*?)<\/li>/gi;
      let liMatch: RegExpExecArray | null;
      while ((liMatch = liRegex.exec(listMatch[1])) !== null && definitions.length < 3) {
        const cleaned = stripHtml(liMatch[1]);
        if (cleaned) definitions.push(cleaned);
      }
    }

    const partOfSpeech = extractPosTags(listMatch ? listMatch[1] : html);
    const isNonStandard = /bentuk tidak baku/i.test(html);

    const payload: KbbiLookupResponse = {
      status: definitions.length > 0 || h2Match ? "found" : "not_found",
      word,
      lemma,
      partOfSpeech,
      definitions,
      isNonStandard,
      kbbiUrl,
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
      kbbiUrl,
      message: "Koneksi ke KBBI Daring timeout atau gagal. Gunakan tautan langsung di bawah.",
    };
    return NextResponse.json(payload, { status: 200 });
  }
}
