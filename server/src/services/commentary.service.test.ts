
import { describe, it, expect } from "vitest";

import {
  validateCommentaryResponse,
} from "./commentary.service.js";

function response(
  items: { id: number; commentary: string }[]
): string {
  return JSON.stringify({
    commentaries: items,
  });
}

describe("AI commentary response validation", () => {
  it("accepts a valid response", () => {
    const result = validateCommentaryResponse(
      response([
        { id: 1, commentary: "Dot ball." },
        { id: 2, commentary: "Four runs!" },
      ]),
      [1, 2]
    );

    expect(result).toHaveLength(2);
  });

  it("accepts deliveries in a different order", () => {
    const result = validateCommentaryResponse(
      response([
        { id: 2, commentary: "Four runs!" },
        { id: 1, commentary: "Dot ball." },
      ]),
      [1, 2]
    );

    expect(result).toHaveLength(2);
  });

  it("rejects missing delivery IDs", () => {
    expect(() =>
      validateCommentaryResponse(
        response([
          { id: 1, commentary: "Dot ball." },
        ]),
        [1, 2]
      )
    ).toThrow("missing deliveries");
  });

  it("rejects duplicate delivery IDs", () => {
    expect(() =>
      validateCommentaryResponse(
        response([
          { id: 1, commentary: "Dot ball." },
          { id: 1, commentary: "Four runs!" },
        ]),
        [1, 2]
      )
    ).toThrow("Duplicate delivery ID");
  });

  it("rejects unexpected delivery IDs", () => {
    expect(() =>
      validateCommentaryResponse(
        response([
          { id: 999, commentary: "Dot ball." },
        ]),
        [1]
      )
    ).toThrow("Unexpected delivery ID");
  });

  it("rejects invalid JSON", () => {
    expect(() =>
      validateCommentaryResponse(
        "not valid JSON",
        [1]
      )
    ).toThrow();
  });

  it("rejects an invalid response structure", () => {
    expect(() =>
      validateCommentaryResponse(
        JSON.stringify({ result: [] }),
        [1]
      )
    ).toThrow();
  });

  it("rejects empty commentary", () => {
    expect(() =>
      validateCommentaryResponse(
        response([
          { id: 1, commentary: "   " },
        ]),
        [1]
      )
    ).toThrow();
  });

  it("rejects excessively long commentary", () => {
    expect(() =>
      validateCommentaryResponse(
        response([
          { id: 1, commentary: "a".repeat(301) },
        ]),
        [1]
      )
    ).toThrow();
  });

  it("rejects invalid delivery ID types", () => {
    expect(() =>
      validateCommentaryResponse(
        JSON.stringify({
          commentaries: [
            {
              id: "1",
              commentary: "Dot ball.",
            },
          ],
        }),
        [1]
      )
    ).toThrow();
  });

  it("trims surrounding whitespace", () => {
    const result = validateCommentaryResponse(
      response([
        {
          id: 1,
          commentary: "  Dot ball.  ",
        },
      ]),
      [1]
    );

    expect(result[0].commentary).toBe("Dot ball.");
  });

  it("rejects unexpected response properties", () => {
    expect(() =>
      validateCommentaryResponse(
        JSON.stringify({
          commentaries: [
            {
              id: 1,
              commentary: "Dot ball.",
              score: 100,
            },
          ],
        }),
        [1]
      )
    ).toThrow();
  });
});
