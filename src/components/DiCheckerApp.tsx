"use client";

import React, { useEffect, useMemo, useState, useSyncExternalStore } from "react";
import { type DiStatus } from "@/lib/di-analyzer";
import {
  analyzeIndonesianText,
  type TextFinding,
} from "@/lib/indonesian-analyzer";
import { analyzeEnglishText } from "@/lib/english-analyzer";
import {
  analyzeAiSlopText,
  type AiDensityLevel,
  type AnalyzerLang,
} from "@/lib/ai-slop-analyzer";
import { ENGLISH_PRESETS, SAMPLE_PRESETS } from "@/lib/examples";
import type { KbbiLookupResponse } from "@/app/api/kbbi/route";
import type {
  GrammarCheckResponse,
  RemoteGrammarMatch,
} from "@/app/api/grammar/route";
import {
  AlertCircleIcon,
  BookOpenIcon,
  CekBakuLogo,
  CheckCircleIcon,
  CheckDoubleIcon,
  CheckIcon,
  CloseIcon,
  CopyIcon,
  ExternalLinkIcon,
  HelpCircleIcon,
  MoonIcon,
  ScanTextIcon,
  SearchIcon,
  SunIcon,
  TrashIcon,
} from "@/components/Icons";

type FindingStatus = DiStatus | "ai";
type FilterTab = "all" | FindingStatus;
type ThemeMode = "light" | "dark";

interface DisplayFinding {
  id: string;
  start: number;
  end: number;
  original: string;
  suggestion: string;
  status: FindingStatus;
  ruleLabel: string;
  reason: string;
  testHint: string;
  lookupWord: string;
}

const STATUS_BADGE: Record<
  FindingStatus,
  { label: string; badgeClass: string; highlightClass: string }
> = {
  incorrect: {
    label: "Salah",
    badgeClass:
      "bg-red-100 text-red-900 border-red-300 dark:bg-red-950/70 dark:text-red-200 dark:border-red-800",
    highlightClass:
      "bg-red-100 text-red-950 border-b-2 border-red-600 hover:bg-red-200 dark:bg-red-950/80 dark:text-red-100 dark:border-red-400 dark:hover:bg-red-900/80",
  },
  ambiguous: {
    label: "Kontekstual",
    badgeClass:
      "bg-amber-100 text-amber-900 border-amber-300 dark:bg-amber-950/70 dark:text-amber-200 dark:border-amber-800",
    highlightClass:
      "bg-amber-100 text-amber-950 border-b-2 border-amber-600 hover:bg-amber-200 dark:bg-amber-950/80 dark:text-amber-100 dark:border-amber-400 dark:hover:bg-amber-900/80",
  },
  correct: {
    label: "Tepat",
    badgeClass:
      "bg-emerald-100 text-emerald-900 border-emerald-300 dark:bg-emerald-950/70 dark:text-emerald-200 dark:border-emerald-800",
    highlightClass:
      "bg-emerald-100/80 text-emerald-950 border-b-2 border-emerald-600 hover:bg-emerald-200/80 dark:bg-emerald-950/80 dark:text-emerald-100 dark:border-emerald-400 dark:hover:bg-emerald-900/80",
  },
  ai: {
    label: "Indikasi AI",
    badgeClass:
      "bg-sky-100 text-sky-900 border-sky-300 dark:bg-sky-950/70 dark:text-sky-200 dark:border-sky-800",
    highlightClass:
      "bg-sky-100 text-sky-950 border-b-2 border-sky-600 hover:bg-sky-200 dark:bg-sky-950/80 dark:text-sky-100 dark:border-sky-400 dark:hover:bg-sky-900/80",
  },
};

function StatusIcon({ status }: { status: FindingStatus }) {
  if (status === "incorrect") return <AlertCircleIcon className="h-3.5 w-3.5 shrink-0" />;
  if (status === "ambiguous") return <HelpCircleIcon className="h-3.5 w-3.5 shrink-0" />;
  if (status === "ai") return <SearchIcon className="h-3.5 w-3.5 shrink-0" />;
  return <CheckCircleIcon className="h-3.5 w-3.5 shrink-0" />;
}

const AI_DENSITY_STYLE: Record<AiDensityLevel, string> = {
  Rendah:
    "border-emerald-200 bg-emerald-50 text-emerald-900 dark:border-emerald-900 dark:bg-emerald-950/40 dark:text-emerald-200",
  Sedang:
    "border-amber-200 bg-amber-50 text-amber-900 dark:border-amber-900 dark:bg-amber-950/40 dark:text-amber-200",
  Tinggi:
    "border-sky-200 bg-sky-50 text-sky-900 dark:border-sky-900 dark:bg-sky-950/40 dark:text-sky-200",
};

const THEME_EVENT = "cekbaku-theme-change";

function subscribeTheme(callback: () => void) {
  window.addEventListener("storage", callback);
  window.addEventListener(THEME_EVENT, callback);
  return () => {
    window.removeEventListener("storage", callback);
    window.removeEventListener(THEME_EVENT, callback);
  };
}

function getThemeSnapshot(): ThemeMode {
  const saved = window.localStorage.getItem("cekbaku-theme");
  if (saved === "dark" || saved === "light") return saved;
  return window.matchMedia("(prefers-color-scheme: dark)").matches
    ? "dark"
    : "light";
}

function getThemeServerSnapshot(): ThemeMode {
  return "light";
}

export default function DiCheckerApp() {
  const [lang, setLang] = useState<AnalyzerLang>("id");
  const [text, setText] = useState<string>(SAMPLE_PRESETS[0].text);
  const [activePresetId, setActivePresetId] = useState<string | null>(
    SAMPLE_PRESETS[0].id
  );
  const [filter, setFilter] = useState<FilterTab>("all");
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);
  const [appliedNotice, setAppliedNotice] = useState<string | null>(null);
  const [showGuide, setShowGuide] = useState(false);
  const [checkAiSlop, setCheckAiSlop] = useState(false);

  // State pencarian KBBI Daring (tanpa database)
  const [kbbiQuery, setKbbiQuery] = useState("");
  const [kbbiLoading, setKbbiLoading] = useState(false);
  const [kbbiResult, setKbbiResult] = useState<KbbiLookupResponse | null>(null);
  const [kbbiError, setKbbiError] = useState<string | null>(null);

  // State deep grammar check (LanguageTool) untuk mode English
  const [remoteGrammar, setRemoteGrammar] = useState<RemoteGrammarMatch[]>([]);
  const [grammarLoading, setGrammarLoading] = useState(false);
  const [grammarStatus, setGrammarStatus] = useState<"idle" | "ok" | "unavailable">("idle");

  const theme = useSyncExternalStore(
    subscribeTheme,
    getThemeSnapshot,
    getThemeServerSnapshot
  );

  useEffect(() => {
    document.documentElement.classList.toggle("dark", theme === "dark");
  }, [theme]);

  const toggleTheme = () => {
    const next: ThemeMode = theme === "dark" ? "light" : "dark";
    window.localStorage.setItem("cekbaku-theme", next);
    window.dispatchEvent(new Event(THEME_EVENT));
  };

  const isEn = lang === "en";
  const presets = isEn ? ENGLISH_PRESETS : SAMPLE_PRESETS;

  const handleSwitchLang = (nextLang: AnalyzerLang) => {
    if (nextLang === lang) return;
    const prevPresets = lang === "en" ? ENGLISH_PRESETS : SAMPLE_PRESETS;
    const nextPresets = nextLang === "en" ? ENGLISH_PRESETS : SAMPLE_PRESETS;
    const isUsingPreset =
      !text.trim() || prevPresets.some((p) => p.text === text);

    setLang(nextLang);
    if (isUsingPreset) {
      setText(nextPresets[0].text);
      setActivePresetId(nextPresets[0].id);
    } else {
      setActivePresetId(null);
    }
    setSelectedId(null);
    setFilter("all");
    setKbbiQuery("");
    setKbbiResult(null);
    setKbbiError(null);
  };

  useEffect(() => {
    if (!isEn || !text.trim()) {
      return;
    }

    const controller = new AbortController();
    const timer = window.setTimeout(async () => {
      setGrammarLoading(true);
      try {
        const res = await fetch("/api/grammar", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ text }),
          signal: controller.signal,
        });
        if (!res.ok) {
          setRemoteGrammar([]);
          setGrammarStatus("unavailable");
        } else {
          const data = (await res.json()) as GrammarCheckResponse;
          setRemoteGrammar(data.matches ?? []);
          setGrammarStatus(data.status);
        }
      } catch (err) {
        if ((err as Error).name !== "AbortError") {
          setRemoteGrammar([]);
          setGrammarStatus("unavailable");
        }
      } finally {
        if (!controller.signal.aborted) {
          setGrammarLoading(false);
        }
      }
    }, 500);

    return () => {
      window.clearTimeout(timer);
      controller.abort();
    };
  }, [isEn, text]);

  const activeRemoteGrammar = useMemo(
    () => (isEn && text.trim() ? remoteGrammar : []),
    [isEn, remoteGrammar, text]
  );
  const activeGrammarLoading = isEn && Boolean(text.trim()) && grammarLoading;
  const activeGrammarStatus = isEn && text.trim() ? grammarStatus : "idle";

  const analysis = useMemo(
    () => (isEn ? analyzeEnglishText(text) : analyzeIndonesianText(text)),
    [isEn, text]
  );
  const aiAnalysis = useMemo(
    () => (checkAiSlop ? analyzeAiSlopText(text, lang) : null),
    [checkAiSlop, lang, text]
  );

  const combinedFindings = useMemo<DisplayFinding[]>(() => {
    const base: DisplayFinding[] = analysis.findings.map((f: TextFinding) => ({
      id: f.id,
      start: f.start,
      end: f.end,
      original: f.original,
      suggestion: f.suggestion,
      status: f.status,
      ruleLabel: f.ruleLabel,
      reason: f.reason,
      testHint: f.testHint,
      lookupWord: f.lookupWord,
    }));

    const occupied = new Set<number>();
    const mark = (s: number, e: number) => {
      for (let i = s; i < e; i++) occupied.add(i);
    };
    const isUsed = (s: number, e: number) => {
      for (let i = s; i < e; i++) {
        if (occupied.has(i)) return true;
      }
      return false;
    };

    for (const item of base) {
      mark(item.start, item.end);
    }

    if (isEn && activeRemoteGrammar.length > 0) {
      activeRemoteGrammar.forEach((gm, idx) => {
        if (!isUsed(gm.start, gm.end)) {
          base.push({
            id: `lt-${idx}`,
            start: gm.start,
            end: gm.end,
            original: gm.original,
            suggestion: gm.suggestion,
            status: "incorrect",
            ruleLabel: gm.ruleLabel,
            reason: gm.reason,
            testHint: gm.testHint,
            lookupWord:
              gm.suggestion.split(/\s+/).pop()?.replace(/[^a-z']/gi, "") ||
              gm.original.toLowerCase(),
          });
          mark(gm.start, gm.end);
        }
      });
    }

    if (aiAnalysis && aiAnalysis.findings.length > 0) {
      for (const aiItem of aiAnalysis.findings) {
        if (!isUsed(aiItem.start, aiItem.end)) {
          base.push({
            ...aiItem,
            status: "ai",
          });
          mark(aiItem.start, aiItem.end);
        }
      }
    }

    return base.sort((a, b) => a.start - b.start);
  }, [analysis.findings, aiAnalysis, isEn, activeRemoteGrammar]);

  const incorrectCount = useMemo(
    () => combinedFindings.filter((f) => f.status === "incorrect").length,
    [combinedFindings]
  );
  const ambiguousCount = useMemo(
    () => combinedFindings.filter((f) => f.status === "ambiguous").length,
    [combinedFindings]
  );
  const correctCount = useMemo(
    () => combinedFindings.filter((f) => f.status === "correct").length,
    [combinedFindings]
  );
  const fullCorrectedText = useMemo(() => {
    if (!text) return text;
    let out = "";
    let cursor = 0;
    for (const item of combinedFindings) {
      if (item.start < cursor) continue;
      out += text.slice(cursor, item.start);
      out += item.status === "incorrect" ? item.suggestion : item.original;
      cursor = item.end;
    }
    out += text.slice(cursor);
    return out;
  }, [combinedFindings, text]);

  const aiCount = useMemo(
    () => combinedFindings.filter((f) => f.status === "ai").length,
    [combinedFindings]
  );

  const filteredFindings = useMemo(() => {
    if (filter === "all") return combinedFindings;
    return combinedFindings.filter((item) => item.status === filter);
  }, [combinedFindings, filter]);

  const wordCount = useMemo(() => {
    const trimmed = text.trim();
    return trimmed ? trimmed.split(/\s+/).length : 0;
  }, [text]);

  const handleApplyAll = () => {
    if (incorrectCount === 0) return;
    const count = incorrectCount;
    setText(fullCorrectedText);
    setSelectedId(null);
    setAppliedNotice(
      isEn ? `Applied ${count} fix(es).` : `${count} perbaikan diterapkan.`
    );
    setTimeout(() => setAppliedNotice(null), 3000);
  };

  const handleReplaceSingle = (finding: DisplayFinding, replacement: string) => {
    const updated =
      text.slice(0, finding.start) + replacement + text.slice(finding.end);
    setText(updated);
    setSelectedId(null);
    setAppliedNotice(`"${finding.original}" diubah menjadi "${replacement}".`);
    setTimeout(() => setAppliedNotice(null), 3000);
  };

  const handleCopyCorrected = async () => {
    try {
      await navigator.clipboard.writeText(fullCorrectedText);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      setAppliedNotice(
        isEn ? "Failed to copy to clipboard." : "Gagal menyalin ke papan klip."
      );
      setTimeout(() => setAppliedNotice(null), 2500);
    }
  };

  const handleSelectFinding = (id: string) => {
    setSelectedId(id);
    const el = document.getElementById(`finding-card-${id}`);
    if (el) {
      el.scrollIntoView({ behavior: "smooth", block: "nearest" });
    }
  };

  const lookupKbbi = async (wordToSearch: string) => {
    const clean = wordToSearch.trim().toLowerCase();
    if (!clean) {
      setKbbiError(
        isEn
          ? "Enter an English word to look up."
          : "Masukkan kata yang ingin diperiksa di KBBI."
      );
      setKbbiResult(null);
      return;
    }

    setKbbiQuery(clean);
    setKbbiLoading(true);
    setKbbiError(null);

    try {
      const endpoint = isEn
        ? `/api/dictionary?word=${encodeURIComponent(clean)}`
        : `/api/kbbi?kata=${encodeURIComponent(clean)}`;
      const res = await fetch(endpoint);
      const data = await res.json();
      if (!res.ok) {
        setKbbiError(data.error || (isEn ? "Invalid request." : "Permintaan tidak valid."));
        setKbbiResult(null);
      } else {
        setKbbiResult(data as KbbiLookupResponse);
      }
    } catch {
      setKbbiError(
        isEn
          ? "Failed to connect to the dictionary service."
          : "Gagal terhubung ke layanan pemeriksa KBBI."
      );
      setKbbiResult(null);
    } finally {
      setKbbiLoading(false);
    }
  };

  const handleKbbiSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    void lookupKbbi(kbbiQuery);
  };

  const focusClass =
    "focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-stone-900 dark:focus-visible:outline-stone-100";

  const renderHighlightedText = () => {
    if (!text.trim()) {
      return (
        <p className="text-sm text-stone-500 dark:text-stone-400 italic">
          Pratinjau sorotan akan muncul di sini setelah Anda mengetik atau menempelkan teks.
        </p>
      );
    }

    if (combinedFindings.length === 0) {
      return (
        <p className="whitespace-pre-wrap leading-relaxed text-stone-800 dark:text-stone-200">
          {text}
        </p>
      );
    }

    const segments: React.ReactNode[] = [];
    let cursor = 0;

    for (const item of combinedFindings) {
      if (item.start < cursor) continue;
      if (item.start > cursor) {
        segments.push(
          <span key={`plain-${cursor}`}>{text.slice(cursor, item.start)}</span>
        );
      }

      const style = STATUS_BADGE[item.status];
      const isSelected = selectedId === item.id;

      segments.push(
        <button
          key={item.id}
          type="button"
          onClick={() => handleSelectFinding(item.id)}
          className={`inline rounded px-1 py-0.5 font-mono text-[0.92em] transition-colors ${focusClass} ${
            style.highlightClass
          } ${isSelected ? "ring-2 ring-stone-900 dark:ring-stone-100" : ""}`}
          title={`${style.label}: ${item.ruleLabel}`}
        >
          {item.original}
        </button>
      );
      cursor = item.end;
    }

    if (cursor < text.length) {
      segments.push(<span key={`plain-end`}>{text.slice(cursor)}</span>);
    }

    return (
      <div className="whitespace-pre-wrap leading-relaxed text-stone-800 dark:text-stone-200 text-[15px]">
        {segments}
      </div>
    );
  };

  return (
    <div className="min-h-screen flex flex-col">
      <header className="border-b border-stone-200 bg-white dark:border-stone-800 dark:bg-stone-950">
        <div className="mx-auto flex w-full max-w-6xl flex-wrap items-center justify-between gap-2.5 px-4 py-3.5 sm:px-6 sm:py-4">
          <div className="flex items-center gap-2.5">
            <CekBakuLogo className="h-9 w-9 shrink-0" />
            <h1 className="text-xl font-bold tracking-tight text-stone-900 dark:text-stone-100">
              CekBaku
            </h1>
          </div>

          <nav
            aria-label="Navigasi utama"
            className="flex w-full flex-wrap items-center justify-between gap-1.5 sm:w-auto sm:justify-end sm:gap-2"
          >
            <button
              type="button"
              role="switch"
              aria-checked={isEn}
              aria-label={
                isEn
                  ? "Ganti bahasa pemeriksaan ke Indonesia (ID)"
                  : "Switch checking language to English (EN)"
              }
              title={
                isEn
                  ? "Mode English aktif (klik untuk Indonesia)"
                  : "Mode Indonesia aktif (klik untuk English)"
              }
              onClick={() => handleSwitchLang(isEn ? "id" : "en")}
              className={`inline-flex min-h-[44px] items-center gap-2 rounded-md border border-stone-300 bg-white px-2.5 py-1.5 text-xs font-bold tracking-wide transition-colors hover:bg-stone-100 dark:border-stone-700 dark:bg-stone-900 dark:hover:bg-stone-800 ${focusClass}`}
            >
              <span
                className={
                  !isEn
                    ? "text-stone-900 dark:text-white"
                    : "text-stone-400 dark:text-stone-500"
                }
              >
                ID
              </span>
              <span
                aria-hidden="true"
                className={`relative inline-flex h-5 w-9 shrink-0 items-center rounded-full transition-colors duration-200 ${
                  isEn
                    ? "bg-sky-600 dark:bg-sky-500"
                    : "bg-emerald-600 dark:bg-emerald-500"
                }`}
              >
                <span
                  className={`inline-block h-3.5 w-3.5 rounded-full bg-white shadow-xs transition-transform duration-200 ${
                    isEn ? "translate-x-[18px]" : "translate-x-[3px]"
                  }`}
                />
              </span>
              <span
                className={
                  isEn
                    ? "text-stone-900 dark:text-white"
                    : "text-stone-400 dark:text-stone-500"
                }
              >
                EN
              </span>
            </button>

            <button
              type="button"
              role="switch"
              aria-checked={checkAiSlop}
              aria-label="Deteksi indikasi tulisan AI"
              title={
                checkAiSlop
                  ? "Nonaktifkan Cek AI"
                  : "Aktifkan Cek AI"
              }
              onClick={() => {
                setCheckAiSlop((prev) => {
                  const next = !prev;
                  if (!next && filter === "ai") setFilter("all");
                  return next;
                });
              }}
              className={`inline-flex min-h-[44px] items-center gap-1.5 rounded-md border px-2.5 py-2 text-xs sm:px-3 sm:text-sm font-medium transition-colors ${focusClass} ${
                checkAiSlop
                  ? "border-sky-700 bg-sky-700 text-white dark:border-sky-500 dark:bg-sky-600 dark:text-white"
                  : "border-stone-300 bg-white text-stone-800 hover:bg-stone-100 dark:border-stone-700 dark:bg-stone-900 dark:text-stone-200 dark:hover:bg-stone-800"
              }`}
            >
              <ScanTextIcon className="h-4 w-4 shrink-0" />
              <span>Cek AI</span>
            </button>

            <button
              type="button"
              onClick={toggleTheme}
              aria-pressed={theme === "dark"}
              aria-label={
                theme === "dark" ? "Aktifkan mode terang" : "Aktifkan mode gelap"
              }
              title={
                theme === "dark" ? "Aktifkan mode terang" : "Aktifkan mode gelap"
              }
              className={`inline-flex min-h-[44px] min-w-[44px] items-center justify-center rounded-md border border-stone-300 bg-white text-stone-800 hover:bg-stone-100 dark:border-stone-700 dark:bg-stone-900 dark:text-stone-200 dark:hover:bg-stone-800 ${focusClass}`}
            >
              {theme === "dark" ? (
                <SunIcon className="h-5 w-5" />
              ) : (
                <MoonIcon className="h-5 w-5" />
              )}
            </button>

            <button
              type="button"
              onClick={() => setShowGuide((prev) => !prev)}
              aria-expanded={showGuide}
              aria-controls="panduan-eyd"
              className={`inline-flex min-h-[44px] items-center gap-2 rounded-md border border-stone-300 bg-white px-3 py-2 text-sm font-medium text-stone-800 hover:bg-stone-100 sm:px-4 dark:border-stone-700 dark:bg-stone-900 dark:text-stone-200 dark:hover:bg-stone-800 ${focusClass}`}
            >
              {showGuide ? (
                <CloseIcon className="h-4 w-4 shrink-0" />
              ) : (
                <BookOpenIcon className="h-4 w-4 shrink-0" />
              )}
              <span className="sm:hidden">{showGuide ? (isEn ? "Close" : "Tutup") : (isEn ? "Guide" : "Panduan")}</span>
              <span className="hidden sm:inline">
                {showGuide
                  ? isEn
                    ? "Close Guide"
                    : "Tutup Panduan EYD V"
                  : isEn
                    ? "Grammar Guide"
                    : "Panduan Singkat EYD V"}
              </span>
            </button>
          </nav>
        </div>
      </header>

      <main className="mx-auto w-full max-w-6xl flex-1 px-4 py-5 sm:px-6 sm:py-6">
        {showGuide && (
          <section
            id="panduan-eyd"
            aria-label="Panduan singkat penulisan sesuai EYD V"
            className="mb-5 rounded-lg border border-stone-200 bg-white p-4 shadow-xs sm:mb-6 sm:p-5 dark:border-stone-800 dark:bg-stone-900"
          >
            <h2 className="text-base font-bold text-stone-900 dark:text-stone-100">
              {isEn ? "Quick English Grammar & Spelling Guide" : "Panduan Ringkas Kaidah EYD V"}
            </h2>
            {isEn ? (
              <div className="mt-3 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
                <div className="rounded-md border border-stone-200 bg-stone-50 p-3.5 dark:border-stone-800 dark:bg-stone-950">
                  <h3 className="text-sm font-semibold text-stone-900 dark:text-stone-100">
                    1. Articles (a / an)
                  </h3>
                  <p className="mt-1.5 text-sm text-stone-700 dark:text-stone-300">
                    Use <code className="font-mono">an</code> before vowel sounds and{" "}
                    <code className="font-mono">a</code> before consonant sounds.
                  </p>
                  <p className="mt-2 font-mono text-xs text-emerald-800 dark:text-emerald-300">
                    an apple, an hour, a university
                  </p>
                </div>
                <div className="rounded-md border border-stone-200 bg-stone-50 p-3.5 dark:border-stone-800 dark:bg-stone-950">
                  <h3 className="text-sm font-semibold text-stone-900 dark:text-stone-100">
                    2. Prepositions &amp; Redundancy
                  </h3>
                  <p className="mt-1.5 text-sm text-stone-700 dark:text-stone-300">
                    Days use <code className="font-mono">on</code>. Avoid redundant pairs.
                  </p>
                  <p className="mt-2 font-mono text-xs text-emerald-800 dark:text-emerald-300">
                    on Monday, discuss, return
                  </p>
                </div>
                <div className="rounded-md border border-stone-200 bg-stone-50 p-3.5 dark:border-stone-800 dark:bg-stone-950">
                  <h3 className="text-sm font-semibold text-stone-900 dark:text-stone-100">
                    3. Uncountable Nouns
                  </h3>
                  <p className="mt-1.5 text-sm text-stone-700 dark:text-stone-300">
                    Uncountable nouns do not take a plural <code className="font-mono">-s</code>.
                  </p>
                  <p className="mt-2 font-mono text-xs text-emerald-800 dark:text-emerald-300">
                    information, advice, equipment
                  </p>
                </div>
                <div className="rounded-md border border-stone-200 bg-stone-50 p-3.5 dark:border-stone-800 dark:bg-stone-950">
                  <h3 className="text-sm font-semibold text-stone-900 dark:text-stone-100">
                    4. Word Choice
                  </h3>
                  <p className="mt-1.5 text-sm text-stone-700 dark:text-stone-300">
                    Check homophones carefully in context.
                  </p>
                  <p className="mt-2 font-mono text-xs text-amber-800 dark:text-amber-300">
                    their / there, affect / effect
                  </p>
                </div>
              </div>
            ) : (
              <div className="mt-3 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
                <div className="rounded-md border border-stone-200 bg-stone-50 p-3.5 dark:border-stone-800 dark:bg-stone-950">
                  <h3 className="text-sm font-semibold text-stone-900 dark:text-stone-100">
                    1. Kata Depan (Dipisah)
                  </h3>
                  <p className="mt-1.5 text-sm text-stone-700 dark:text-stone-300">
                    <code className="font-mono">di</code> dan{" "}
                    <code className="font-mono">ke</code> untuk tempat, arah, atau waktu ditulis terpisah.
                  </p>
                  <p className="mt-2 font-mono text-xs text-emerald-800 dark:text-emerald-300">
                    di rumah, ke Jakarta, di atas
                  </p>
                </div>

                <div className="rounded-md border border-stone-200 bg-stone-50 p-3.5 dark:border-stone-800 dark:bg-stone-950">
                  <h3 className="text-sm font-semibold text-stone-900 dark:text-stone-100">
                    2. Awalan Pasif (Digabung)
                  </h3>
                  <p className="mt-1.5 text-sm text-stone-700 dark:text-stone-300">
                    Awalan <code className="font-mono">di-</code> pada kata kerja pasif (uji: ubah ke{" "}
                    <code className="font-mono">me-</code>) ditulis serangkai.
                  </p>
                  <p className="mt-2 font-mono text-xs text-emerald-800 dark:text-emerald-300">
                    dimakan, disimpan, diperiksa
                  </p>
                </div>

                <div className="rounded-md border border-stone-200 bg-stone-50 p-3.5 dark:border-stone-800 dark:bg-stone-950">
                  <h3 className="text-sm font-semibold text-stone-900 dark:text-stone-100">
                    3. Peluluhan K-T-S-P
                  </h3>
                  <p className="mt-1.5 text-sm text-stone-700 dark:text-stone-300">
                    Kata dasar berawalan k/t/s/p + vokal luluh saat bertemu{" "}
                    <code className="font-mono">meN-</code> atau{" "}
                    <code className="font-mono">peN-</code>.
                  </p>
                  <p className="mt-2 font-mono text-xs text-emerald-800 dark:text-emerald-300">
                    memengaruhi, menyukseskan
                  </p>
                </div>

                <div className="rounded-md border border-stone-200 bg-stone-50 p-3.5 dark:border-stone-800 dark:bg-stone-950">
                  <h3 className="text-sm font-semibold text-stone-900 dark:text-stone-100">
                    4. Kata Baku &amp; Konteks
                  </h3>
                  <p className="mt-1.5 text-sm text-stone-700 dark:text-stone-300">
                    Gunakan ejaan baku KBBI dan perhatikan kata kontekstual seperti{" "}
                    <code className="font-mono">di balik</code> vs{" "}
                    <code className="font-mono">dibalik</code>.
                  </p>
                  <p className="mt-2 font-mono text-xs text-amber-800 dark:text-amber-300">
                    analisis, risiko, izin, praktik
                  </p>
                </div>
              </div>
            )}
          </section>
        )}

        {/* Bar contoh teks */}
        <section aria-label="Contoh teks uji" className="mb-4 sm:mb-5">
          <div className="flex flex-wrap items-center gap-2">
            {presets.map((preset) => {
              const isActive = activePresetId === preset.id;
              return (
                <button
                  key={preset.id}
                  type="button"
                  aria-pressed={isActive}
                  onClick={() => {
                    setText(preset.text);
                    setActivePresetId(preset.id);
                    if (preset.id === "gaya-ai" || preset.id === "en-ai") {
                      setCheckAiSlop(true);
                    }
                    setSelectedId(null);
                    setFilter("all");
                  }}
                  className={`min-h-[44px] rounded-md border px-3 py-2 text-xs sm:text-sm font-medium transition-colors ${focusClass} ${
                    isActive
                      ? "border-stone-900 bg-stone-900 text-white dark:border-stone-100 dark:bg-stone-100 dark:text-stone-900"
                      : "border-stone-300 bg-white text-stone-700 hover:bg-stone-100 dark:border-stone-700 dark:bg-stone-900 dark:text-stone-200 dark:hover:bg-stone-800"
                  }`}
                  title={preset.description}
                >
                  {preset.label}
                </button>
              );
            })}
          </div>
        </section>

        <div className="grid gap-5 lg:grid-cols-12 lg:gap-6">
          {/* Kolom kiri: Editor, Pratinjau & Pencarian KBBI */}
          <section className="space-y-4 sm:space-y-5 lg:col-span-7" aria-label="Area input, pratinjau, dan KBBI">
            <div className="rounded-lg border border-stone-200 bg-white p-4 shadow-xs sm:p-5 dark:border-stone-800 dark:bg-stone-900">
              <div className="mb-2 flex items-center justify-between gap-2">
                <label
                  htmlFor="teks-input"
                  className="text-sm font-semibold text-stone-900 dark:text-stone-100"
                >
                  Tulis atau tempel teks Anda
                </label>
                <span className="font-mono text-xs text-stone-500 dark:text-stone-400">
                  {wordCount} kata · {text.length} kar
                </span>
              </div>

              <textarea
                id="teks-input"
                rows={6}
                value={text}
                onChange={(e) => {
                  setText(e.target.value);
                  setActivePresetId(null);
                  setSelectedId(null);
                }}
                placeholder="Contoh: Analisa resiko sudah di simpan diruang arsip dan mempengaruhi aktifitas tim."
                className="w-full rounded-md border border-stone-300 bg-stone-50 p-3 text-base leading-relaxed text-stone-900 placeholder:text-stone-400 focus:border-stone-900 focus:bg-white focus:outline-none sm:text-[15px] dark:border-stone-700 dark:bg-stone-950 dark:text-stone-100 dark:placeholder:text-stone-500 dark:focus:border-stone-300 dark:focus:bg-stone-950"
              />

              <div className="mt-3 flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={handleApplyAll}
                  disabled={incorrectCount === 0}
                  className={`inline-flex min-h-[44px] flex-1 items-center justify-center gap-2 rounded-md bg-stone-900 px-3.5 py-2 text-sm font-semibold text-white hover:bg-stone-800 disabled:bg-stone-300 disabled:text-stone-600 sm:flex-none sm:px-4 dark:bg-stone-100 dark:text-stone-900 dark:hover:bg-stone-200 dark:disabled:bg-stone-800 dark:disabled:text-stone-500 ${focusClass}`}
                >
                  <CheckDoubleIcon className="h-4 w-4 shrink-0" />
                  <span>
                    {isEn
                      ? `Fix All (${incorrectCount})`
                      : `Perbaiki Semua (${incorrectCount})`}
                  </span>
                </button>

                <button
                  type="button"
                  onClick={handleCopyCorrected}
                  disabled={!text.trim()}
                  aria-label={
                    copied
                      ? isEn
                        ? "Copied corrected text"
                        : "Teks hasil tersalin"
                      : isEn
                        ? "Copy corrected text"
                        : "Salin teks hasil"
                  }
                  className={`inline-flex min-h-[44px] items-center justify-center gap-2 rounded-md border border-stone-300 bg-white px-3.5 py-2 text-sm font-medium text-stone-800 hover:bg-stone-100 disabled:opacity-50 dark:border-stone-700 dark:bg-stone-900 dark:text-stone-200 dark:hover:bg-stone-800 ${focusClass}`}
                >
                  {copied ? (
                    <CheckIcon className="h-4 w-4 shrink-0 text-emerald-700 dark:text-emerald-400" />
                  ) : (
                    <CopyIcon className="h-4 w-4 shrink-0" />
                  )}
                  <span>
                    {copied
                      ? isEn
                        ? "Copied"
                        : "Tersalin"
                      : isEn
                        ? "Copy"
                        : "Salin"}
                  </span>
                </button>

                <button
                  type="button"
                  onClick={() => {
                    setText("");
                    setActivePresetId(null);
                    setSelectedId(null);
                  }}
                  disabled={!text}
                  aria-label="Bersihkan teks"
                  title="Bersihkan teks"
                  className={`inline-flex min-h-[44px] min-w-[44px] items-center justify-center rounded-md border border-stone-200 bg-stone-100 text-stone-700 hover:bg-stone-200 disabled:opacity-50 dark:border-stone-800 dark:bg-stone-800 dark:text-stone-200 dark:hover:bg-stone-700 ${focusClass}`}
                >
                  <TrashIcon className="h-4 w-4" />
                </button>
              </div>

              {appliedNotice && (
                <p
                  role="status"
                  className="mt-2.5 text-sm font-medium text-emerald-800 dark:text-emerald-300"
                >
                  {appliedNotice}
                </p>
              )}
            </div>

            <div className="rounded-lg border border-stone-200 bg-white p-4 shadow-xs sm:p-5 dark:border-stone-800 dark:bg-stone-900">
              <div className="mb-3 flex flex-wrap items-center justify-between gap-2 border-b border-stone-100 pb-2.5 dark:border-stone-800">
                <div className="flex items-center gap-2">
                  <h2 className="text-sm font-semibold text-stone-900 dark:text-stone-100">
                    {isEn ? "Interactive Highlight Preview" : "Pratinjau Sorotan Interaktif"}
                  </h2>
                  {activeGrammarLoading && (
                    <span className="font-mono text-[11px] text-stone-500 dark:text-stone-400">
                      Checking grammar...
                    </span>
                  )}
                </div>
                <div className="flex flex-wrap items-center gap-3 text-xs text-stone-600 dark:text-stone-400">
                  <span className="inline-flex items-center gap-1 text-red-700 dark:text-red-300">
                    <AlertCircleIcon className="h-3.5 w-3.5" />
                    {isEn ? "Error" : "Salah"}
                  </span>
                  <span className="inline-flex items-center gap-1 text-amber-700 dark:text-amber-300">
                    <HelpCircleIcon className="h-3.5 w-3.5" />
                    {isEn ? "Context" : "Konteks"}
                  </span>
                  <span className="inline-flex items-center gap-1 text-emerald-700 dark:text-emerald-300">
                    <CheckCircleIcon className="h-3.5 w-3.5" />
                    {isEn ? "Correct" : "Tepat"}
                  </span>
                  {checkAiSlop && (
                    <span className="inline-flex items-center gap-1 text-sky-700 dark:text-sky-300">
                      <SearchIcon className="h-3.5 w-3.5" />
                      {isEn ? "AI Cue" : "Indikasi AI"}
                    </span>
                  )}
                </div>
              </div>
              {renderHighlightedText()}

              {incorrectCount > 0 && fullCorrectedText !== text && (
                <div className="mt-4 rounded-md border border-emerald-200 bg-emerald-50/70 p-3.5 dark:border-emerald-900 dark:bg-emerald-950/30">
                  <div className="mb-1.5 flex items-center justify-between gap-2">
                    <span className="text-xs font-semibold uppercase tracking-wider text-emerald-900 dark:text-emerald-200">
                      {isEn ? "Suggested Sentence" : "Saran Perbaikan Kalimat"}
                    </span>
                    {activeGrammarStatus === "unavailable" && (
                      <span className="text-[11px] text-stone-500 dark:text-stone-400">
                        Offline grammar rules active
                      </span>
                    )}
                  </div>
                  <p className="whitespace-pre-wrap text-sm leading-relaxed text-stone-900 dark:text-stone-100">
                    {fullCorrectedText}
                  </p>
                </div>
              )}
            </div>

            {/* Pencarian langsung ke KBBI Daring (tanpa database) */}
            <div
              id="panel-kbbi"
              className="rounded-lg border border-stone-200 bg-white p-4 shadow-xs sm:p-5 dark:border-stone-800 dark:bg-stone-900"
            >
              <h2 className="text-sm font-semibold text-stone-900 dark:text-stone-100">
                {isEn ? "English Dictionary" : "Cek Kata di KBBI Daring"}
              </h2>

              <form onSubmit={handleKbbiSubmit} className="mt-3 flex flex-wrap gap-2">
                <label htmlFor="kbbi-input" className="sr-only">
                  {isEn ? "Word to look up in English dictionary" : "Kata yang ingin dicek di KBBI"}
                </label>
                <div className="relative min-w-0 flex-1">
                  <input
                    id="kbbi-input"
                    type="text"
                    value={kbbiQuery}
                    onChange={(e) => setKbbiQuery(e.target.value)}
                    placeholder={
                      isEn
                        ? "Type one word, e.g. receive or affect"
                        : "Ketik satu kata, mis. analisis atau memengaruhi"
                    }
                    className="min-h-[44px] w-full rounded-md border border-stone-300 bg-stone-50 pl-3 pr-10 text-sm text-stone-900 placeholder:text-stone-400 focus:border-stone-900 focus:bg-white focus:outline-none dark:border-stone-700 dark:bg-stone-950 dark:text-stone-100 dark:placeholder:text-stone-500 dark:focus:border-stone-300 dark:focus:bg-stone-950"
                  />
                  {kbbiQuery && (
                    <button
                      type="button"
                      onClick={() => {
                        setKbbiQuery("");
                        setKbbiResult(null);
                        setKbbiError(null);
                      }}
                      aria-label="Hapus kata pencarian KBBI"
                      title="Hapus kata"
                      className={`absolute right-1.5 top-1/2 inline-flex h-8 w-8 -translate-y-1/2 items-center justify-center rounded text-stone-500 hover:bg-stone-200 hover:text-stone-800 dark:text-stone-400 dark:hover:bg-stone-800 dark:hover:text-stone-100 ${focusClass}`}
                    >
                      <CloseIcon className="h-4 w-4" />
                    </button>
                  )}
                </div>
                <button
                  type="submit"
                  disabled={kbbiLoading}
                  className={`inline-flex min-h-[44px] items-center justify-center gap-2 rounded-md bg-stone-900 px-4 py-2 text-sm font-semibold text-white hover:bg-stone-800 disabled:opacity-60 dark:bg-stone-100 dark:text-stone-900 dark:hover:bg-stone-200 ${focusClass}`}
                >
                  <SearchIcon className="h-4 w-4 shrink-0" />
                  <span>
                    {kbbiLoading
                      ? isEn
                        ? "Searching..."
                        : "Mencari..."
                      : isEn
                        ? "Look Up"
                        : "Cek KBBI"}
                  </span>
                </button>
              </form>

              {kbbiError && (
                <p
                  role="alert"
                  className="mt-3 rounded-md border border-red-200 bg-red-50 p-3 text-sm text-red-900 dark:border-red-900 dark:bg-red-950/40 dark:text-red-200"
                >
                  {kbbiError}
                </p>
              )}

              {kbbiResult && (
                <div className="mt-3 rounded-md border border-stone-200 bg-stone-50 p-3.5 dark:border-stone-800 dark:bg-stone-950">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="font-mono text-sm font-bold text-stone-900 dark:text-stone-100">
                        {kbbiResult.lemma || kbbiResult.word}
                      </span>
                      {kbbiResult.isNonStandard && (
                        <span className="rounded border border-amber-300 bg-amber-100 px-2 py-0.5 text-xs font-medium text-amber-900 dark:border-amber-800 dark:bg-amber-950 dark:text-amber-200">
                          Bentuk tidak baku
                        </span>
                      )}
                      {kbbiResult.partOfSpeech.map((pos) => (
                        <span
                          key={pos}
                          className="rounded border border-stone-300 bg-white px-2 py-0.5 text-xs font-medium text-stone-700 dark:border-stone-700 dark:bg-stone-900 dark:text-stone-300"
                        >
                          {pos}
                        </span>
                      ))}
                    </div>
                    <a
                      href={kbbiResult.kbbiUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className={`inline-flex min-h-[44px] items-center gap-1 text-xs font-semibold text-stone-800 underline hover:text-stone-950 dark:text-stone-200 dark:hover:text-white ${focusClass}`}
                    >
                      <span>{isEn ? "Open Cambridge" : "Buka KBBI Daring"}</span>
                      <ExternalLinkIcon className="h-3.5 w-3.5" />
                    </a>
                  </div>

                  {kbbiResult.status === "found" && kbbiResult.definitions.length > 0 ? (
                    <ol className="mt-2 list-decimal space-y-1 pl-5 text-sm text-stone-700 dark:text-stone-300">
                      {kbbiResult.definitions.map((def, idx) => (
                        <li key={idx}>{def}</li>
                      ))}
                    </ol>
                  ) : (
                    <p className="mt-2 text-sm text-stone-600 dark:text-stone-400">
                      {kbbiResult.message || `Entri "${kbbiResult.word}" tidak ditemukan.`}
                    </p>
                  )}
                </div>
              )}
            </div>
          </section>

          {/* Kolom kanan: Ringkasan & Daftar Temuan */}
          <section className="lg:col-span-5" aria-label="Hasil analisis dan temuan">
            <div className="rounded-lg border border-stone-200 bg-white p-4 shadow-xs sm:p-5 dark:border-stone-800 dark:bg-stone-900">
              <h2 className="text-sm font-semibold text-stone-900 dark:text-stone-100">
                {isEn ? "Analysis Results" : "Hasil Pemeriksaan"}
              </h2>

              <div className="mt-3 grid grid-cols-3 gap-2">
                <div className="rounded-md border border-red-200 bg-red-50 p-2.5 sm:p-3 dark:border-red-900 dark:bg-red-950/40">
                  <div className="flex items-center justify-between gap-1 text-red-900 dark:text-red-200">
                    <span className="font-mono text-lg sm:text-xl font-bold">
                      {incorrectCount}
                    </span>
                    <AlertCircleIcon className="h-4 w-4 shrink-0" />
                  </div>
                  <div className="mt-0.5 text-[11px] sm:text-xs font-medium text-red-800 dark:text-red-300">
                    {isEn ? "Errors" : "Salah"}
                  </div>
                </div>
                <div className="rounded-md border border-amber-200 bg-amber-50 p-2.5 sm:p-3 dark:border-amber-900 dark:bg-amber-950/40">
                  <div className="flex items-center justify-between gap-1 text-amber-900 dark:text-amber-200">
                    <span className="font-mono text-lg sm:text-xl font-bold">
                      {ambiguousCount}
                    </span>
                    <HelpCircleIcon className="h-4 w-4 shrink-0" />
                  </div>
                  <div className="mt-0.5 text-[11px] sm:text-xs font-medium text-amber-800 dark:text-amber-300">
                    {isEn ? "Context" : "Konteks"}
                  </div>
                </div>
                <div className="rounded-md border border-emerald-200 bg-emerald-50 p-2.5 sm:p-3 dark:border-emerald-900 dark:bg-emerald-950/40">
                  <div className="flex items-center justify-between gap-1 text-emerald-900 dark:text-emerald-200">
                    <span className="font-mono text-lg sm:text-xl font-bold">
                      {correctCount}
                    </span>
                    <CheckCircleIcon className="h-4 w-4 shrink-0" />
                  </div>
                  <div className="mt-0.5 text-[11px] sm:text-xs font-medium text-emerald-800 dark:text-emerald-300">
                    {isEn ? "Correct" : "Tepat"}
                  </div>
                </div>
              </div>

              {checkAiSlop && aiAnalysis && text.trim() && (
                <div
                  className={`mt-3 flex items-center justify-between gap-2 rounded-md border px-3 py-2 text-xs font-medium ${
                    AI_DENSITY_STYLE[aiAnalysis.density]
                  }`}
                >
                  <span>Indikasi Tulisan AI: {aiAnalysis.density}</span>
                  <span className="font-mono">{aiCount} pola terdeteksi</span>
                </div>
              )}

              {/* Filter tab */}
              <div
                role="tablist"
                aria-label="Filter status temuan"
                className="mt-4 grid grid-cols-2 gap-1.5 border-b border-stone-200 pb-3 sm:flex sm:flex-wrap dark:border-stone-800"
              >
                {(
                  [
                    {
                      key: "all",
                      label: `${isEn ? "All" : "Semua"} (${combinedFindings.length})`,
                    },
                    {
                      key: "incorrect",
                      label: `${isEn ? "Errors" : "Salah"} (${incorrectCount})`,
                    },
                    {
                      key: "ambiguous",
                      label: `${isEn ? "Context" : "Konteks"} (${ambiguousCount})`,
                    },
                    {
                      key: "correct",
                      label: `${isEn ? "Correct" : "Tepat"} (${correctCount})`,
                    },
                    ...(checkAiSlop
                      ? [
                          {
                            key: "ai" as const,
                            label: `${isEn ? "AI Cue" : "Indikasi AI"} (${aiCount})`,
                          },
                        ]
                      : []),
                  ] as const
                ).map((tab) => {
                  const active = filter === tab.key;
                  return (
                    <button
                      key={tab.key}
                      type="button"
                      role="tab"
                      aria-selected={active}
                      onClick={() => setFilter(tab.key)}
                      className={`min-h-[44px] rounded-md px-3 py-1.5 text-xs font-semibold transition-colors ${focusClass} ${
                        active
                          ? "bg-stone-900 text-white dark:bg-stone-100 dark:text-stone-900"
                          : "bg-stone-100 text-stone-700 hover:bg-stone-200 dark:bg-stone-800 dark:text-stone-300 dark:hover:bg-stone-700"
                      }`}
                    >
                      {tab.label}
                    </button>
                  );
                })}
              </div>

              {/* Daftar temuan */}
              <div className="mt-4 space-y-3 lg:max-h-[640px] lg:overflow-y-auto lg:pr-1">
                {!text.trim() ? (
                  <div className="rounded-md border border-dashed border-stone-300 bg-stone-50 p-6 text-center text-sm text-stone-600 dark:border-stone-700 dark:bg-stone-950 dark:text-stone-400">
                    Tempel atau ketik kalimat bahasa Indonesia untuk mulai memeriksa ejaan dan imbuhan.
                  </div>
                ) : combinedFindings.length === 0 ? (
                  <div className="rounded-md border border-dashed border-stone-300 bg-stone-50 p-6 text-center text-sm text-stone-600 dark:border-stone-700 dark:bg-stone-950 dark:text-stone-400">
                    Tidak ditemukan pelanggaran aturan pada teks ini.
                  </div>
                ) : filteredFindings.length === 0 ? (
                  <div className="rounded-md border border-dashed border-stone-300 bg-stone-50 p-6 text-center text-sm text-stone-600 dark:border-stone-700 dark:bg-stone-950 dark:text-stone-400">
                    Tidak ada temuan pada kategori ini.
                  </div>
                ) : (
                  filteredFindings.map((item) => {
                    const style = STATUS_BADGE[item.status];
                    const isSelected = selectedId === item.id;
                    const splitVariant = item.original.includes(" ")
                      ? item.original
                      : `${item.original.slice(0, 2)} ${item.original.slice(2).toLowerCase()}`;
                    const joinedVariant = item.original.includes(" ")
                      ? item.original.replace(/\s+/, "")
                      : item.original;

                    return (
                      <article
                        key={item.id}
                        id={`finding-card-${item.id}`}
                        className={`rounded-md border p-3.5 transition-colors ${
                          isSelected
                            ? "border-stone-900 bg-stone-50 dark:border-stone-200 dark:bg-stone-800/60"
                            : "border-stone-200 bg-white dark:border-stone-800 dark:bg-stone-950"
                        }`}
                      >
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <div className="flex flex-wrap items-center gap-2">
                            <span className="font-mono text-sm font-semibold text-stone-900 dark:text-stone-100">
                              {item.original}
                            </span>
                            {item.status === "incorrect" && (
                              <>
                                <span className="text-xs text-stone-500 dark:text-stone-400">
                                  menjadi
                                </span>
                                <span className="rounded bg-emerald-100 px-1.5 py-0.5 font-mono text-sm font-semibold text-emerald-900 dark:bg-emerald-950 dark:text-emerald-200">
                                  {item.suggestion}
                                </span>
                              </>
                            )}
                          </div>
                          <span
                            className={`inline-flex items-center gap-1.5 rounded border px-2 py-0.5 text-xs font-medium ${style.badgeClass}`}
                          >
                            <StatusIcon status={item.status} />
                            {item.ruleLabel}
                          </span>
                        </div>

                        <p className="mt-2 text-sm text-stone-700 dark:text-stone-300">
                          {item.reason}
                        </p>
                        <p className="mt-1.5 font-mono text-xs text-stone-500 dark:text-stone-400">
                          {item.testHint}
                        </p>

                        <div className="mt-3 flex flex-wrap gap-2">
                          {item.status === "incorrect" && (
                            <button
                              type="button"
                              onClick={() =>
                                handleReplaceSingle(item, item.suggestion)
                              }
                              className={`inline-flex min-h-[44px] items-center gap-1.5 rounded border border-stone-300 bg-stone-900 px-3 py-1.5 text-xs font-semibold text-white hover:bg-stone-800 dark:border-stone-700 dark:bg-stone-100 dark:text-stone-900 dark:hover:bg-stone-200 ${focusClass}`}
                            >
                              <CheckIcon className="h-3.5 w-3.5 shrink-0" />
                              <span>Ubah ke &ldquo;{item.suggestion}&rdquo;</span>
                            </button>
                          )}

                          {item.status === "ambiguous" && !isEn && (
                            <>
                              <button
                                type="button"
                                onClick={() =>
                                  handleReplaceSingle(item, splitVariant)
                                }
                                disabled={item.original === splitVariant}
                                className={`min-h-[44px] rounded border border-stone-300 bg-white px-3 py-1.5 text-xs font-medium text-stone-800 hover:bg-stone-100 disabled:opacity-50 dark:border-stone-700 dark:bg-stone-900 dark:text-stone-200 dark:hover:bg-stone-800 ${focusClass}`}
                              >
                                Pisah ({splitVariant})
                              </button>
                              <button
                                type="button"
                                onClick={() =>
                                  handleReplaceSingle(item, joinedVariant)
                                }
                                disabled={item.original === joinedVariant}
                                className={`min-h-[44px] rounded border border-stone-300 bg-white px-3 py-1.5 text-xs font-medium text-stone-800 hover:bg-stone-100 disabled:opacity-50 dark:border-stone-700 dark:bg-stone-900 dark:text-stone-200 dark:hover:bg-stone-800 ${focusClass}`}
                              >
                                Gabung ({joinedVariant})
                              </button>
                            </>
                          )}

                          {item.status === "ai" && item.suggestion !== item.original && (
                            <button
                              type="button"
                              onClick={() =>
                                handleReplaceSingle(item, item.suggestion)
                              }
                              className={`inline-flex min-h-[44px] items-center gap-1.5 rounded border border-sky-700 bg-sky-700 px-3 py-1.5 text-xs font-semibold text-white hover:bg-sky-800 dark:border-sky-500 dark:bg-sky-600 dark:hover:bg-sky-700 ${focusClass}`}
                            >
                              <CheckIcon className="h-3.5 w-3.5 shrink-0" />
                              <span>
                                {item.suggestion
                                  ? `Ganti ke "${item.suggestion}"`
                                  : "Hapus frasa klise"}
                              </span>
                            </button>
                          )}

                          <button
                            type="button"
                            onClick={() => {
                              void lookupKbbi(item.lookupWord);
                              document
                                .getElementById("panel-kbbi")
                                ?.scrollIntoView({ behavior: "smooth", block: "nearest" });
                            }}
                            className={`inline-flex min-h-[44px] items-center gap-1.5 rounded border border-stone-300 bg-white px-3 py-1.5 text-xs font-medium text-stone-700 hover:bg-stone-100 dark:border-stone-700 dark:bg-stone-900 dark:text-stone-300 dark:hover:bg-stone-800 ${focusClass}`}
                          >
                            <SearchIcon className="h-3.5 w-3.5 shrink-0" />
                            <span>
                              {isEn ? "Dictionary" : "Cek KBBI"} ({item.lookupWord})
                            </span>
                          </button>
                        </div>
                      </article>
                    );
                  })
                )}
              </div>
            </div>
          </section>
        </div>
      </main>

      <footer className="border-t border-stone-200 bg-white py-4 dark:border-stone-800 dark:bg-stone-950">
        <div className="mx-auto flex w-full max-w-6xl items-center justify-between gap-2 px-4 text-xs text-stone-500 sm:px-6 dark:text-stone-400">
          <span>CekBaku · EYD V &amp; KBBI Daring</span>
        </div>
      </footer>
    </div>
  );
}
