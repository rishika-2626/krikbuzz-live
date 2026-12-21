# Architecture

## Historical Ball Storage and Retention

### Decision

Retain all historical ball occurrences throughout the
challenge evaluation period, subject to storage monitoring.

### Storage Optimization

Detailed delivery facts are stored once in ScriptBall.
Each Ball occurrence references its corresponding script
delivery instead of duplicating all cricket information.

### Production Measurements — December 21, 2026

- Stored deliveries: 6,946
- Ball table and indexes: 942,080 bytes
- Average storage per delivery: 135.63 bytes
- Total database size: 12,441,267 bytes
- Observed average delivery interval: 2.001 seconds
- Missing sequence numbers: 0

### Projected Growth

At one delivery every two seconds:

- 43,200 deliveries per day
- Approximately 5.86 MB of ball storage per day
- Approximately 240 MB of additional ball storage
  over 41 days

Projected total database size is approximately 253 MB,
excluding future feature growth.

### Replay Memory Management

Historical REST responses use cursor-based batches
of 500 deliveries, a fixed high-water sequence number,
and HTTP backpressure handling.

WebSocket replay also uses bounded batches and
buffers concurrent live deliveries.

### Trade-offs

- Full retention preserves historical replay semantics.
- Storage grows linearly with generated deliveries.
- Large replay requests still consume bandwidth and time.
- Storage must be monitored throughout the evaluation.
- Retention policies will only be introduced if necessary
  and compatible with challenge requirements.

  ## WebSocket Performance Benchmark

### Local Load Test — December 21, 2026

Environment:
- Local macOS development machine
- Node.js 22
- PostgreSQL running in Docker
- 50 independent native WebSocket clients
- 60-second measurement window
- 2-second simulation interval

Command:
npm run test:load

| Metric | Result |
|---|---:|
| Concurrent clients | 50 |
| Connection setup time | 63 ms |
| Start sequence | 1755 |
| End sequence | 1785 |
| Deliveries per client | 30 |
| Expected messages | 1500 |
| Received messages | 1500 |
| Delivery success rate | 100% |
| Missing deliveries | 0 |
| Sequence gaps | 0 |
| Duplicate deliveries | 0 |
| Unexpected disconnects | 0 |
| Errors | 0 |
| Average latency | 17.65 ms |
| P95 latency | 25 ms |
| P99 latency | 27 ms |
| Maximum latency | 28 ms |
| Deliveries >= 1000 ms | 0 |
| Average payload | 6.06 KiB |

Result: PASS

All 50 concurrent clients received every expected
delivery within the required one-second threshold.

### Methodology

- Wait for replay completion on all clients.
- Measure steady-state live delivery performance.
- Use authoritative server sequence boundaries
  to calculate expected deliveries.
- Detect missing, duplicate and out-of-order events.
- Measure latency using persisted delivery timestamps
  and client receipt timestamps.

### Limitations

- This benchmark measures local performance.
- Production network and database latency may differ.
- Distributed clock differences can affect latency
  measurements in remote environments.
- Sustained high concurrency and simultaneous
  reconnection storms require additional testing.

  ### In-memory snapshot optimization

The initial implementation reconstructed the match
snapshot from PostgreSQL after every committed delivery.

The optimized implementation maintains a bounded,
recoverable in-memory representation of the current
match cycle. PostgreSQL remains the authoritative
source of truth.

The cache is initialized from persistent state on
startup, updated only after successful transactions,
reset on cycle transitions, and rebuilt when sequence
inconsistencies are detected.

Production benchmark:
- Concurrent WebSocket clients: 50
- Duration: 60 seconds
- Expected and received deliveries: 1,500
- Missing deliveries: 0
- Duplicate deliveries: 0
- Unexpected disconnects: 0
- Average snapshot preparation: 171.87 ms -> 0.27 ms
- Average E2E latency: 639.69 ms -> 468.46 ms
- P95 E2E latency: 945 ms -> 757 ms
- Deliveries below 1s E2E: 97.47%
- Deliveries below 1s post-commit: 98.60%

The optimization eliminated 99.84% of snapshot
preparation latency while maintaining delivery
reliability.

Intermittent transport delays remain. The strict
all-deliveries-under-one-second benchmark has not
yet passed.

## Realtime Performance Optimization

The realtime pipeline was optimized through measured, incremental changes while preserving authoritative server-side scoring, ordered delivery and historical replay.

### Optimizations

- Bounded-memory historical replay with backpressure protection.
- Elimination of per-delivery frontend REST requests.
- Recoverable in-memory match state initialized from PostgreSQL.
- Compact WebSocket updates containing authoritative scores and changed player records.
- Sequence-aware frontend reconstruction with bounded recovery buffering.
- Single JSON serialization per live broadcast, reused across subscribers.

### Production Benchmark

Environment:

- Application: Render, Frankfurt.
- Database: Supabase, Stockholm.
- Concurrent WebSocket clients: 50.
- Measurement duration: 60 seconds.
- Delivery interval: approximately 2 seconds.
- Expected messages: 1,500.
- Latency measurements corrected using server clock synchronization.

| Metric | Baseline | Optimized | Improvement |
|---|---:|---:|---:|
| Average payload | 7.53 KiB | 1.21 KiB | 83.93% reduction |
| Average E2E latency | 639.69 ms | 368.89 ms | 42.33% reduction |
| P95 E2E latency | 945 ms | 596.5 ms | 36.88% reduction |
| P99 E2E latency | 1,393 ms | 845.5 ms | 39.30% reduction |
| Average post-commit latency | 426.93 ms | 149.79 ms | 64.91% reduction |
| Average snapshot preparation | 171.87 ms | 0.43 ms | 99.75% reduction |
| E2E deliveries exceeding or equal to 1 second | 63 | 4 | 93.65% reduction |

### Reliability Results

- Expected messages: 1,500.
- Received messages: 1,500.
- Missing deliveries: 0.
- Duplicate deliveries: 0.
- Sequence gaps: 0.
- Unexpected disconnects: 0.
- Delivery reliability: 100%.
- Sub-second end-to-end deliveries: 99.73%.
- Sub-second post-commit deliveries: 99.80%.

### Correctness Verification

All 144 automated backend and cross-layer tests passed. Compact update reconstruction was verified across two complete deterministic match cycles, comparing reconstructed frontend state against the authoritative backend snapshot after every delivery.

A separate serialization test across 245 deliveries demonstrated an 83.75% average payload reduction.

### Limitations

The strict production latency benchmark failed because four end-to-end deliveries exceeded one second. Maximum observed end-to-end latency was 2,489.5 ms.

The remaining latency spikes were concentrated in individual client deliveries rather than shared snapshot processing. Their precise network-level cause has not been established.

Clock synchronization provides estimated one-way latency with approximately 101.5 ms initial uncertainty.

These results represent a single 60-second production benchmark with 50 connections originating from one load-test machine, rather than a universal latency guarantee or a long-duration distributed load test.

The implementation prioritizes reliable delivery, authoritative scoring, bounded memory consumption and practical performance within the deployment constraints.