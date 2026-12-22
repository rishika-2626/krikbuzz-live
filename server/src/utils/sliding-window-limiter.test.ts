
import { describe, it, expect } from "vitest";
import {
  SlidingWindowLimiter,
} from "./sliding-window-limiter.js";

describe("SlidingWindowLimiter", () => {
  it("allows the first five requests", () => {
    const limiter = new SlidingWindowLimiter(5, 10000);

    for (let i = 0; i < 5; i++) {
      const result = limiter.consume("user-1", 1000);

      expect(result.allowed).toBe(true);
      expect(result.remaining).toBe(4 - i);
      expect(result.retryAfterMs).toBe(0);
    }
  });

  it("rejects the sixth request", () => {
    const limiter = new SlidingWindowLimiter(5, 10000);

    for (let i = 0; i < 5; i++) {
      limiter.consume("user-1", 1000);
    }

    const result = limiter.consume("user-1", 1000);

    expect(result.allowed).toBe(false);
    expect(result.remaining).toBe(0);
    expect(result.retryAfterMs).toBe(10000);
  });

  it("allows requests after the window expires", () => {
    const limiter = new SlidingWindowLimiter(5, 10000);

    for (let i = 0; i < 5; i++) {
      limiter.consume("user-1", 1000);
    }

    expect(
      limiter.consume("user-1", 11000).allowed
    ).toBe(true);
  });

  it("rejects requests just before expiry", () => {
    const limiter = new SlidingWindowLimiter(1, 10000);

    limiter.consume("user-1", 1000);

    const result = limiter.consume("user-1", 10999);

    expect(result.allowed).toBe(false);
    expect(result.retryAfterMs).toBe(1);
  });

  it("maintains independent limits for users", () => {
    const limiter = new SlidingWindowLimiter(5, 10000);

    for (let i = 0; i < 5; i++) {
      limiter.consume("user-1", 1000);
    }

    expect(
      limiter.consume("user-1", 1000).allowed
    ).toBe(false);

    expect(
      limiter.consume("user-2", 1000).allowed
    ).toBe(true);
  });

  it("uses a rolling window", () => {
    const limiter = new SlidingWindowLimiter(3, 10000);

    limiter.consume("user-1", 1000);
    limiter.consume("user-1", 4000);
    limiter.consume("user-1", 7000);

    expect(
      limiter.consume("user-1", 10000).allowed
    ).toBe(false);

    expect(
      limiter.consume("user-1", 11000).allowed
    ).toBe(true);

    expect(
      limiter.consume("user-1", 12000).allowed
    ).toBe(false);
  });

  it("calculates retry time from the oldest request", () => {
    const limiter = new SlidingWindowLimiter(2, 10000);

    limiter.consume("user-1", 1000);
    limiter.consume("user-1", 3000);

    const result = limiter.consume("user-1", 6000);

    expect(result.retryAfterMs).toBe(5000);
  });

  it("does not extend the window on rejected requests", () => {
    const limiter = new SlidingWindowLimiter(1, 10000);

    limiter.consume("user-1", 1000);

    expect(
      limiter.consume("user-1", 5000).allowed
    ).toBe(false);

    expect(
      limiter.consume("user-1", 9000).allowed
    ).toBe(false);

    expect(
      limiter.consume("user-1", 11000).allowed
    ).toBe(true);
  });

  it("removes inactive users during cleanup", () => {
    const limiter = new SlidingWindowLimiter(5, 10000);

    limiter.consume("user-1", 1000);
    limiter.consume("user-2", 5000);

    expect(limiter.size).toBe(2);

    limiter.cleanup(12000);

    expect(limiter.size).toBe(1);

    limiter.cleanup(16000);

    expect(limiter.size).toBe(0);
  });

  it("preserves active requests during cleanup", () => {
    const limiter = new SlidingWindowLimiter(2, 10000);

    limiter.consume("user-1", 1000);
    limiter.consume("user-1", 5000);

    limiter.cleanup(12000);

    const result = limiter.consume("user-1", 12000);

    expect(result.allowed).toBe(true);
    expect(result.remaining).toBe(0);

    expect(
      limiter.consume("user-1", 12000).allowed
    ).toBe(false);
  });

  it("clears all stored requests", () => {
    const limiter = new SlidingWindowLimiter(5, 10000);

    limiter.consume("user-1", 1000);
    limiter.consume("user-2", 1000);

    limiter.clear();

    expect(limiter.size).toBe(0);
  });

  it("rejects invalid request limits", () => {
    expect(
      () => new SlidingWindowLimiter(0, 10000)
    ).toThrow();

    expect(
      () => new SlidingWindowLimiter(-1, 10000)
    ).toThrow();

    expect(
      () => new SlidingWindowLimiter(1.5, 10000)
    ).toThrow();
  });

  it("rejects invalid window durations", () => {
    expect(
      () => new SlidingWindowLimiter(5, 0)
    ).toThrow();

    expect(
      () => new SlidingWindowLimiter(5, -1000)
    ).toThrow();

    expect(
      () => new SlidingWindowLimiter(5, Infinity)
    ).toThrow();
  });
});
