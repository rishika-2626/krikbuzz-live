import WebSocket from "ws";

const CLIENT_COUNT = 50;
const TEST_DURATION_MS = 60_000;
const CONNECTION_TIMEOUT_MS = 20_000;
const LATENCY_TARGET_MS = 1000;

const BASE_URL =
  process.env.LOAD_TEST_URL ?? "http://localhost:5001";

const MATCH_ID = "demo";

interface ClientStats {
  id: number;
  socket: WebSocket;
  ready: boolean;
  lastSeq: number;
  received: Set<number>;
  gaps: number;
  duplicates: number;
  disconnects: number;
  errors: number;
}

interface BallMessage {
  type: "ball";
  matchId: string;
  seq: number;
  createdAt: string;
}

const clients: ClientStats[] = [];
const latencies: number[] = [];
const payloadSizes: number[] = [];

let measuring = false;
let stopping = false;

function sleep(ms: number) {
  return new Promise<void>((resolve) =>
    setTimeout(resolve, ms)
  );
}

function percentile(values: number[], p: number) {
  if (values.length === 0) return 0;

  const sorted = [...values].sort((a, b) => a - b);

  const index = Math.max(
    0,
    Math.ceil((p / 100) * sorted.length) - 1
  );

  return sorted[index];
}

function average(values: number[]) {
  if (values.length === 0) return 0;

  return (
    values.reduce((sum, value) => sum + value, 0) /
    values.length
  );
}

async function getLatestSeq(): Promise<number> {
  const response = await fetch(
    `${BASE_URL}/api/matches/${MATCH_ID}`
  );

  if (!response.ok) {
    throw new Error(
      `Snapshot request failed: ${response.status}`
    );
  }

  const snapshot = (await response.json()) as {
    lastSeq: number;
  };

  if (
    !Number.isSafeInteger(snapshot.lastSeq) ||
    snapshot.lastSeq < 0
  ) {
    throw new Error("Invalid snapshot sequence");
  }

  return snapshot.lastSeq;
}

function createSocketUrl(since: number) {
  const url = new URL("/ws", BASE_URL);

  url.protocol =
    url.protocol === "https:" ? "wss:" : "ws:";

  url.searchParams.set("matchId", MATCH_ID);
  url.searchParams.set("since", String(since));

  return url.toString();
}

function connectClient(
  id: number,
  since: number
): Promise<void> {
  return new Promise((resolve, reject) => {
    const socket = new WebSocket(
      createSocketUrl(since)
    );

    const stats: ClientStats = {
      id,
      socket,
      ready: false,
      lastSeq: since,
      received: new Set<number>(),
      gaps: 0,
      duplicates: 0,
      disconnects: 0,
      errors: 0,
    };

    clients.push(stats);

    const timeout = setTimeout(() => {
      socket.terminate();

      reject(
        new Error(`Client ${id} connection timed out`)
      );
    }, CONNECTION_TIMEOUT_MS);

    socket.on("message", (raw) => {
      const receivedAt = Date.now();
      const payload = raw.toString();

      try {
        const message = JSON.parse(payload);

        if (message.type === "replay_complete") {
          if (
            message.matchId !== MATCH_ID ||
            message.lastSeq !== stats.lastSeq
          ) {
            throw new Error("Invalid replay cursor");
          }

          stats.ready = true;

          clearTimeout(timeout);
          resolve();

          return;
        }

        if (message.type !== "ball") {
          return;
        }

        const ball = message as BallMessage;

        if (
          ball.matchId !== MATCH_ID ||
          !Number.isSafeInteger(ball.seq) ||
          ball.seq < 1
        ) {
          throw new Error("Invalid ball message");
        }

        // Detect duplicate deliveries.
        if (ball.seq <= stats.lastSeq) {
          stats.duplicates++;
          return;
        }

        // Detect missing sequence numbers.
        if (ball.seq !== stats.lastSeq + 1) {
          stats.gaps += ball.seq - stats.lastSeq - 1;
        }

        stats.lastSeq = ball.seq;

        // Exclude historical replay and warm-up
        // messages from live latency measurements.
        if (!measuring || !stats.ready) {
          return;
        }

        stats.received.add(ball.seq);

        const createdAt = Date.parse(ball.createdAt);

        if (!Number.isFinite(createdAt)) {
          throw new Error("Invalid delivery timestamp");
        }

        const latency = receivedAt - createdAt;

        if (latency < 0) {
          throw new Error("Negative delivery latency");
        }

        latencies.push(latency);

        payloadSizes.push(
          Buffer.byteLength(payload, "utf8")
        );
      } catch (error) {
        stats.errors++;

        console.error(
          `Client ${id} message error:`,
          error
        );

        if (!stats.ready) {
          clearTimeout(timeout);
          reject(error);
        }
      }
    });

    socket.on("error", (error) => {
      stats.errors++;

      if (!stats.ready) {
        clearTimeout(timeout);
        reject(error);
      }
    });

    socket.on("close", () => {
      clearTimeout(timeout);

      if (!stopping) {
        stats.disconnects++;
      }

      if (!stats.ready) {
        reject(
          new Error(
            `Client ${id} disconnected before replay completed`
          )
        );
      }
    });
  });
}

async function main() {
  console.log("\n=== Krikbuzz Live Load Test ===\n");

  console.log(`Server: ${BASE_URL}`);
  console.log(`Clients: ${CLIENT_COUNT}`);
  console.log(
    `Duration: ${TEST_DURATION_MS / 1000}s`
  );

  const since = await getLatestSeq();

  console.log(`Starting sequence: ${since}`);
  console.log("\nConnecting clients...");

  const connectionStartedAt = Date.now();

  await Promise.all(
    Array.from(
      { length: CLIENT_COUNT },
      (_, index) => connectClient(index + 1, since)
    )
  );

  console.log(
    `All ${CLIENT_COUNT} clients ready in ${
      Date.now() - connectionStartedAt
    }ms`
  );

  // Allow initial connections to stabilize.
  await sleep(2000);

  const startSeq = await getLatestSeq();

  console.log(
    `\nMeasuring live deliveries after seq=${startSeq}...`
  );

  measuring = true;

  const progressTimer = setInterval(() => {
    const connected = clients.filter(
      (client) =>
        client.socket.readyState === WebSocket.OPEN
    ).length;

    console.log(
      `Connected: ${connected}/${CLIENT_COUNT}` +
        ` | Samples: ${latencies.length}` +
        ` | P95: ${percentile(latencies, 95)}ms`
    );
  }, 10_000);

  let endSeq: number;

  try {
    await sleep(TEST_DURATION_MS);

    // Use the authoritative database cursor to
    // determine which deliveries should exist.
    endSeq = await getLatestSeq();

    // Allow in-flight deliveries to arrive.
    await sleep(LATENCY_TARGET_MS);
  } finally {
    measuring = false;
    clearInterval(progressTimer);
  }

  const expectedPerClient = endSeq - startSeq;

  let missingDeliveries = 0;
  let totalReceived = 0;

  for (const client of clients) {
    for (
      let seq = startSeq + 1;
      seq <= endSeq;
      seq++
    ) {
      if (client.received.has(seq)) {
        totalReceived++;
      } else {
        missingDeliveries++;
      }
    }
  }

  const totalGaps = clients.reduce(
    (sum, client) => sum + client.gaps,
    0
  );

  const totalDuplicates = clients.reduce(
    (sum, client) => sum + client.duplicates,
    0
  );

  const totalDisconnects = clients.reduce(
    (sum, client) => sum + client.disconnects,
    0
  );

  const totalErrors = clients.reduce(
    (sum, client) => sum + client.errors,
    0
  );

  const maxLatency =
    latencies.length > 0
      ? Math.max(...latencies)
      : 0;

  const slowDeliveries = latencies.filter(
    (latency) => latency >= LATENCY_TARGET_MS
  ).length;

  console.log("\n=== Load Test Results ===\n");

  console.table({
    "Concurrent clients": CLIENT_COUNT,
    "Start sequence": startSeq,
    "End sequence": endSeq,
    "Deliveries per client": expectedPerClient,
    "Expected total messages":
      expectedPerClient * CLIENT_COUNT,
    "Received expected messages": totalReceived,
    "Missing deliveries": missingDeliveries,
    "Sequence gaps": totalGaps,
    "Duplicate deliveries": totalDuplicates,
    "Unexpected disconnects": totalDisconnects,
    "Errors": totalErrors,
    "Latency samples": latencies.length,
    "Average latency (ms)":
      average(latencies).toFixed(2),
    "P95 latency (ms)": percentile(latencies, 95),
    "P99 latency (ms)": percentile(latencies, 99),
    "Maximum latency (ms)": maxLatency,
    "Deliveries >= 1 second": slowDeliveries,
    "Average payload (KB)":
      (average(payloadSizes) / 1024).toFixed(2),
  });

  const passed =
    expectedPerClient > 0 &&
    latencies.length > 0 &&
    missingDeliveries === 0 &&
    totalGaps === 0 &&
    totalDuplicates === 0 &&
    totalDisconnects === 0 &&
    totalErrors === 0 &&
    slowDeliveries === 0;

  console.log(
    passed
      ? "\nPASS: All load test requirements satisfied."
      : "\nFAIL: One or more requirements were not satisfied."
  );

  process.exitCode = passed ? 0 : 1;
}

main()
  .catch((error) => {
    console.error("\nLoad test failed:", error);
    process.exitCode = 1;
  })
  .finally(() => {
    stopping = true;

    for (const client of clients) {
      client.socket.terminate();
    }
  });