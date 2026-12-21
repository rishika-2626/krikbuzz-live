import type { Request, Response } from "express";
import { 
  getMatchSnapshot,
  listMatches,
 } from "../services/match.service.js";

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

export async function getMatch(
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

  try {
    const match = await getMatchSnapshot(matchId);

    if (!match) {
      res.status(404).json({
        error: "Match not found",
      });
      return;
    }

    res.status(200).json(match);
  } catch (error) {
    console.error("Failed to fetch match:", error);

    res.status(500).json({
      error: "Failed to fetch match",
    });
  }
}

export async function getMatches(
  _req: Request,
  res: Response
): Promise<void> {
  try {
    const matches = await listMatches();

    res.status(200).json({ matches });
  } catch (error) {
    console.error("Failed to list matches:", error);

    res.status(500).json({
      error: "Failed to list matches",
    });
  }
}

