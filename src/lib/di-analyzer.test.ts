import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { analyzeDiText } from "./di-analyzer.ts";

describe("analyzeDiText", () => {
  it("menandai kata depan tempat yang digabung sebagai salah dan memperbaikinya", () => {
    const result = analyzeDiText("Saya tinggal dirumah dan bekerja dikantor.");
    assert.equal(result.summary.incorrect, 2);
    assert.equal(result.correctedText, "Saya tinggal di rumah dan bekerja di kantor.");
  });

  it("menandai awalan pasif yang dipisah sebagai salah dan menggabungkannya", () => {
    const result = analyzeDiText("Buku itu sudah di baca dan di simpan.");
    assert.equal(result.summary.incorrect, 2);
    assert.equal(result.correctedText, "Buku itu sudah dibaca dan disimpan.");
  });

  it("mempertahankan huruf kapital di awal kalimat", () => {
    const result = analyzeDiText("Dimana pun berada, Di makan saja.");
    assert.equal(result.correctedText, "Di mana pun berada, Dimakan saja.");
  });

  it("mengakui kata depan dan awalan pasif yang sudah benar", () => {
    const result = analyzeDiText("Laporan disimpan di brankas kantor di Jakarta.");
    assert.equal(result.summary.incorrect, 0);
    assert.equal(result.summary.correct, 3);
  });

  it("tidak salah menandai kata leksikal berawalan di seperti dia, diskusi, digital", () => {
    const result = analyzeDiText("Dia sedang diskusi soal transformasi digital di ruang rapat.");
    assert.equal(result.summary.incorrect, 0);
    assert.equal(result.findings.length, 1);
    assert.equal(result.findings[0].original, "di ruang");
  });

  it("mengenali kasus kontekstual seperti di balik / dikunci / di daftar", () => {
    const result = analyzeDiText("Kunci ada di balik pot dan pintu sudah dikunci.");
    assert.equal(result.summary.ambiguous, 2);
  });

  it("menangani teks kosong dengan aman", () => {
    const result = analyzeDiText("   ");
    assert.equal(result.summary.total, 0);
    assert.equal(result.findings.length, 0);
  });
});
