import type { BallEvent } from "./ball.types.js";
import type { MatchSnapshot } from "./match.types.js";

export interface LiveBallEvent extends BallEvent {
  snapshot: MatchSnapshot;
}