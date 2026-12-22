
export interface RateLimitResult {
  allowed: boolean;
  remaining: number;
  retryAfterMs: number;
}

export class SlidingWindowLimiter {
  private readonly requests = new Map<string, number[]>();

  constructor(
    private readonly maxRequests: number,
    private readonly windowMs: number
  ) {
    if (
      !Number.isSafeInteger(maxRequests) ||
      maxRequests < 1 ||
      !Number.isSafeInteger(windowMs) ||
      windowMs < 1
    ) {
      throw new Error("Invalid rate limiter configuration");
    }
  }

  consume(
    key: string,
    now: number = Date.now()
  ): RateLimitResult {
    const cutoff = now - this.windowMs;

    const recent = (
      this.requests.get(key) ?? []
    ).filter((timestamp) => timestamp > cutoff);

    if (recent.length >= this.maxRequests) {
      this.requests.set(key, recent);

      return {
        allowed: false,
        remaining: 0,
        retryAfterMs: Math.max(
          0,
          recent[0] + this.windowMs - now
        ),
      };
    }

    recent.push(now);
    this.requests.set(key, recent);

    return {
      allowed: true,
      remaining: this.maxRequests - recent.length,
      retryAfterMs: 0,
    };
  }

  cleanup(now: number = Date.now()): void {
    const cutoff = now - this.windowMs;

    for (const [key, timestamps] of this.requests) {
      const recent = timestamps.filter(
        (timestamp) => timestamp > cutoff
      );

      if (recent.length === 0) {
        this.requests.delete(key);
      } else {
        this.requests.set(key, recent);
      }
    }
  }

  clear(): void {
    this.requests.clear();
  }

  get size(): number {
    return this.requests.size;
  }
}
