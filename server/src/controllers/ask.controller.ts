
import type { Request, Response } from "express";

import { askSchema } from "../validators/ask.validator.js";

import {
  askMatchQuestion,
  AskError,
} from "../services/ask.service.js";

export async function askQuestion(
  req: Request,
  res: Response
): Promise<void> {
  const matchId = req.params.id;

  if (typeof matchId !== "string" || !matchId) {
    res.status(400).json({
      error: "Invalid match ID",
    });
    return;
  }

  if (!req.user) {
    res.status(401).json({
      error: "Authentication required",
    });
    return;
  }

  const parsed = askSchema.safeParse(req.body);

  if (!parsed.success) {
    res.status(400).json({
      error: "Invalid request",
      details: parsed.error.issues.map((issue) => ({
        field: issue.path.join("."),
        message: issue.message,
      })),
    });
    return;
  }

  try {
    const answer = await askMatchQuestion(
      matchId,
      parsed.data.question
    );

    res.setHeader("Cache-Control", "no-store");

    res.status(200).json({
      answer,
    });
  } catch (error) {
    if (error instanceof AskError) {
      res.status(error.statusCode).json({
        error: error.message,
      });
      return;
    }

    console.error("AI Q&A error:", error);

    res.status(500).json({
      error: "Internal server error",
    });
  }
}
