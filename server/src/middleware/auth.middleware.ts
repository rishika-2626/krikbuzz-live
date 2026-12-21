import type {
  Request,
  Response,
  NextFunction,
} from "express";

import { verifyToken } from "../utils/jwt.js";
import { prisma } from "../lib/prisma.js";

export async function requireAuth(
  req: Request,
  res: Response,
  next: NextFunction
) {
  const authorization = req.headers.authorization;

  const match = authorization?.match(/^Bearer (\S+)$/i);

  if (!match) {
    return res.status(401).json({
      error: "Authentication required",
    });
  }

  let payload;

  try {
    payload = verifyToken(match[1]);
  } catch {
    return res.status(401).json({
      error: "Invalid or expired token",
    });
  }

  try {
    const user = await prisma.user.findUnique({
      where: {
        id: payload.userId,
      },
      select: {
        id: true,
        email: true,
        name: true,
        role: true,
      },
    });

    if (!user) {
      return res.status(401).json({
        error: "User no longer exists",
      });
    }

    req.user = user;

    next();
  } catch {
    console.error("Authentication database error");

    return res.status(500).json({
      error: "Internal server error",
    });
  }
}