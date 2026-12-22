
import type {
  Request,
  Response,
} from "express";

import {
  simulateNextBall,
  SimulatorError,
} from "../services/simulator.service.js";

export async function simulateMatch(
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
    const ball = await simulateNextBall(matchId);

    return res.status(200).json({
      message: "Delivery simulated successfully",
      ball,
    });
  } catch (error) {
    if (error instanceof SimulatorError) {
      return res.status(error.statusCode).json({
        error: error.message,
      });
    }

    console.error(
      "[Simulation] Manual tick failed:",
      error
    );

    return res.status(500).json({
      error: "Internal server error",
    });
  }
}
