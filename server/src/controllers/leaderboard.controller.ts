
import type {
  Request,
  Response,
} from "express";

import {
  getMatchLeaderboard,
} from "../services/leaderboard.service.js";

export async function getLeaderboard(
  req: Request,
  res: Response
) {
  const matchId = req.params.id;

  if (
    typeof matchId !== "string" ||
    !matchId
  ) {
    return res.status(400).json({
      error: "Invalid match ID",
    });
  }

  try {
    const leaderboard =
      await getMatchLeaderboard(matchId);

    if (leaderboard === null) {
      return res.status(404).json({
        error: "Match not found",
      });
    }

    return res.status(200).json({
      leaderboard,
    });
  } catch (error) {
    console.error(
      "[Leaderboard] Fetch failed:",
      error
    );

    return res.status(500).json({
      error: "Internal server error",
    });
  }
}
