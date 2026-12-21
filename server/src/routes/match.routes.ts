import { Router } from "express";

import {
  getBalls,
  getMatch,
  getMatches,
} from "../controllers/match.controller.js";

const router = Router();

router.get("/", getMatches);
router.get("/:id/balls", getBalls);
router.get("/:id", getMatch);

export default router;