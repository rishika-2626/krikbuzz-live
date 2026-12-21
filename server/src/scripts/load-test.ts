
import WebSocket from "ws";

const CLIENT_COUNT = 50;
const TEST_DURATION_MS = 60_000;
const CONNECTION_TIMEOUT_MS = 20_000;
const LATENCY_TARGET_MS = 1000;
const CLOCK_SYNC_SAMPLES = 10;
const DELIVERY_GRACE_MS = 10_000;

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

interface EventTiming {
  tickStartedAt: number;
  committedAt: number;
  sendStartedAt: number;
}

interface BallMessage {
  type: "ball";
  matchId: string;
  seq: number;
  createdAt: string;
  timing?: EventTiming;
}

interface ClockSample {
  offset: number;
  rtt: number;
}

interface DeliverySample {
  clientId: number;
  seq: number;
  receivedAt: number;
  createdAt: number;
  payloadBytes: number;
  timing?: EventTiming;
}

const clients: ClientStats[] = [];
const samples: DeliverySample[] = [];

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

function round(value: number) {
  return Number(value.toFixed(2));
}

function summarize(values: number[]) {
  return {
    Samples: values.length,
    "Average (ms)": round(average(values)),
    "P50 (ms)": round(percentile(values, 50)),
    "P95 (ms)": round(percentile(values, 95)),
    "P99 (ms)": round(percentile(values, 99)),
    "Minimum (ms)": values.length
      ? round(Math.min(...values))
      : 0,
    "Maximum (ms)": values.length
      ? round(Math.max(...values))
      : 0,
    ">= 1000ms": values.filter(
      (value) => value >= LATENCY_TARGET_MS
    ).length,
  };
}

// --------------------------------------------------
// Clock synchronization
// --------------------------------------------------

async function synchronizeClock(): Promise<ClockSample> {
  const clockSamples: ClockSample[] = [];

  console.log("\nSynchronizing clock with server...");

  for (let i = 0; i < CLOCK_SYNC_SAMPLES; i++) {
    const t0 = Date.now();

    const response = await fetch(
      `${BASE_URL}/api/time`,
      {
        cache: "no-store",
        signal: AbortSignal.timeout(10_000),
      }
    );

    if (!response.ok) {
      throw new Error(
        `Clock sync failed: ${response.status}`
      );
    }

    const body = (await response.json()) as {
      serverTime: number;
    };

    const t1 = Date.now();

    if (!Number.isFinite(body.serverTime)) {
      throw new Error("Invalid server timestamp");
    }

    const rtt = t1 - t0;

    const offset =
      body.serverTime - (t0 + t1) / 2;

    clockSamples.push({ offset, rtt });

    await sleep(100);
  }

  // The lowest-RTT sample is generally least
  // affected by temporary network congestion.
  const best = [...clockSamples].sort(
    (a, b) => a.rtt - b.rtt
  )[0];

  console.table({
    "Clock offset (ms)": round(best.offset),
    "Minimum RTT (ms)": best.rtt,
    "Median RTT (ms)": percentile(
      clockSamples.map((sample) => sample.rtt),
      50
    ),
    "Approx. uncertainty (ms)": round(
      best.rtt / 2
    ),
  });

  return best;
}

// --------------------------------------------------
// REST and WebSocket helpers
// --------------------------------------------------

async function getLatestSeq(): Promise<number> {
  const response = await fetch(
    `${BASE_URL}/api/matches/${MATCH_ID}`,
    {
      cache: "no-store",
      signal: AbortSignal.timeout(15_000),
    }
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

function validateTiming(
  timing: EventTiming
): boolean {
  return (
    Number.isFinite(timing.tickStartedAt) &&
    Number.isFinite(timing.committedAt) &&
    Number.isFinite(timing.sendStartedAt) &&
    timing.tickStartedAt <= timing.committedAt &&
    timing.committedAt <= timing.sendStartedAt
  );
}

// --------------------------------------------------
// Client connection and message collection
// --------------------------------------------------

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
        new Error(
          `Client ${id} connection timed out`
        )
      );
    }, CONNECTION_TIMEOUT_MS);

    socket.on("message", (raw) => {
      // Capture receipt time before parsing.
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

        // Detect duplicates.
        if (ball.seq <= stats.lastSeq) {
          stats.duplicates++;
          return;
        }

        // Detect sequence gaps.
        if (ball.seq !== stats.lastSeq + 1) {
          stats.gaps +=
            ball.seq - stats.lastSeq - 1;
        }

        stats.lastSeq = ball.seq;

        // Exclude historical replay, but collect
        // every live delivery after replay completes.
        if (!stats.ready) {
          return;
        }

        stats.received.add(ball.seq);

        const createdAt = Date.parse(
          ball.createdAt
        );

        if (!Number.isFinite(createdAt)) {
          throw new Error(
            "Invalid delivery timestamp"
          );
        }

        if (
          ball.timing &&
          !validateTiming(ball.timing)
        ) {
          throw new Error(
            "Invalid event timing metadata"
          );
        }

        samples.push({
          clientId: id,
          seq: ball.seq,
          receivedAt,
          createdAt,
          timing: ball.timing,
          payloadBytes: Buffer.byteLength(
            payload,
            "utf8"
          ),
        });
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

// --------------------------------------------------
// Wait for expected deliveries
// --------------------------------------------------

async function waitForDeliveries(
  endSeq: number
) {
  const deadline =
    Date.now() + DELIVERY_GRACE_MS;

  while (Date.now() < deadline) {
    const allReceived = clients.every(
      (client) => client.lastSeq >= endSeq
    );

    if (allReceived) {
      return;
    }

    await sleep(100);
  }
}

// --------------------------------------------------
// Main benchmark
// --------------------------------------------------

async function main() {
  console.log(
    "\n=== Krikbuzz Live Load Test ===\n"
  );

  console.log(`Server: ${BASE_URL}`);
  console.log(`Clients: ${CLIENT_COUNT}`);
  console.log(
    `Duration: ${TEST_DURATION_MS / 1000}s`
  );

  const clock = await synchronizeClock();

  const since = await getLatestSeq();

  console.log(`\nStarting sequence: ${since}`);
  console.log("\nConnecting clients...");

  const connectionStartedAt = Date.now();

  await Promise.all(
    Array.from(
      { length: CLIENT_COUNT },
      (_, index) =>
        connectClient(index + 1, since)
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

  const progressTimer = setInterval(() => {
    const connected = clients.filter(
      (client) =>
        client.socket.readyState === WebSocket.OPEN
    ).length;

    const currentSamples = samples.filter(
      (sample) =>
        sample.seq > startSeq &&
        sample.timing !== undefined
    );

    const currentLatencies =
      currentSamples.map(
        (sample) =>
          sample.receivedAt +
          clock.offset -
          sample.timing!.tickStartedAt
      );

    console.log(
      `Connected: ${connected}/${CLIENT_COUNT}` +
        ` | Samples: ${currentSamples.length}` +
        ` | E2E P95: ${
          round(percentile(currentLatencies, 95))
        }ms`
    );
  }, 10_000);

  let endSeq: number;

  try {
    await sleep(TEST_DURATION_MS);

    endSeq = await getLatestSeq();

    // Give delayed messages a chance to arrive.
    // Late deliveries still fail the latency target.
    await waitForDeliveries(endSeq);
  } finally {
    clearInterval(progressTimer);
  }

  // Freeze the benchmark before final clock sync.
  const measuredSamples = samples.filter(
    (sample) =>
      sample.seq > startSeq &&
      sample.seq <= endSeq
  );

  const expectedPerClient = endSeq - startSeq;

  const expectedTotal =
    expectedPerClient * CLIENT_COUNT;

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

  // Stop sockets before the final clock check.
  stopping = true;

  for (const client of clients) {
    client.socket.terminate();
  }

  // Check whether the clock estimate changed
  // substantially during the benchmark.
  console.log("\nChecking clock after benchmark...");

  const finalClock = await synchronizeClock();

  const offsetDifference = Math.abs(
    finalClock.offset - clock.offset
  );

  const clockEstimateConsistent =
    offsetDifference <=
    (clock.rtt + finalClock.rtt) / 2;

  // ------------------------------------------------
  // Calculate latency metrics
  // ------------------------------------------------

  const rawLatencies = measuredSamples.map(
    (sample) =>
      sample.receivedAt - sample.createdAt
  );

  const timedSamples = measuredSamples.filter(
    (
      sample
    ): sample is DeliverySample & {
      timing: EventTiming;
    } => sample.timing !== undefined
  );

  const missingTimingSamples =
    measuredSamples.length - timedSamples.length;

  const detailedSamples = timedSamples.map(
    (sample) => {
      const correctedReceipt =
        sample.receivedAt + clock.offset;

      return {
        clientId: sample.clientId,
        seq: sample.seq,
        receivedAt: sample.receivedAt,

        endToEnd:
          correctedReceipt -
          sample.timing.tickStartedAt,

        postCommit:
          correctedReceipt -
          sample.timing.committedAt,

        transport:
          correctedReceipt -
          sample.timing.sendStartedAt,

        transaction:
          sample.timing.committedAt -
          sample.timing.tickStartedAt,

        snapshotAndPreparation:
          sample.timing.sendStartedAt -
          sample.timing.committedAt,
      };
    }
  );

  const endToEndLatencies =
    detailedSamples.map(
      (sample) => sample.endToEnd
    );

  const postCommitLatencies =
    detailedSamples.map(
      (sample) => sample.postCommit
    );

  const transportLatencies =
    detailedSamples.map(
      (sample) => sample.transport
    );

  const transactionLatencies =
    detailedSamples.map(
      (sample) => sample.transaction
    );

  const snapshotLatencies =
    detailedSamples.map(
      (sample) =>
        sample.snapshotAndPreparation
    );

  const payloadSizes = measuredSamples.map(
    (sample) => sample.payloadBytes
  );

  const slowDeliveries =
    endToEndLatencies.filter(
      (latency) =>
        latency >= LATENCY_TARGET_MS
    ).length;

  const negativeTransportSamples =
    transportLatencies.filter(
      (latency) => latency < 0
    ).length;

  const invalidTransportSamples =
    transportLatencies.filter(
      (latency) =>
        latency < -(clock.rtt / 2)
    ).length;

  // ------------------------------------------------
  // Reliability results
  // ------------------------------------------------

  console.log(
    "\n=== Reliability Results ===\n"
  );

  console.table({
    "Concurrent clients": CLIENT_COUNT,
    "Start sequence": startSeq,
    "End sequence": endSeq,
    "Deliveries per client": expectedPerClient,
    "Expected total messages": expectedTotal,
    "Received expected messages": totalReceived,
    "Missing deliveries": missingDeliveries,
    "Sequence gaps": totalGaps,
    "Duplicate deliveries": totalDuplicates,
    "Unexpected disconnects": totalDisconnects,
    "Errors": totalErrors,
    "Latency samples": measuredSamples.length,
    "Missing timing metadata": missingTimingSamples,
    "Average payload (KiB)": round(
      average(payloadSizes) / 1024
    ),
  });

  // ------------------------------------------------
  // Latency breakdown
  // ------------------------------------------------

  console.log(
    "\n=== Latency Breakdown ===\n"
  );

  console.table({
    "Original createdAt latency":
      summarize(rawLatencies),

    "Corrected end-to-end":
      summarize(endToEndLatencies),

    "Corrected post-commit":
      summarize(postCommitLatencies),

    "Corrected transport":
      summarize(transportLatencies),

    "Database transaction":
      summarize(transactionLatencies),

    "Snapshot and preparation":
      summarize(snapshotLatencies),
  });

  console.log(
    "\n=== Clock Diagnostics ===\n"
  );

  console.table({
    "Initial offset (ms)": round(clock.offset),
    "Final offset (ms)": round(finalClock.offset),
    "Offset difference (ms)": round(
      offsetDifference
    ),
    "Initial uncertainty (ms)": round(
      clock.rtt / 2
    ),
    "Clock estimates consistent":
      clockEstimateConsistent,
    "Negative transport samples":
      negativeTransportSamples,
    "Outside estimated uncertainty":
      invalidTransportSamples,
  });

  // ------------------------------------------------
  // Identify latency spikes
  // ------------------------------------------------

  const slowest = [...detailedSamples]
    .sort((a, b) => b.endToEnd - a.endToEnd)
    .slice(0, 10);

  console.log(
    "\n=== Slowest 10 Client Deliveries ===\n"
  );

  console.table(
    slowest.map((sample) => ({
      Client: sample.clientId,
      Seq: sample.seq,
      "E2E (ms)": round(sample.endToEnd),
      "Commit-to-client (ms)": round(
        sample.postCommit
      ),
      "Transport (ms)": round(
        sample.transport
      ),
      "Transaction (ms)": round(
        sample.transaction
      ),
      "Snapshot (ms)": round(
        sample.snapshotAndPreparation
      ),
      "Received at": new Date(
        sample.receivedAt
      ).toISOString(),
    }))
  );

  // Group slow deliveries by sequence to identify
  // whether delays affected many clients at once.
  const slowBySequence = new Map<
    number,
    {
      clients: number;
      maxLatency: number;
    }
  >();

  for (const sample of detailedSamples) {
    if (
      sample.endToEnd < LATENCY_TARGET_MS
    ) {
      continue;
    }

    const entry = slowBySequence.get(
      sample.seq
    ) ?? {
      clients: 0,
      maxLatency: 0,
    };

    entry.clients++;

    entry.maxLatency = Math.max(
      entry.maxLatency,
      sample.endToEnd
    );

    slowBySequence.set(sample.seq, entry);
  }

  console.log(
    "\n=== Slow Deliveries by Sequence ===\n"
  );

  console.table(
    [...slowBySequence.entries()]
      .map(([seq, entry]) => ({
        Seq: seq,
        "Affected clients": entry.clients,
        "Max E2E (ms)": round(
          entry.maxLatency
        ),
      }))
      .sort(
        (a, b) =>
          b["Affected clients"] -
          a["Affected clients"]
      )
  );

  // ------------------------------------------------
  // Pass / fail
  // ------------------------------------------------

  const reliabilityPassed =
    expectedPerClient > 0 &&
    totalReceived === expectedTotal &&
    missingDeliveries === 0 &&
    totalGaps === 0 &&
    totalDuplicates === 0 &&
    totalDisconnects === 0 &&
    totalErrors === 0;

  const measurementValid =
    measuredSamples.length === expectedTotal &&
    missingTimingSamples === 0 &&
    clockEstimateConsistent &&
    invalidTransportSamples === 0;

  const latencyPassed =
    measurementValid &&
    endToEndLatencies.length > 0 &&
    slowDeliveries === 0;

  const passed =
    reliabilityPassed &&
    latencyPassed;

  console.log("\n=== Final Verdict ===\n");

  console.table({
    Reliability: reliabilityPassed
      ? "PASS"
      : "FAIL",

    "Measurement validity": measurementValid
      ? "PASS"
      : "FAIL",

    "Estimated end-to-end latency": latencyPassed
      ? "PASS"
      : "FAIL",

    "Slow deliveries": slowDeliveries,

    Overall: passed ? "PASS" : "FAIL",
  });

  console.log(
    passed
      ? "\nPASS: All benchmark checks satisfied."
      : "\nFAIL: One or more benchmark checks were not satisfied."
  );

  process.exitCode = passed ? 0 : 1;
}

main()
  .catch((error) => {
    console.error(
      "\nLoad test failed:",
      error
    );

    process.exitCode = 1;
  })
  .finally(() => {
    stopping = true;

    for (const client of clients) {
      client.socket.terminate();
    }
  });
