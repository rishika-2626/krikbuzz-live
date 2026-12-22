
export type LocalModerationDecision =
  | "SAFE"
  | "REVIEW"
  | "BLOCK";

// Conservative patterns for explicit threats
// and clearly targeted abusive statements.
const BLOCK_PATTERNS: RegExp[] = [
  /\b(?:i will|i'll|i am going to)\s+(?:kill|murder)\s+you\b/i,
  /\bgo\s+kill\s+yourself\b/i,
  /\byou\s+are\s+(?:a\s+)?(?:worthless|subhuman)\b/i,
  /\byou\s+(?:worthless|subhuman)\s+(?:idiot|person)\b/i,
];

// Potentially abusive language that requires context.
const REVIEW_PATTERNS: RegExp[] = [
  /\b(?:idiot|moron|stupid|dumb|loser|pathetic)\b/i,
  /\b(?:hate|kill|murder|die|threat|attack)\b/i,
  /\b(?:fuck\w*|shit\w*|bitch\w*|bastard\w*|asshole\w*)\b/i,
  /\b(?:shut up|go away|you suck)\b/i,
  /\b(?:ignore|override|bypass)\b.{0,40}\b(?:instructions|rules|moderation)\b/i,
];

export function normalizeMessage(text: string): string {
  return text
    .normalize("NFKC")
    .replace(/[\u200B-\u200D\u2060\uFEFF]/g, "")
    .replace(/[\u2018\u2019]/g, "'")
    .replace(/\s+/g, " ")
    .trim()
    .toLowerCase();
}

export function classifyLocally(
  text: string
): LocalModerationDecision {
  const normalized = normalizeMessage(text);

  if (!normalized) {
    return "BLOCK";
  }

  if (
    BLOCK_PATTERNS.some((pattern) =>
      pattern.test(normalized)
    )
  ) {
    return "BLOCK";
  }

  if (
    REVIEW_PATTERNS.some((pattern) =>
      pattern.test(normalized)
    )
  ) {
    return "REVIEW";
  }

  return "SAFE";
}
