export function createMatchSocketUrl(
  matchId: string,
  since: number
): string {
  const protocol =
    window.location.protocol === "https:"
      ? "wss:"
      : "ws:";

  const url = new URL(
    `${protocol}//${window.location.host}/ws`
  );

  url.searchParams.set("matchId", matchId);
  url.searchParams.set("since", String(since));

  return url.toString();
}