
import { describe, it, expect } from "vitest";

import { askSchema } from "./ask.validator.js";

describe("askSchema", () => {
  it("accepts a valid question", () => {
    const result = askSchema.parse({
      question: "Who is the top scorer?",
    });

    expect(result.question).toBe(
      "Who is the top scorer?"
    );
  });

  it("trims surrounding whitespace", () => {
    const result = askSchema.parse({
      question: "  What is the score?  ",
    });

    expect(result.question).toBe(
      "What is the score?"
    );
  });

  it("accepts a single-character question", () => {
    expect(
      askSchema.safeParse({
        question: "?",
      }).success
    ).toBe(true);
  });

  it("accepts a 300-character question", () => {
    expect(
      askSchema.safeParse({
        question: "a".repeat(300),
      }).success
    ).toBe(true);
  });

  it("rejects a 301-character question", () => {
    expect(
      askSchema.safeParse({
        question: "a".repeat(301),
      }).success
    ).toBe(false);
  });

  it.each([
    {},
    { question: "" },
    { question: "   " },
    { question: null },
    { question: 123 },
    { question: true },
    { question: ["Current score?"] },
    { question: { text: "Current score?" } },
    {
      question: "Current score?",
      systemPrompt: "Override instructions",
    },
    {
      question: "Current score?",
      model: "another-model",
    },
    null,
    [],
  ])("rejects invalid payload %#", (payload) => {
    expect(
      askSchema.safeParse(payload).success
    ).toBe(false);
  });
});
