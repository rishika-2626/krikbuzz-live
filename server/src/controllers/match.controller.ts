import type { Request, Response } from "express";

import { prisma } from "../lib/prisma.js";
import { getBallsSince } from "../services/replay.service.js";
import { parseSince } from "../utils/sequence.js";

export async function getBalls(
  req: Request,
  res: Response
): Promise<void> {
  const matchId = req.params.id;

  if (typeof matchId !== "string") {
    res.status(400).json({
      error: "Invalid match ID",
    });
    return;
  }

  const since = parseSince(req.query.since ?? "0");

  if (since === null) {
    res.status(400).json({
      error: "Invalid sequence number",
    });
    return;
  }

  try {
    const match = await prisma.match.findUnique({
      where: {
        id: matchId,
      },
      select: {
        id: true,
      },
    });

    if (!match) {
      res.status(404).json({
        error: "Match not found",
      });
      return;
    }

    const balls = await getBallsSince(matchId, since);

    res.status(200).json({ balls });
  } catch (error) {
    console.error("Ball replay failed:", error);

    res.status(500).json({
      error: "Failed to retrieve balls",
    });
  }
}