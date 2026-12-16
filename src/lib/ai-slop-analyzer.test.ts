import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { analyzeAiSlopText } from "./ai-slop-analyzer.ts";

describe("analyzeAiSlopText", () => {
  it("mendeteksi frasa klise, kata klise, em dash, dan pola tiga kata sebagai Indikasi AI", () => {
    const input =
      "Di era digital saat ini, solusi revolusioner kami hadir — cepat, aman, dan andal untuk memberdayakan tim Anda secara holistik.";
    const result = analyzeAiSlopText(input);
    assert.ok(result.findings.length >= 5);
    assert.equal(result.density, "Tinggi");
    const labels = new Set(result.findings.map((f) => f.ruleLabel));
    assert.ok(labels.has("Frasa Klise"));
    assert.ok(labels.has("Kata Klise"));
    assert.ok(labels.has("Em Dash (AI)"));
    assert.ok(labels.has("Pola Tiga Kata"));
  });

  it("mengembalikan kosong dan Rendah untuk kalimat lugas tanpa gaya AI", () => {
    const result = analyzeAiSlopText(
      "Rapat mingguan dimulai pukul 09.00 di ruang aula lantai dua."
    );
    assert.equal(result.findings.length, 0);
    assert.equal(result.density, "Rendah");
  });

  it("mendeteksi daftar markdown simetris jika muncul lebih dari satu baris", () => {
    const input = "- **Cepat**: Proses instan.\n- **Aman**: Data terlindungi.";
    const result = analyzeAiSlopText(input);
    assert.equal(result.findings.length, 2);
    assert.equal(result.findings[0].ruleLabel, "Format Daftar Kaku");
  });
});
