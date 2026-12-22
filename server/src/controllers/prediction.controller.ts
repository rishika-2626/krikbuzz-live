
import type {
  Request,
  Response,
} from "express";

import {
  predictionSchema,
} from "../validators/prediction.validator.js";

import {
  submitPrediction,
  PredictionError,
} from "../services/prediction.service.js";

export async function createPrediction(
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

  if (!req.user) {
    return res.status(401).json({
      error: "Authentication required",
    });
  }

  const parsed =
    predictionSchema.safeParse(req.body);

  if (!parsed.success) {
    return res.status(400).json({
      error: "Invalid prediction data",

      details: parsed.error.issues.map(
        (issue) => ({
          field: issue.path.join("."),
          message: issue.message,
        })
      ),
    });
  }

  try {
    const prediction =
      await submitPrediction(
        req.user.id,
        matchId,
        parsed.data
      );

    return res.status(201).json({
      prediction,
    });
  } catch (error) {
    if (error instanceof PredictionError) {
      return res
        .status(error.statusCode)
        .json({
          error: error.message,
        });
    }

    console.error(
      "[Prediction] Submission failed:",
      error
    );

    return res.status(500).json({
      error: "Internal server error",
    });
  }
}
