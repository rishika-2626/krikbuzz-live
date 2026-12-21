
import { prisma } from "../lib/prisma.js";

import { calculateScore } from "../engine/scoring.js";

import {
  calculatePlayerStats,
} from "../engine/player-stats.js";

import {
  getTarget,
  isInningsComplete,
  getChaseStatus,
  getMatchResult,
} from "../engine/match-rules.js";

import { serializeBall } from "../utils/ball.serializer.js";

import type {
  MatchSnapshot,
  InningsSnapshot,
  MatchSummary,
} from "../types/match.types.js";

import type { Innings } from "../engine/cricket.types.js";

import type { BallEvent } from "../types/ball.types.js";

// --------------------------------------------------
// Match state
// --------------------------------------------------

export interface MatchState {
  id: string;
  teamA: string;
  teamB: string;
  cycle: number;
  lastSeq: number;
  balls: BallEvent[];
}

// --------------------------------------------------
// Load authoritative state from PostgreSQL
// --------------------------------------------------

export async function loadMatchState(
  matchId: string
): Promise<MatchState | null> {
  return prisma.$transaction(
    async (tx) => {
      const match = await tx.match.findUnique({
        where: { id: matchId },
      });

      if (!match) {
        return null;
      }

      const latestBall = await tx.ball.findFirst({
        where: { matchId },
        orderBy: { seq: "desc" },
      });

      const cycle = latestBall?.cycle ?? match.cycle;
      const lastSeq = latestBall?.seq ?? 0;

      const storedBalls = await tx.ball.findMany({
        where: {
          matchId,
          cycle,
          seq: { lte: lastSeq },
        },
        include: {
          scriptBall: true,
        },
        orderBy: {
          seq: "asc",
        },
      });

      return {
        id: match.id,
        teamA: match.teamA,
        teamB: match.teamB,
        cycle,
        lastSeq,
        balls: storedBalls.map(serializeBall),
      };
    },
    {
      isolationLevel: "RepeatableRead",
    }
  );
}

// --------------------------------------------------
// Pure snapshot builder
// --------------------------------------------------

export function buildMatchSnapshot(
  state: MatchState
): MatchSnapshot {
  const {
    id,
    teamA,
    teamB,
    cycle,
    lastSeq,
    balls,
  } = state;

  const firstInnings = balls.filter(
    (ball) => ball.innings === 1
  );

  const secondInnings = balls.filter(
    (ball) => ball.innings === 2
  );

  const firstScore = calculateScore(firstInnings);
  const secondScore = calculateScore(secondInnings);

  const firstComplete =
    isInningsComplete(firstScore);

  const target = firstComplete
    ? getTarget(firstScore.runs)
    : undefined;

  const secondComplete =
    target !== undefined &&
    isInningsComplete(secondScore, target);

  const currentInnings: Innings =
    firstComplete ? 2 : 1;

  const innings: InningsSnapshot[] = [
    {
      innings: 1,
      battingTeam: teamA,
      bowlingTeam: teamB,
      score: firstScore,
      players: calculatePlayerStats(firstInnings),
      isComplete: firstComplete,
    },
    {
      innings: 2,
      battingTeam: teamB,
      bowlingTeam: teamA,
      score: secondScore,
      players: calculatePlayerStats(secondInnings),
      isComplete: secondComplete,
    },
  ];

  return {
    id,
    teamA,
    teamB,
    cycle,
    lastSeq,

    status: secondComplete ? "COMPLETED" : "LIVE",
    currentInnings,

    innings,

    chase:
      target !== undefined
        ? getChaseStatus(secondScore, target)
        : null,

    result: secondComplete
      ? getMatchResult(
          teamA,
          teamB,
          firstScore,
          secondScore
        )
      : null,

    recentBalls: balls.slice(-12),
    lastBall: balls.at(-1) ?? null,
  };
}

// --------------------------------------------------
// Database-backed snapshot API
// --------------------------------------------------

export async function getMatchSnapshot(
  matchId: string
): Promise<MatchSnapshot | null> {
  const state = await loadMatchState(matchId);

  if (!state) {
    return null;
  }

  return buildMatchSnapshot(state);
}

// --------------------------------------------------
// Match listing
// --------------------------------------------------

export async function listMatches(): Promise<MatchSummary[]> {
  const matches = await prisma.match.findMany({
    select: {
      id: true,
    },
    orderBy: {
      id: "asc",
    },
  });

  const summaries: MatchSummary[] = [];

  for (const match of matches) {
    const snapshot = await getMatchSnapshot(match.id);

    if (!snapshot) {
      continue;
    }

    summaries.push({
      id: snapshot.id,
      teamA: snapshot.teamA,
      teamB: snapshot.teamB,
      cycle: snapshot.cycle,
      lastSeq: snapshot.lastSeq,
      status: snapshot.status,
      currentInnings: snapshot.currentInnings,

      scores: snapshot.innings.map((innings) => ({
        innings: innings.innings,
        team: innings.battingTeam,
        runs: innings.score.runs,
        wickets: innings.score.wickets,
        overs: innings.score.overs,
      })),

      result: snapshot.result,
    });
  }

  return summaries;
}
