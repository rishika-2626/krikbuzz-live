import { Router } from "express";

import {
  signupController,
  loginController,
} from "../controllers/auth.controller.js";

import {
  requireAuth,
} from "../middleware/auth.middleware.js";

import {
  requireRole,
} from "../middleware/role.middleware.js";

import {
  signupLimiter,
  loginLimiter,
} from "../middleware/rateLimit.middleware.js";

const router = Router();

router.post("/signup", signupLimiter, signupController);
router.post("/login", loginLimiter, loginController);

router.get("/me", requireAuth, (req, res) => {
  res.json({
    user: req.user,
  });
});

router.get(
  "/admin-check",
  requireAuth,
  requireRole("ADMIN"),
  (req, res) => {
    res.json({
      message: "Admin access granted",
    });
  }
);

export default router;