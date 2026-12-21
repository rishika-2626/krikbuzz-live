export function parseSince(value: unknown): number | null {
  if (
    typeof value !== "string" ||
    !/^\d+$/.test(value)
  ) {
    return null;
  }

  const since = Number(value);

  if (
    !Number.isSafeInteger(since) ||
    since < 0 ||
    since > 2147483647
  ) {
    return null;
  }

  return since;
}