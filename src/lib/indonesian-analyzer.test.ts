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

  it("menampilkan kata baku, ke terpisah, dan peluluhan K-T-S-P yang sudah tepat di Hasil Pemeriksaan", () => {
    const result = analyzeIndonesianText(
      "Analisis risiko dikirim ke Jakarta dan memengaruhi aktivitas tim."
    );
    assert.equal(result.summary.incorrect, 0);
    assert.equal(result.summary.correct, 6);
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

  it("memperbaiki salah ketik (word correction) dan singkatan informal bahasa Indonesia", () => {
    const result = analyzeIndonesianText(
      "Dokumnet yg dikirim ke kantor komputre sudah sdh diterima."
    );
    assert.equal(
      result.correctedText,
      "Dokumen yang dikirim ke kantor komputer sudah sudah diterima."
    );
  });
});
