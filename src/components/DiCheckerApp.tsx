"use client";

import React, { useMemo, useState } from "react";
import {
  analyzeDiText,
  type DiFinding,
  type DiStatus,
} from "@/lib/di-analyzer";
import { SAMPLE_PRESETS } from "@/lib/examples";

type FilterTab = "all" | DiStatus;

const STATUS_BADGE: Record<
  DiStatus,
  { label: string; badgeClass: string; highlightClass: string; dotClass: string }
> = {
  incorrect: {
    label: "Salah",
    badgeClass: "bg-red-100 text-red-900 border-red-300",
    highlightClass:
      "bg-red-100 text-red-950 border-b-2 border-red-600 hover:bg-red-200",
    dotClass: "bg-red-600",
  },
  ambiguous: {
    label: "Kontekstual",
    badgeClass: "bg-amber-100 text-amber-900 border-amber-300",
    highlightClass:
      "bg-amber-100 text-amber-950 border-b-2 border-amber-600 hover:bg-amber-200",
    dotClass: "bg-amber-600",
  },
  correct: {
    label: "Tepat",
    badgeClass: "bg-emerald-100 text-emerald-900 border-emerald-300",
    highlightClass:
      "bg-emerald-100/80 text-emerald-950 border-b-2 border-emerald-600 hover:bg-emerald-200/80",
    dotClass: "bg-emerald-600",
  },
};

export default function DiCheckerApp() {
  const [text, setText] = useState<string>(SAMPLE_PRESETS[0].text);
  const [filter, setFilter] = useState<FilterTab>("all");
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);
  const [appliedNotice, setAppliedNotice] = useState<string | null>(null);
  const [showGuide, setShowGuide] = useState(false);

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

  const renderHighlightedText = () => {
    if (!text.trim()) {
      return (
        <p className="text-sm text-stone-500 italic">
          Pratinjau sorotan akan muncul di sini setelah Anda mengetik atau menempelkan teks.
        </p>
      );
    }

    if (analysis.findings.length === 0) {
      return <p className="whitespace-pre-wrap leading-relaxed text-stone-800">{text}</p>;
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
          className={`inline rounded px-1 py-0.5 font-mono text-[0.92em] transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-stone-900 ${
            style.highlightClass
          } ${isSelected ? "ring-2 ring-stone-900" : ""}`}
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
      <div className="whitespace-pre-wrap leading-relaxed text-stone-800 text-[15px]">
        {segments}
      </div>
    );
  };

  return (
    <div className="min-h-screen flex flex-col">
      <header className="border-b border-stone-200 bg-white">
        <div className="mx-auto flex w-full max-w-6xl flex-wrap items-center justify-between gap-4 px-4 py-4 sm:px-6">
          <div>
            <div className="flex items-center gap-2.5">
              <span className="inline-flex h-8 w-8 items-center justify-center rounded-md bg-stone-900 font-mono text-sm font-semibold text-white">
                di
              </span>
              <h1 className="text-xl font-bold tracking-tight text-stone-900">
                CekDi
              </h1>
            </div>
            <p className="mt-1 text-sm text-stone-600">
              Pemeriksa penulisan kata depan <code className="font-mono font-medium text-stone-800">di</code> (dipisah) dan awalan pasif <code className="font-mono font-medium text-stone-800">di-</code> (digabung) sesuai EYD V.
            </p>
          </div>

          <nav aria-label="Navigasi utama" className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => setShowGuide((prev) => !prev)}
              aria-expanded={showGuide}
              aria-controls="panduan-eyd"
              className="min-h-[44px] rounded-md border border-stone-300 bg-white px-4 py-2 text-sm font-medium text-stone-800 hover:bg-stone-100 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-stone-900"
            >
              {showGuide ? "Tutup Panduan EYD V" : "Panduan Singkat EYD V"}
            </button>
          </nav>
        </div>
      </header>

      <main className="mx-auto w-full max-w-6xl flex-1 px-4 py-6 sm:px-6">
        {showGuide && (
          <section
            id="panduan-eyd"
            aria-label="Panduan singkat penulisan di sesuai EYD V"
            className="mb-6 rounded-lg border border-stone-200 bg-white p-5 shadow-xs"
          >
            <h2 className="text-base font-bold text-stone-900">
              Dua Uji Cepat Penulisan &ldquo;di&rdquo; Menurut EYD V
            </h2>
            <div className="mt-3 grid gap-4 md:grid-cols-3">
              <div className="rounded-md border border-stone-200 bg-stone-50 p-4">
                <h3 className="text-sm font-semibold text-stone-900">
                  1. Kata Depan (Dipisah)
                </h3>
                <p className="mt-1.5 text-sm text-stone-700">
                  Digunakan untuk tempat, arah, posisi, atau waktu. Uji dengan mengganti <code className="font-mono">di</code> menjadi <code className="font-mono">ke</code> atau <code className="font-mono">dari</code>.
                </p>
                <p className="mt-2 font-mono text-xs text-emerald-800">
                  Benar: di rumah, di atas, di sini, di Jakarta
                </p>
              </div>

              <div className="rounded-md border border-stone-200 bg-stone-50 p-4">
                <h3 className="text-sm font-semibold text-stone-900">
                  2. Awalan Pasif (Digabung)
                </h3>
                <p className="mt-1.5 text-sm text-stone-700">
                  Membentuk kata kerja pasif. Uji dengan mengubahnya menjadi bentuk aktif berawalan <code className="font-mono">me-</code>.
                </p>
                <p className="mt-2 font-mono text-xs text-emerald-800">
                  Benar: dimakan (memakan), ditulis (menulis)
                </p>
              </div>

              <div className="rounded-md border border-stone-200 bg-stone-50 p-4">
                <h3 className="text-sm font-semibold text-stone-900">
                  3. Kasus Kontekstual
                </h3>
                <p className="mt-1.5 text-sm text-stone-700">
                  Kata tertentu berubah makna bergantung kalimatnya. Periksa apakah ia merujuk benda/tempat atau tindakan.
                </p>
                <p className="mt-2 font-mono text-xs text-amber-800">
                  Contoh: di balik pintu vs kasur dibalik
                </p>
              </div>
            </div>
          </section>
        )}

        {/* Bar contoh teks */}
        <section aria-label="Contoh teks uji" className="mb-5">
          <div className="flex flex-wrap items-center gap-2">
            <span className="text-xs font-semibold uppercase tracking-wider text-stone-500">
              Contoh teks:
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
                className="min-h-[44px] rounded-md border border-stone-300 bg-white px-3 py-1.5 text-sm font-medium text-stone-700 hover:bg-stone-100 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-stone-900"
                title={preset.description}
              >
                {preset.label}
              </button>
            ))}
            <button
              type="button"
              onClick={() => {
                setText("");
                setSelectedId(null);
              }}
              disabled={!text}
              className="min-h-[44px] rounded-md border border-stone-200 bg-stone-100 px-3 py-1.5 text-sm font-medium text-stone-700 hover:bg-stone-200 disabled:opacity-50 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-stone-900"
            >
              Bersihkan
            </button>
          </div>
        </section>

        <div className="grid gap-6 lg:grid-cols-12">
          {/* Kolom kiri: Editor & Pratinjau */}
          <section className="space-y-5 lg:col-span-7" aria-label="Area input dan pratinjau teks">
            <div className="rounded-lg border border-stone-200 bg-white p-4 shadow-xs sm:p-5">
              <div className="mb-2 flex items-center justify-between gap-2">
                <label
                  htmlFor="teks-input"
                  className="text-sm font-semibold text-stone-900"
                >
                  Tulis atau tempel teks Anda
                </label>
                <span className="font-mono text-xs text-stone-500">
                  {wordCount} kata · {text.length} karakter
                </span>
              </div>

              <textarea
                id="teks-input"
                rows={7}
                value={text}
                onChange={(e) => {
                  setText(e.target.value);
                  setSelectedId(null);
                }}
                placeholder="Contoh: Dokumen sudah di simpan diruang rapat dan akan diperiksa di Jakarta."
                className="w-full rounded-md border border-stone-300 bg-stone-50 p-3 text-[15px] leading-relaxed text-stone-900 placeholder:text-stone-400 focus:border-stone-900 focus:bg-white focus:outline-none"
              />

              <div className="mt-3 flex flex-wrap items-center gap-2.5">
                <button
                  type="button"
                  onClick={handleApplyAll}
                  disabled={analysis.summary.incorrect === 0}
                  className="min-h-[44px] rounded-md bg-stone-900 px-4 py-2 text-sm font-semibold text-white hover:bg-stone-800 disabled:bg-stone-300 disabled:text-stone-600 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-stone-900"
                >
                  Terapkan Semua Perbaikan ({analysis.summary.incorrect})
                </button>

                <button
                  type="button"
                  onClick={handleCopyCorrected}
                  disabled={!text.trim()}
                  className="min-h-[44px] rounded-md border border-stone-300 bg-white px-4 py-2 text-sm font-medium text-stone-800 hover:bg-stone-100 disabled:opacity-50 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-stone-900"
                >
                  {copied ? "Tersalin" : "Salin Teks Hasil"}
                </button>

                {appliedNotice && (
                  <span
                    role="status"
                    className="text-sm font-medium text-emerald-800"
                  >
                    {appliedNotice}
                  </span>
                )}
              </div>
            </div>

            <div className="rounded-lg border border-stone-200 bg-white p-4 shadow-xs sm:p-5">
              <div className="mb-3 flex flex-wrap items-center justify-between gap-2 border-b border-stone-100 pb-2.5">
                <h2 className="text-sm font-semibold text-stone-900">
                  Pratinjau Sorotan Interaktif
                </h2>
                <div className="flex flex-wrap items-center gap-3 text-xs text-stone-600">
                  <span className="inline-flex items-center gap-1.5">
                    <span className="h-2.5 w-2.5 rounded-full bg-red-600" />
                    Salah
                  </span>
                  <span className="inline-flex items-center gap-1.5">
                    <span className="h-2.5 w-2.5 rounded-full bg-amber-600" />
                    Kontekstual
                  </span>
                  <span className="inline-flex items-center gap-1.5">
                    <span className="h-2.5 w-2.5 rounded-full bg-emerald-600" />
                    Tepat
                  </span>
                </div>
              </div>
              {renderHighlightedText()}
            </div>
          </section>

          {/* Kolom kanan: Ringkasan & Daftar Temuan */}
          <section className="lg:col-span-5" aria-label="Hasil analisis dan temuan">
            <div className="rounded-lg border border-stone-200 bg-white p-4 shadow-xs sm:p-5">
              <h2 className="text-sm font-semibold text-stone-900">
                Hasil Pemeriksaan
              </h2>

              <div className="mt-3 grid grid-cols-3 gap-2.5">
                <div className="rounded-md border border-red-200 bg-red-50 p-3">
                  <div className="font-mono text-xl font-bold text-red-900">
                    {analysis.summary.incorrect}
                  </div>
                  <div className="text-xs font-medium text-red-800">
                    Perlu Perbaikan
                  </div>
                </div>
                <div className="rounded-md border border-amber-200 bg-amber-50 p-3">
                  <div className="font-mono text-xl font-bold text-amber-900">
                    {analysis.summary.ambiguous}
                  </div>
                  <div className="text-xs font-medium text-amber-800">
                    Cek Konteks
                  </div>
                </div>
                <div className="rounded-md border border-emerald-200 bg-emerald-50 p-3">
                  <div className="font-mono text-xl font-bold text-emerald-900">
                    {analysis.summary.correct}
                  </div>
                  <div className="text-xs font-medium text-emerald-800">
                    Sudah Tepat
                  </div>
                </div>
              </div>

              {/* Filter tab */}
              <div
                role="tablist"
                aria-label="Filter status temuan"
                className="mt-4 flex flex-wrap gap-1.5 border-b border-stone-200 pb-3"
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
                      label: `Kontekstual (${analysis.summary.ambiguous})`,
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
                      className={`min-h-[44px] rounded-md px-3 py-1.5 text-xs font-semibold transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-stone-900 ${
                        active
                          ? "bg-stone-900 text-white"
                          : "bg-stone-100 text-stone-700 hover:bg-stone-200"
                      }`}
                    >
                      {tab.label}
                    </button>
                  );
                })}
              </div>

              {/* Daftar temuan */}
              <div className="mt-4 max-h-[540px] space-y-3 overflow-y-auto pr-1">
                {!text.trim() ? (
                  <div className="rounded-md border border-dashed border-stone-300 bg-stone-50 p-6 text-center text-sm text-stone-600">
                    Tempel atau ketik kalimat bahasa Indonesia di kolom kiri untuk mulai memeriksa penulisan <code className="font-mono">di</code>.
                  </div>
                ) : analysis.findings.length === 0 ? (
                  <div className="rounded-md border border-dashed border-stone-300 bg-stone-50 p-6 text-center text-sm text-stone-600">
                    Tidak ditemukan penggunaan kata depan <code className="font-mono">di</code> maupun awalan <code className="font-mono">di-</code> pada teks ini.
                  </div>
                ) : filteredFindings.length === 0 ? (
                  <div className="rounded-md border border-dashed border-stone-300 bg-stone-50 p-6 text-center text-sm text-stone-600">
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
                            ? "border-stone-900 bg-stone-50"
                            : "border-stone-200 bg-white"
                        }`}
                      >
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <div className="flex flex-wrap items-center gap-2">
                            <span className="font-mono text-sm font-semibold text-stone-900">
                              {item.original}
                            </span>
                            {item.status === "incorrect" && (
                              <>
                                <span className="text-xs text-stone-500">
                                  menjadi
                                </span>
                                <span className="rounded bg-emerald-100 px-1.5 py-0.5 font-mono text-sm font-semibold text-emerald-900">
                                  {item.suggestion}
                                </span>
                              </>
                            )}
                          </div>
                          <span
                            className={`inline-flex items-center gap-1.5 rounded border px-2 py-0.5 text-xs font-medium ${style.badgeClass}`}
                          >
                            <span
                              className={`h-1.5 w-1.5 rounded-full ${style.dotClass}`}
                            />
                            {item.ruleLabel}
                          </span>
                        </div>

                        <p className="mt-2 text-sm text-stone-700">
                          {item.reason}
                        </p>
                        <p className="mt-1.5 font-mono text-xs text-stone-500">
                          {item.testHint}
                        </p>

                        {item.status === "incorrect" && (
                          <div className="mt-3">
                            <button
                              type="button"
                              onClick={() =>
                                handleReplaceSingle(item, item.suggestion)
                              }
                              className="min-h-[44px] rounded border border-stone-300 bg-stone-900 px-3 py-1.5 text-xs font-semibold text-white hover:bg-stone-800 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-stone-900"
                            >
                              Ubah ke &ldquo;{item.suggestion}&rdquo;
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
                              className="min-h-[44px] rounded border border-stone-300 bg-white px-3 py-1.5 text-xs font-medium text-stone-800 hover:bg-stone-100 disabled:opacity-50 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-stone-900"
                            >
                              Gunakan Pisah ({splitVariant})
                            </button>
                            <button
                              type="button"
                              onClick={() =>
                                handleReplaceSingle(item, joinedVariant)
                              }
                              disabled={item.original === joinedVariant}
                              className="min-h-[44px] rounded border border-stone-300 bg-white px-3 py-1.5 text-xs font-medium text-stone-800 hover:bg-stone-100 disabled:opacity-50 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-stone-900"
                            >
                              Gunakan Gabung ({joinedVariant})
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

      <footer className="border-t border-stone-200 bg-white py-4">
        <div className="mx-auto flex w-full max-w-6xl flex-wrap items-center justify-between gap-2 px-4 text-xs text-stone-500 sm:px-6">
          <span>CekDi · Mengacu pada kaidah penulisan EYD V</span>
          <span>Berjalan lokal di peramban, tanpa mengirim teks ke pihak ketiga.</span>
        </div>
      </footer>
    </div>
  );
}
