import type { Delivery } from "./cricket.types.js";

export class InvalidDeliveryError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "InvalidDeliveryError";
  }
}

export function validateDelivery(
  delivery: Delivery,
  isFreeHit = false
): void {
  const {
    innings,
    striker,
    bowler,
    batRuns,
    extraRuns,
    extraType,
    wicketType,
    playerOut,
  } = delivery;

  // 1. Validate innings
  if (innings !== 1 && innings !== 2) {
    throw new InvalidDeliveryError("Invalid innings");
  }

  // 2. Validate players
  if (!striker.trim() || !bowler.trim()) {
    throw new InvalidDeliveryError(
      "Striker and bowler are required"
    );
  }

  // 3. Validate runs
  if (!Number.isSafeInteger(batRuns) || batRuns < 0) {
    throw new InvalidDeliveryError("Invalid bat runs");
  }

  if (!Number.isSafeInteger(extraRuns) || extraRuns < 0) {
    throw new InvalidDeliveryError("Invalid extra runs");
  }

  // 4. Validate extra types
  switch (extraType) {
    case null:
      if (extraRuns !== 0) {
        throw new InvalidDeliveryError(
          "Extra runs require an extra type"
        );
      }
      break;

    case "WIDE":
    case "BYE":
    case "LEG_BYE":
      if (extraRuns < 1 || batRuns !== 0) {
        throw new InvalidDeliveryError(
          `Invalid ${extraType} delivery`
        );
      }
      break;

    case "NO_BALL":
      if (extraRuns < 1) {
        throw new InvalidDeliveryError(
          "No-ball requires at least one extra run"
        );
      }
      break;

    default:
      throw new InvalidDeliveryError("Unknown extra type");
  }

  // 5. Validate wicket information
  if (wicketType === null && playerOut !== null) {
    throw new InvalidDeliveryError(
      "Player out specified without a wicket"
    );
  }

  if (wicketType !== null && !playerOut?.trim()) {
    throw new InvalidDeliveryError(
      "Dismissed player is required for a wicket"
    );
  }

  if (
    wicketType !== null &&
    ![
      "BOWLED",
      "CAUGHT",
      "LBW",
      "RUN_OUT",
      "STUMPED",
      "HIT_WICKET",
    ].includes(wicketType)
  ) {
    throw new InvalidDeliveryError("Unknown wicket type");
  }

  // 6. Validate no-ball dismissals
  if (
    extraType === "NO_BALL" &&
    wicketType !== null &&
    wicketType !== "RUN_OUT"
  ) {
    throw new InvalidDeliveryError(
      "Invalid dismissal on a no-ball"
    );
  }

  // 7. Validate wide dismissals
  if (
    extraType === "WIDE" &&
    wicketType !== null &&
    !["RUN_OUT", "STUMPED", "HIT_WICKET"].includes(
      wicketType
    )
  ) {
    throw new InvalidDeliveryError(
      "Invalid dismissal on a wide"
    );
  }

  // 8. Validate free-hit dismissals
  if (
    isFreeHit &&
    wicketType !== null &&
    wicketType !== "RUN_OUT"
  ) {
    throw new InvalidDeliveryError(
      "Invalid dismissal on a free hit"
    );
  }

  // 9. Validate dismissed player
  if (
    wicketType !== null &&
    wicketType !== "RUN_OUT" &&
    playerOut !== striker
  ) {
    throw new InvalidDeliveryError(
      "Only the striker can be dismissed this way"
    );
  }

  // 10. Validate runs on common dismissals
  if (
    wicketType !== null &&
    wicketType !== "RUN_OUT" &&
    batRuns !== 0
  ) {
    throw new InvalidDeliveryError(
      "Bat runs cannot accompany this dismissal"
    );
  }
}