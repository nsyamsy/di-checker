"use client";

import React, { useEffect, useMemo, useState, useSyncExternalStore } from "react";
import {
  analyzeDiText,
  type DiFinding,
  type DiStatus,
} from "@/lib/di-analyzer";
import { SAMPLE_PRESETS } from "@/lib/examples";
import {
  AlertCircleIcon,
  BookOpenIcon,
  CekDiLogo,
  CheckCircleIcon,
  CheckDoubleIcon,
  CheckIcon,
  CloseIcon,
  CopyIcon,
  HelpCircleIcon,
  MoonIcon,
  SunIcon,
  TrashIcon,
} from "@/components/Icons";

type FilterTab = "all" | DiStatus;
type ThemeMode = "light" | "dark";

const STATUS_BADGE: Record<
  DiStatus,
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
};

function StatusIcon({ status }: { status: DiStatus }) {
  if (status === "incorrect") return <AlertCircleIcon className="h-3.5 w-3.5 shrink-0" />;
  if (status === "ambiguous") return <HelpCircleIcon className="h-3.5 w-3.5 shrink-0" />;
  return <CheckCircleIcon className="h-3.5 w-3.5 shrink-0" />;
}

const THEME_EVENT = "cekdi-theme-change";

function subscribeTheme(callback: () => void) {
  window.addEventListener("storage", callback);
  window.addEventListener(THEME_EVENT, callback);
  return () => {
    window.removeEventListener("storage", callback);
    window.removeEventListener(THEME_EVENT, callback);
  };
}

function getThemeSnapshot(): ThemeMode {
  const saved = window.localStorage.getItem("cekdi-theme");
  if (saved === "dark" || saved === "light") return saved;
  return window.matchMedia("(prefers-color-scheme: dark)").matches
    ? "dark"
    : "light";
}

function getThemeServerSnapshot(): ThemeMode {
  return "light";
}

export default function DiCheckerApp() {
  const [text, setText] = useState<string>(SAMPLE_PRESETS[0].text);
  const [filter, setFilter] = useState<FilterTab>("all");
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);
  const [appliedNotice, setAppliedNotice] = useState<string | null>(null);
  const [showGuide, setShowGuide] = useState(false);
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
    window.localStorage.setItem("cekdi-theme", next);
    window.dispatchEvent(new Event(THEME_EVENT));
  };

  const analysis = useMemo(() => analyzeDiText(text), [text]);

  const filteredFindings = useMemo(() => {
    if (filter === "all") return analysis.findings;
    return analysis.findings.filter((item) => item.status === filter);
  }, [analysis.findings, filter]);

  const wordCount = useMemo(() => {
    const trimmed = text.trim();
    return trimmed ? trimmed.split(/\s+/).length : 0;
  }, [text]);

  const handleApplyAll = () => {
    if (analysis.summary.incorrect === 0) return;
    const count = analysis.summary.incorrect;
    setText(analysis.correctedText);
    setSelectedId(null);
    setAppliedNotice(`${count} perbaikan diterapkan.`);
    setTimeout(() => setAppliedNotice(null), 3000);
  };

  const handleReplaceSingle = (finding: DiFinding, replacement: string) => {
    const updated =
      text.slice(0, finding.start) + replacement + text.slice(finding.end);
    setText(updated);
    setSelectedId(null);
    setAppliedNotice(`"${finding.original}" diubah menjadi "${replacement}".`);
    setTimeout(() => setAppliedNotice(null), 3000);
  };

  const handleCopyCorrected = async () => {
    try {
      await navigator.clipboard.writeText(analysis.correctedText);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      setAppliedNotice("Gagal menyalin ke papan klip.");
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

    if (analysis.findings.length === 0) {
      return (
        <p className="whitespace-pre-wrap leading-relaxed text-stone-800 dark:text-stone-200">
          {text}
        </p>
      );
    }

    const segments: React.ReactNode[] = [];
    let cursor = 0;

    for (const item of analysis.findings) {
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
        <div className="mx-auto flex w-full max-w-6xl items-start justify-between gap-3 px-4 py-3.5 sm:items-center sm:px-6 sm:py-4">
          <div className="min-w-0">
            <div className="flex items-center gap-2.5">
              <CekDiLogo className="h-9 w-9 shrink-0" />
              <h1 className="text-xl font-bold tracking-tight text-stone-900 dark:text-stone-100">
                CekDi
              </h1>
            </div>
            <p className="mt-1 text-xs sm:text-sm text-stone-600 dark:text-stone-400">
              Pemeriksa kata depan{" "}
              <code className="font-mono font-medium text-stone-800 dark:text-stone-200">
                di
              </code>{" "}
              (dipisah) &amp; awalan pasif{" "}
              <code className="font-mono font-medium text-stone-800 dark:text-stone-200">
                di-
              </code>{" "}
              (digabung) sesuai EYD V.
            </p>
          </div>

          <nav aria-label="Navigasi utama" className="flex shrink-0 items-center gap-2">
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
              <span className="sm:hidden">{showGuide ? "Tutup" : "Panduan"}</span>
              <span className="hidden sm:inline">
                {showGuide ? "Tutup Panduan EYD V" : "Panduan Singkat EYD V"}
              </span>
            </button>
          </nav>
        </div>
      </header>

      <main className="mx-auto w-full max-w-6xl flex-1 px-4 py-5 sm:px-6 sm:py-6">
        {showGuide && (
          <section
            id="panduan-eyd"
            aria-label="Panduan singkat penulisan di sesuai EYD V"
            className="mb-5 rounded-lg border border-stone-200 bg-white p-4 shadow-xs sm:mb-6 sm:p-5 dark:border-stone-800 dark:bg-stone-900"
          >
            <h2 className="text-base font-bold text-stone-900 dark:text-stone-100">
              Dua Uji Cepat Penulisan &ldquo;di&rdquo; Menurut EYD V
            </h2>
            <div className="mt-3 grid gap-3 sm:gap-4 md:grid-cols-3">
              <div className="rounded-md border border-stone-200 bg-stone-50 p-3.5 sm:p-4 dark:border-stone-800 dark:bg-stone-950">
                <h3 className="text-sm font-semibold text-stone-900 dark:text-stone-100">
                  1. Kata Depan (Dipisah)
                </h3>
                <p className="mt-1.5 text-sm text-stone-700 dark:text-stone-300">
                  Digunakan untuk tempat, arah, posisi, atau waktu. Uji dengan mengganti{" "}
                  <code className="font-mono">di</code> menjadi{" "}
                  <code className="font-mono">ke</code> atau{" "}
                  <code className="font-mono">dari</code>.
                </p>
                <p className="mt-2 font-mono text-xs text-emerald-800 dark:text-emerald-300">
                  Benar: di rumah, di atas, di sini, di Jakarta
                </p>
              </div>

              <div className="rounded-md border border-stone-200 bg-stone-50 p-3.5 sm:p-4 dark:border-stone-800 dark:bg-stone-950">
                <h3 className="text-sm font-semibold text-stone-900 dark:text-stone-100">
                  2. Awalan Pasif (Digabung)
                </h3>
                <p className="mt-1.5 text-sm text-stone-700 dark:text-stone-300">
                  Membentuk kata kerja pasif. Uji dengan mengubahnya menjadi bentuk aktif berawalan{" "}
                  <code className="font-mono">me-</code>.
                </p>
                <p className="mt-2 font-mono text-xs text-emerald-800 dark:text-emerald-300">
                  Benar: dimakan (memakan), ditulis (menulis)
                </p>
              </div>

              <div className="rounded-md border border-stone-200 bg-stone-50 p-3.5 sm:p-4 dark:border-stone-800 dark:bg-stone-950">
                <h3 className="text-sm font-semibold text-stone-900 dark:text-stone-100">
                  3. Kasus Kontekstual
                </h3>
                <p className="mt-1.5 text-sm text-stone-700 dark:text-stone-300">
                  Kata tertentu berubah makna bergantung kalimatnya. Periksa apakah ia merujuk benda/tempat atau tindakan.
                </p>
                <p className="mt-2 font-mono text-xs text-amber-800 dark:text-amber-300">
                  Contoh: di balik pintu vs kasur dibalik
                </p>
              </div>
            </div>
          </section>
        )}

        {/* Bar contoh teks: gulir horizontal rapi di mobile, wrap di desktop */}
        <section aria-label="Contoh teks uji" className="mb-4 sm:mb-5">
          <div className="flex items-center gap-2 overflow-x-auto pb-1 sm:flex-wrap sm:overflow-visible sm:pb-0">
            <span className="shrink-0 text-xs font-semibold uppercase tracking-wider text-stone-600 dark:text-stone-400">
              Contoh:
            </span>
            {SAMPLE_PRESETS.map((preset) => (
              <button
                key={preset.id}
                type="button"
                onClick={() => {
                  setText(preset.text);
                  setSelectedId(null);
                  setFilter("all");
                }}
                className={`min-h-[44px] shrink-0 rounded-md border border-stone-300 bg-white px-3 py-1.5 text-sm font-medium text-stone-700 hover:bg-stone-100 dark:border-stone-700 dark:bg-stone-900 dark:text-stone-200 dark:hover:bg-stone-800 ${focusClass}`}
                title={preset.description}
              >
                {preset.label}
              </button>
            ))}
          </div>
        </section>

        <div className="grid gap-5 lg:grid-cols-12 lg:gap-6">
          {/* Kolom kiri: Editor & Pratinjau */}
          <section className="space-y-4 sm:space-y-5 lg:col-span-7" aria-label="Area input dan pratinjau teks">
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
                  setSelectedId(null);
                }}
                placeholder="Contoh: Dokumen sudah di simpan diruang rapat dan akan diperiksa di Jakarta."
                className="w-full rounded-md border border-stone-300 bg-stone-50 p-3 text-base leading-relaxed text-stone-900 placeholder:text-stone-400 focus:border-stone-900 focus:bg-white focus:outline-none sm:text-[15px] dark:border-stone-700 dark:bg-stone-950 dark:text-stone-100 dark:placeholder:text-stone-500 dark:focus:border-stone-300 dark:focus:bg-stone-950"
              />

              <div className="mt-3 flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={handleApplyAll}
                  disabled={analysis.summary.incorrect === 0}
                  className={`inline-flex min-h-[44px] flex-1 items-center justify-center gap-2 rounded-md bg-stone-900 px-3.5 py-2 text-sm font-semibold text-white hover:bg-stone-800 disabled:bg-stone-300 disabled:text-stone-600 sm:flex-none sm:px-4 dark:bg-stone-100 dark:text-stone-900 dark:hover:bg-stone-200 dark:disabled:bg-stone-800 dark:disabled:text-stone-500 ${focusClass}`}
                >
                  <CheckDoubleIcon className="h-4 w-4 shrink-0" />
                  <span>Perbaiki Semua ({analysis.summary.incorrect})</span>
                </button>

                <button
                  type="button"
                  onClick={handleCopyCorrected}
                  disabled={!text.trim()}
                  aria-label={copied ? "Teks hasil tersalin" : "Salin teks hasil"}
                  className={`inline-flex min-h-[44px] items-center justify-center gap-2 rounded-md border border-stone-300 bg-white px-3.5 py-2 text-sm font-medium text-stone-800 hover:bg-stone-100 disabled:opacity-50 dark:border-stone-700 dark:bg-stone-900 dark:text-stone-200 dark:hover:bg-stone-800 ${focusClass}`}
                >
                  {copied ? (
                    <CheckIcon className="h-4 w-4 shrink-0 text-emerald-700 dark:text-emerald-400" />
                  ) : (
                    <CopyIcon className="h-4 w-4 shrink-0" />
                  )}
                  <span>{copied ? "Tersalin" : "Salin"}</span>
                </button>

                <button
                  type="button"
                  onClick={() => {
                    setText("");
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
                <h2 className="text-sm font-semibold text-stone-900 dark:text-stone-100">
                  Pratinjau Sorotan Interaktif
                </h2>
                <div className="flex flex-wrap items-center gap-3 text-xs text-stone-600 dark:text-stone-400">
                  <span className="inline-flex items-center gap-1 text-red-700 dark:text-red-300">
                    <AlertCircleIcon className="h-3.5 w-3.5" />
                    Salah
                  </span>
                  <span className="inline-flex items-center gap-1 text-amber-700 dark:text-amber-300">
                    <HelpCircleIcon className="h-3.5 w-3.5" />
                    Konteks
                  </span>
                  <span className="inline-flex items-center gap-1 text-emerald-700 dark:text-emerald-300">
                    <CheckCircleIcon className="h-3.5 w-3.5" />
                    Tepat
                  </span>
                </div>
              </div>
              {renderHighlightedText()}
            </div>
          </section>

          {/* Kolom kanan: Ringkasan & Daftar Temuan */}
          <section className="lg:col-span-5" aria-label="Hasil analisis dan temuan">
            <div className="rounded-lg border border-stone-200 bg-white p-4 shadow-xs sm:p-5 dark:border-stone-800 dark:bg-stone-900">
              <h2 className="text-sm font-semibold text-stone-900 dark:text-stone-100">
                Hasil Pemeriksaan
              </h2>

              <div className="mt-3 grid grid-cols-3 gap-2">
                <div className="rounded-md border border-red-200 bg-red-50 p-2.5 sm:p-3 dark:border-red-900 dark:bg-red-950/40">
                  <div className="flex items-center justify-between gap-1 text-red-900 dark:text-red-200">
                    <span className="font-mono text-lg sm:text-xl font-bold">
                      {analysis.summary.incorrect}
                    </span>
                    <AlertCircleIcon className="h-4 w-4 shrink-0" />
                  </div>
                  <div className="mt-0.5 text-[11px] sm:text-xs font-medium text-red-800 dark:text-red-300">
                    Salah
                  </div>
                </div>
                <div className="rounded-md border border-amber-200 bg-amber-50 p-2.5 sm:p-3 dark:border-amber-900 dark:bg-amber-950/40">
                  <div className="flex items-center justify-between gap-1 text-amber-900 dark:text-amber-200">
                    <span className="font-mono text-lg sm:text-xl font-bold">
                      {analysis.summary.ambiguous}
                    </span>
                    <HelpCircleIcon className="h-4 w-4 shrink-0" />
                  </div>
                  <div className="mt-0.5 text-[11px] sm:text-xs font-medium text-amber-800 dark:text-amber-300">
                    Konteks
                  </div>
                </div>
                <div className="rounded-md border border-emerald-200 bg-emerald-50 p-2.5 sm:p-3 dark:border-emerald-900 dark:bg-emerald-950/40">
                  <div className="flex items-center justify-between gap-1 text-emerald-900 dark:text-emerald-200">
                    <span className="font-mono text-lg sm:text-xl font-bold">
                      {analysis.summary.correct}
                    </span>
                    <CheckCircleIcon className="h-4 w-4 shrink-0" />
                  </div>
                  <div className="mt-0.5 text-[11px] sm:text-xs font-medium text-emerald-800 dark:text-emerald-300">
                    Tepat
                  </div>
                </div>
              </div>

              {/* Filter tab: 2x2 grid di mobile, wrap di sm+ */}
              <div
                role="tablist"
                aria-label="Filter status temuan"
                className="mt-4 grid grid-cols-2 gap-1.5 border-b border-stone-200 pb-3 sm:flex sm:flex-wrap dark:border-stone-800"
              >
                {(
                  [
                    { key: "all", label: `Semua (${analysis.summary.total})` },
                    {
                      key: "incorrect",
                      label: `Salah (${analysis.summary.incorrect})`,
                    },
                    {
                      key: "ambiguous",
                      label: `Konteks (${analysis.summary.ambiguous})`,
                    },
                    {
                      key: "correct",
                      label: `Tepat (${analysis.summary.correct})`,
                    },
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

              {/* Daftar temuan: gulir alami di mobile, scroll panel di desktop */}
              <div className="mt-4 space-y-3 lg:max-h-[540px] lg:overflow-y-auto lg:pr-1">
                {!text.trim() ? (
                  <div className="rounded-md border border-dashed border-stone-300 bg-stone-50 p-6 text-center text-sm text-stone-600 dark:border-stone-700 dark:bg-stone-950 dark:text-stone-400">
                    Tempel atau ketik kalimat bahasa Indonesia untuk mulai memeriksa penulisan{" "}
                    <code className="font-mono">di</code>.
                  </div>
                ) : analysis.findings.length === 0 ? (
                  <div className="rounded-md border border-dashed border-stone-300 bg-stone-50 p-6 text-center text-sm text-stone-600 dark:border-stone-700 dark:bg-stone-950 dark:text-stone-400">
                    Tidak ditemukan penggunaan kata depan{" "}
                    <code className="font-mono">di</code> maupun awalan{" "}
                    <code className="font-mono">di-</code> pada teks ini.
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

                        {item.status === "incorrect" && (
                          <div className="mt-3">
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
                          </div>
                        )}

                        {item.status === "ambiguous" && (
                          <div className="mt-3 flex flex-wrap gap-2">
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
                          </div>
                        )}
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
        <div className="mx-auto flex w-full max-w-6xl flex-wrap items-center justify-between gap-2 px-4 text-xs text-stone-500 sm:px-6 dark:text-stone-400">
          <span>CekDi · Mengacu pada kaidah penulisan EYD V</span>
          <span>Berjalan lokal di peramban, tanpa mengirim teks ke pihak ketiga.</span>
        </div>
      </footer>
    </div>
  );
}
