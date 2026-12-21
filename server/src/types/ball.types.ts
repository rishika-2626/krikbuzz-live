import type {
  ScriptedDelivery,
} from "../engine/cricket.types.js";

export interface BallEvent extends ScriptedDelivery {
  type: "ball";
  matchId: string;
  seq: number;
  cycle: number;
  commentary: string | null;
  createdAt: string;
  timing?: {
  tickStartedAt: number;
  committedAt: number;
  sendStartedAt: number;
};
}