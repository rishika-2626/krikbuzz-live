import type {
  Ball,
  ScriptBall,
} from "../generated/prisma/client.js";

import type {
  BallEvent,
} from "../types/ball.types.js";

import type {
  Innings,
} from "../engine/cricket.types.js";
import {
  generateFallbackCommentary,
} from "../engine/commentary.js";

export function serializeBall(
  ball: Ball & { scriptBall: ScriptBall }
): BallEvent {
  const script = ball.scriptBall;

  return {
    type: "ball",
    matchId: ball.matchId,
    seq: ball.seq,
    cycle: ball.cycle,

    position: script.position,
    innings: script.innings as Innings,
    over: script.over,
    ball: script.ball,

    striker: script.striker,
    nonStriker: script.nonStriker,
    bowler: script.bowler,

    batRuns: script.batRuns,
    extraRuns: script.extraRuns,
    extraType: script.extraType,

    wicketType: script.wicketType,
    playerOut: script.playerOut,

    isFreeHit: script.isFreeHit,
    commentary: script.commentary?.trim() ||
    generateFallbackCommentary(script),

    createdAt: ball.createdAt.toISOString(),
  };
}