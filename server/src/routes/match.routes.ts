import { Router } from "express";
import { getBalls } from "../controllers/match.controller.js";

const router = Router();

router.get("/:id/balls", getBalls);

export default router;