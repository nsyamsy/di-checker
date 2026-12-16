import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { analyzeIndonesianText } from "./indonesian-analyzer.ts";

describe("analyzeIndonesianText", () => {
  it("memperbaiki kata depan di/ke, K-T-S-P, dan kata tidak baku sekaligus", () => {
    const input =
      "Analisa resiko ini sudah di simpan diruang arsip dan dikirim keJakarta karena mempengaruhi aktifitas.";
    const result = analyzeIndonesianText(input);
    assert.equal(result.summary.incorrect, 7);
    assert.equal(
      result.correctedText,
      "Analisis risiko ini sudah disimpan di ruang arsip dan dikirim ke Jakarta karena memengaruhi aktivitas."
    );
  });

  it("mengenali peluluhan imbuhan meN- dan peN- dengan benar", () => {
    const result = analyzeIndonesianText(
      "Penterjemah mensukseskan acara dan mengkonsumsi buah."
    );
    assert.equal(
      result.correctedText,
      "Penerjemah menyukseskan acara dan mengonsumsi buah."
    );
  });

  it("mempertahankan huruf kapital di awal kalimat untuk kata baku dan ke", () => {
    const result = analyzeIndonesianText("Kerumah dulu, lalu Ijin pulang.");
    assert.equal(result.correctedText, "Ke rumah dulu, lalu Izin pulang.");
  });
});
