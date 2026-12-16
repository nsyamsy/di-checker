import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { analyzeEnglishText } from "./english-analyzer.ts";

describe("analyzeEnglishText", () => {
  it("fixes typos, uncountable nouns, articles, prepositions, and redundancies", () => {
    const input =
      "We will discuss about the informations in Monday. Please recieve a apple untill tommorow.";
    const result = analyzeEnglishText(input);
    assert.equal(result.summary.incorrect, 7);
    assert.equal(
      result.correctedText,
      "We will discuss the information on Monday. Please receive an apple until tomorrow."
    );
  });

  it("flags contextual homophones like their/there and affect/effect", () => {
    const result = analyzeEnglishText("Their report will affect the outcome.");
    assert.equal(result.summary.ambiguous, 2);
  });
});
