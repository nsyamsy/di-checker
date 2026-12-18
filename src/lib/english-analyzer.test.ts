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

  it("corrects fuzzy English typos and repeated letters (word correction)", () => {
    const result = analyzeEnglishText(
      "This is an importnat documnt and helllo becuase of experiance."
    );
    assert.equal(
      result.correctedText,
      "This is an important document and hello because of experience."
    );
  });

  it("checks subject-verb agreement, modals, prepositions, and contractions", () => {
    const result = analyzeEnglishText(
      "She don't know i have went to Paris and she is interested on art."
    );
    assert.equal(
      result.correctedText,
      "She doesn't know I have gone to Paris and she is interested in art."
    );
  });
});
