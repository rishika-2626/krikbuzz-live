
import type { BallEvent } from "../../types/match";

import {
  getDeliveryLabel,
  getDeliveryColor,
  getDeliveryDescription,
} from "../../utils/cricket";

interface RecentBallsProps {
  balls: BallEvent[];
}

export default function RecentBalls({
  balls,
}: RecentBallsProps) {
  const recentBalls = balls.slice(-12);

  return (
    <section aria-label="Recent deliveries">
      <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
        <h3 className="text-sm font-medium text-app-muted">
          Recent deliveries
        </h3>

        <span className="text-xs text-app-muted">
          Last {recentBalls.length} balls
        </span>
      </div>

      {recentBalls.length === 0 ? (
        <p className="text-sm text-app-muted">
          Waiting for the first delivery...
        </p>
      ) : (
        <ol className="flex flex-wrap items-center gap-2">
          {recentBalls.map((ball, index) => {
            const latest =
              index === recentBalls.length - 1;

            const description =
              getDeliveryDescription(ball);

            return (
              <li
                key={`${ball.matchId}-${ball.seq}`}
                title={description}
                className={`flex size-9 shrink-0
                  items-center justify-center
                  rounded-full border text-xs
                  font-semibold tabular-nums
                  ${getDeliveryColor(ball)}
                  ${
                    latest
                      ? "ring-2 ring-app-primary ring-offset-2 ring-offset-app-surface"
                      : ""
                  }`}
              >
                <span aria-hidden="true">
                  {getDeliveryLabel(ball)}
                </span>

                <span className="sr-only">
                  {description}
                  {latest ? ", latest delivery" : ""}
                </span>
              </li>
            );
          })}
        </ol>
      )}

      <div className="mt-3 flex flex-wrap gap-x-4 gap-y-2 text-xs text-app-muted">
        <span>
          <span className="font-semibold text-app-danger">
            W
          </span>{" "}
          Wicket
        </span>

        <span>
          <span className="font-semibold text-app-primary">
            4 / 6
          </span>{" "}
          Boundary
        </span>

        <span>
          <span className="font-semibold text-app-warning">
            Wd / Nb
          </span>{" "}
          Extras
        </span>
      </div>
    </section>
  );
}
