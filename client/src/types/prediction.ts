
import type { Innings } from "./match";

export type PredictionBucket =
  | "0-5"
  | "6-10"
  | "11+";

export type PredictionStatus =
  | "PENDING"
  | "SETTLED"
  | "VOID";

export interface PredictionInput {
  innings: Innings;
  over: number;
  bucket: PredictionBucket;
}

export interface PredictionTarget {
  cycle: number;
  innings: Innings;
  over: number;
  battingTeam: string;
}

export interface Prediction {
  id: string;
  matchId: string;
  cycle: number;
  innings: Innings;
  over: number;
  bucket: PredictionBucket;
  status: PredictionStatus;
  points: number | null;
  createdAt: string;
}

export interface PredictionResponse {
  prediction: Prediction;
}

export interface LeaderboardEntry {
  rank: number;
  userId: string;
  name: string;
  points: number;
  totalPredictions: number;
  correctPredictions: number;
  accuracy: number;
}

export interface LeaderboardResponse {
  leaderboard: LeaderboardEntry[];
}
