import { Router } from "express";

import {
  getMatches,
  getMatch,
  getBalls,
} from "../controllers/match.controller.js";

import {
  createPrediction,
} from "../controllers/prediction.controller.js";

import {
  getLeaderboard,
} from "../controllers/leaderboard.controller.js";

import {
  simulateMatch,
} from "../controllers/simulation.controller.js";

import {
  createChatMessage,
  getChatHistory,
} from "../controllers/chat.controller.js";

import {
  askQuestion,
} from "../controllers/ask.controller.js";

import {
  getInningsSummary,
} from "../controllers/innings-summary.controller.js";

import {
  requireAuth,
} from "../middleware/auth.middleware.js";

import {
  requireRole,
} from "../middleware/role.middleware.js";

import {
  chatRateLimit,
} from "../middleware/chat-rate-limit.middleware.js";

import {
  askRateLimit,
} from "../middleware/ask-rate-limit.middleware.js";

import rateLimit from "express-rate-limit";

const router = Router();

const summaryRateLimit = rateLimit({
  windowMs: 60_000,
  limit: 30,
  standardHeaders: true,
  legacyHeaders: false,
  message: {
    error: "Too many summary requests",
  },
});

// Public endpoints

router.get("/", getMatches);

router.get("/:id/balls", getBalls);

router.get("/:id/leaderboard", getLeaderboard);

router.get("/:id/chat", getChatHistory);

router.get(
  "/:id/innings/:innings/summary",
  summaryRateLimit,
  getInningsSummary
);

// Fan endpoints

router.post(
  "/:id/predictions",
  requireAuth,
  requireRole("FAN"),
  createPrediction
);

router.post(
  "/:id/chat",
  requireAuth,
  requireRole("FAN"),
  chatRateLimit,
  createChatMessage
);

router.post(
  "/:id/ask",
  requireAuth,
  requireRole("FAN"),
  askRateLimit,
  askQuestion
);

// Admin endpoints

router.post(
  "/:id/simulate",
  requireAuth,
  requireRole("ADMIN"),
  simulateMatch
);

// Match details

router.get("/:id", getMatch);

export default router;