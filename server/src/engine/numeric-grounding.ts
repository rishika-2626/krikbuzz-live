
import type {
  MatchContext,
} from "./match-context.js";

function extractNumbers(text: string): string[] {
  const normalized = text
    .normalize("NFKC")
    .replace(/(\d),(?=\d{3}\b)/g, "$1");

  return normalized.match(/\d+(?:\.\d+)?/g) ?? [];
}

function canonicalNumber(value: string): string {
  return String(Number(value));
}

function collectNumbers(
  value: unknown,
  numbers: Set<string>
): void {
  if (
    typeof value === "number" &&
    Number.isFinite(value)
  ) {
    numbers.add(String(value));
    return;
  }

  if (typeof value === "string") {
    for (const number of extractNumbers(value)) {
      numbers.add(canonicalNumber(number));
    }

    return;
  }

  if (Array.isArray(value)) {
    for (const item of value) {
      collectNumbers(item, numbers);
    }

    return;
  }

  if (value !== null && typeof value === "object") {
    for (const item of Object.values(value)) {
      collectNumbers(item, numbers);
    }
  }
}

export function getSupportedNumbers(
  context: MatchContext
): Set<string> {
  const numbers = new Set<string>();

  // Only include cricket facts relevant to answers.
  // Exclude internal sequence numbers and cycle IDs.
  collectNumbers(context.innings, numbers);
  collectNumbers(context.batting, numbers);
  collectNumbers(context.bowling, numbers);
  collectNumbers(context.leaders, numbers);
  collectNumbers(context.chase, numbers);
  collectNumbers(context.result, numbers);

  for (const delivery of context.recentDeliveries) {
    collectNumbers(delivery.batRuns, numbers);
    collectNumbers(delivery.extraRuns, numbers);
    collectNumbers(delivery.innings, numbers);
    collectNumbers(delivery.overIndex + 1, numbers);
    collectNumbers(delivery.ballIndex + 1, numbers);
  }

  return numbers;
}

export function findUnsupportedNumbers(
  answer: string,
  context: MatchContext
): string[] {
  const supported = getSupportedNumbers(context);

  const unsupported = extractNumbers(answer)
    .map(canonicalNumber)
    .filter((number) => !supported.has(number));

  return [...new Set(unsupported)];
}

export function isNumericallyGrounded(
  answer: string,
  context: MatchContext
): boolean {
  return findUnsupportedNumbers(
    answer,
    context
  ).length === 0;
}
