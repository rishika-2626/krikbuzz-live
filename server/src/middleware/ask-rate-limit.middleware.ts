
import type {
  Request,
  Response,
  NextFunction,
} from "express";

import {
  SlidingWindowLimiter,
} from "../utils/sliding-window-limiter.js";

const MAX_REQUESTS = 3;
const WINDOW_MS = 60_000;

const askLimiter = new SlidingWindowLimiter(
  MAX_REQUESTS,
  WINDOW_MS
);

const cleanupTimer = setInterval(() => {
  askLimiter.cleanup();
}, 60_000);

cleanupTimer.unref();

export function askRateLimit(
  req: Request,
  res: Response,
  next: NextFunction
): void {
  if (!req.user) {
    res.status(401).json({
      error: "Authentication required",
    });

    return;
  }

  const result = askLimiter.consume(req.user.id);

  res.setHeader(
    "X-RateLimit-Limit",
    MAX_REQUESTS
  );

  res.setHeader(
    "X-RateLimit-Remaining",
    result.remaining
  );

  if (!result.allowed) {
    const retryAfter = Math.max(
      1,
      Math.ceil(result.retryAfterMs / 1000)
    );

    res.setHeader("Retry-After", retryAfter);

    res.status(429).json({
      error:
        "Too many questions. Please try again shortly.",
      retryAfter,
    });

    return;
  }

  next();
}
