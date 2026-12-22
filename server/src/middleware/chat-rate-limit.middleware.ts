
import type {
  Request,
  Response,
  NextFunction,
} from "express";

import {
  SlidingWindowLimiter,
} from "../utils/sliding-window-limiter.js";

const CHAT_MAX_REQUESTS = 5;
const CHAT_WINDOW_MS = 10000;

const limiter = new SlidingWindowLimiter(
  CHAT_MAX_REQUESTS,
  CHAT_WINDOW_MS
);

const cleanupTimer = setInterval(() => {
  limiter.cleanup();
}, 60000);

cleanupTimer.unref();

export function chatRateLimit(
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

  const result = limiter.consume(req.user.id);

  res.setHeader(
    "X-RateLimit-Limit",
    CHAT_MAX_REQUESTS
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
      error: "Too many messages. Please slow down.",
      retryAfter,
    });

    return;
  }

  next();
}
