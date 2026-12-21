import type { Request, Response } from "express";
import { 
  getMatchSnapshot,
  listMatches,
 } from "../services/match.service.js";

import { prisma } from "../lib/prisma.js";
import { getBallBatch } from "../services/replay.service.js";
import { writeChunk } from "../utils/stream.js";
import { parseSince } from "../utils/sequence.js";

export async function getBalls(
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

  const since = parseSince(req.query.since ?? "0");

  if (since === null) {
    res.status(400).json({
      error: "Invalid sequence number",
    });
    return;
  }

  try {
    const match = await prisma.match.findUnique({
      where: { id: matchId },
      select: { nextSeq: true },
    });

    if (!match) {
      res.status(404).json({
        error: "Match not found",
      });
      return;
    }

    const highWaterMark = match.nextSeq - 1;

    let cursor = since;
    let firstBall = true;

    res.status(200);
    res.setHeader(
      "Content-Type",
      "application/json; charset=utf-8"
    );
    res.setHeader("Cache-Control", "no-store");

    await writeChunk(res, '{"balls":[');

    while (cursor < highWaterMark) {
      if (res.destroyed) return;

      const batch = await getBallBatch(
        matchId,
        cursor,
        highWaterMark,
        500
      );

      if (res.destroyed) return;

      if (batch.length === 0) {
        throw new Error("Missing historical deliveries");
      }

      for (const ball of batch) {
        if (ball.seq !== cursor + 1) {
          throw new Error("Historical sequence gap");
        }

        const prefix = firstBall ? "" : ",";

        await writeChunk(
          res,
          prefix + JSON.stringify(ball)
        );

        firstBall = false;
        cursor = ball.seq;
      }
    }

    res.end("]}");
  } catch (error) {
    if (res.destroyed) return;

    console.error("Historical replay failed:", error);

    if (res.headersSent) {
      res.destroy();
      return;
    }

    res.status(500).json({
      error: "Failed to fetch deliveries",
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

