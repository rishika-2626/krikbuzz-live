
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
  requireAuth,
} from "../middleware/auth.middleware.js";

import {
  requireRole,
} from "../middleware/role.middleware.js";

import {
  chatRateLimit,
} from "../middleware/chat-rate-limit.middleware.js";

const router = Router();

router.get("/", getMatches);

router.get("/:id/balls", getBalls);

router.get("/:id/leaderboard", getLeaderboard);

router.get("/:id/chat", getChatHistory);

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
  "/:id/simulate",
  requireAuth,
  requireRole("ADMIN"),
  simulateMatch
);

router.get("/:id", getMatch);

export default router;
