import type {
  Request,
  Response,
} from "express";

import {
  getHistoricalMatchSnapshot,
} from "../services/match-history.service.js";

import {
  generateInningsSummary,
} from "../services/innings-summary.service.js";

import {
  getCachedMatchSnapshot,
} from "../services/live-state.service.js";

export async function getInningsSummary(
  req: Request,
  res: Response
): Promise<void> {
  const matchId = req.params.id;
  const inningsParam = req.params.innings;
  const cycleParam = req.query.cycle;

  // --------------------------------------------------
  // Validate request parameters
  // --------------------------------------------------

  if (typeof matchId !== "string" || !matchId) {
    res.status(400).json({
      error: "Invalid match ID",
    });
    return;
  }

  if (
    inningsParam !== "1" &&
    inningsParam !== "2"
  ) {
    res.status(400).json({
      error: "Invalid innings number",
    });
    return;
  }

  if (
    typeof cycleParam !== "string" ||
    !/^[1-9]\d*$/.test(cycleParam)
  ) {
    res.status(400).json({
      error: "Invalid cycle number",
    });
    return;
  }

  const cycle = Number(cycleParam);

  if (
    !Number.isSafeInteger(cycle) ||
    cycle > 2147483647
  ) {
    res.status(400).json({
      error: "Invalid cycle number",
    });
    return;
  }

  const inningsNumber =
    inningsParam === "1" ? 1 : 2;

  try {
    // --------------------------------------------------
    // Prefer current in-memory state
    // --------------------------------------------------

    const cached = getCachedMatchSnapshot(matchId);

    const cachedInnings = cached?.innings.find(
      (entry) => entry.innings === inningsNumber
    );

    // Completed innings are immutable.
    // Otherwise consult the authoritative database.
    const snapshot =
      cached?.cycle === cycle &&
      cachedInnings?.isComplete
        ? cached
        : await getHistoricalMatchSnapshot(
            matchId,
            cycle
          );

    if (!snapshot) {
      res.status(404).json({
        error: "Match or cycle not found",
      });
      return;
    }

    const innings = snapshot.innings.find(
      (entry) => entry.innings === inningsNumber
    );

    if (!innings || !innings.isComplete) {
      res.status(409).json({
        error: "Innings is not complete",
      });
      return;
    }

    // --------------------------------------------------
    // Generate or retrieve verified highlights
    // --------------------------------------------------

    const summary = await generateInningsSummary(
      matchId,
      cycle,
      innings
    );

    res.setHeader("Cache-Control", "no-store");

    res.status(200).json({
      summary,
    });
  } catch (error) {
    console.error(
      "[InningsSummary] Request failed:",
      error
    );

    res.status(500).json({
      error: "Failed to fetch innings summary",
    });
  }
}