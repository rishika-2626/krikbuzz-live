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

## Prediction and Admin Simulation Architecture

### Prediction Lifecycle

- Predictions are scoped to a user, match, cycle, innings and over.
- API over numbering is zero-based (0–19), while the UI uses 1–20. This is an implementation assumption pending organizer clarification.
- Predictions are accepted for the next eligible over and locked once its first delivery is committed.
- Prediction submission and simulation acquire the same PostgreSQL match row lock using SELECT FOR UPDATE.
- A database uniqueness constraint prevents duplicate predictions.
- Predictions are settled atomically with the final delivery of an over.
- Correct predictions earn 10 points, adjacent buckets earn 3 points, and non-adjacent buckets earn 0 points.
- Partially completed final overs are settled using actual runs scored.
- Predictions for unplayed overs are marked VOID.

### Leaderboard

- Rankings accumulate across match cycles.
- Only settled predictions contribute to points and accuracy.
- Rankings are ordered by total points, correct predictions and user ID.
- RepeatableRead transaction isolation provides a consistent snapshot across aggregation queries.

### Admin Simulation

- The simulation endpoint requires an authenticated ADMIN role.
- Automatic and manual deliveries share a serialized execution queue.
- Database persistence, live-state updates and WebSocket broadcasting execute in sequence.
- Only one manual simulation request may be pending at a time.
- The execution queue is designed for the current single-instance deployment.

### Production Performance Regression Benchmark — December 22, 2026

Environment: Render Frankfurt, Supabase Stockholm.

- Concurrent WebSocket clients: 50
- Measurement duration: 60 seconds
- Deliveries per client: 30
- Expected messages: 1,500
- Received messages: 1,500
- Missing messages: 0
- Sequence gaps: 0
- Duplicate messages: 0
- Unexpected disconnects: 0
- Average payload: 1.12 KiB

| Latency metric | Result |
|---|---:|
| Average end-to-end | 323.18 ms |
| P50 end-to-end | 314 ms |
| P95 end-to-end | 359 ms |
| P99 end-to-end | 418 ms |
| Maximum end-to-end | 569 ms |
| Average post-commit | 95.38 ms |
| Average database transaction | 227.8 ms |
| Average snapshot preparation | 0.13 ms |

All 1,500 measured deliveries completed within one second.

Clock estimates were consistent, with an initial estimated uncertainty of 91 ms.

Benchmark verdict: PASS for reliability, measurement validity and estimated end-to-end latency.

Limitations: This benchmark represents a single 60-second run from one client machine under observed network conditions. It does not guarantee universal sub-second latency or establish performance under heavy concurrent prediction submission and settlement workloads.

## Realtime Chat and AI Moderation

Chat messages are submitted through an authenticated REST endpoint and delivered through the existing match WebSocket connection.

### Message lifecycle

1. Authenticate the user and verify the FAN role.
2. Enforce a sliding-window rate limit of five attempts per ten seconds per user.
3. Validate the message body and match existence.
4. Classify the message using Groq AI moderation.
5. Persist approved messages in PostgreSQL.
6. Broadcast the persisted message to connected match subscribers.

Abusive messages return HTTP 422. Rate-limited requests return HTTP 429 with a Retry-After header. Moderation failures return HTTP 503, ensuring fail-closed behaviour.

Chat events use independent UUIDs rather than cricket ball sequence numbers. Recent chat history is available through a bounded REST endpoint returning up to 50 messages.

### Trade-offs and limitations

- Rate limiting is in-memory and designed for a single server instance.
- AI moderation may produce false positives or false negatives.
- Prompt-injection resistance is not a complete security guarantee.
- Chat availability depends on the AI provider's availability and quota.
- Slow or replaying WebSocket clients may miss chat events and recover recent messages through the history endpoint.
- Database persistence and WebSocket broadcasting are not atomic.

### Production regression benchmark — December 22, 2026

- Concurrent WebSocket clients: 50
- Duration: 60 seconds
- Expected and received deliveries: 1,500
- Missing deliveries, sequence gaps, duplicates and disconnects: 0
- Average corrected end-to-end latency: 337.73 ms
- P95 latency: 402.5 ms
- P99 latency: 435.5 ms
- Maximum latency: 452.5 ms
- Deliveries exceeding or reaching one second: 0
- Average payload: 1.25 KiB
- Clock synchronization uncertainty: approximately 91.5 ms
- Overall verdict: PASS

This benchmark verifies the deployed cricket delivery path after chat integration. It does not establish performance under sustained concurrent AI moderation traffic.

## AI Match Question Answering

### Request Lifecycle

1. Authenticate the fan using JWT and verify the current database user.
2. Enforce fan-only access and a sliding-window limit of three requests per 60 seconds per user.
3. Validate the question using a strict Zod schema with a maximum length of 300 characters.
4. Retrieve a consistent snapshot of the current match cycle.
5. Construct structured context containing recorded scores, player statistics, deterministic player rankings, chase information, match results and recent deliveries.
6. Send the structured context and question to Groq.
7. Validate the structured AI response before returning the answer.

### Grounding Strategy

The AI assistant uses committed match facts rather than external knowledge. Player rankings and cricket statistics are calculated deterministically by the backend.

The context excludes future scripted deliveries and includes only information available at the snapshot sequence.

The assistant is instructed to refuse questions that cannot be answered using the supplied facts. Responses marked as unanswerable are replaced with a deterministic refusal.

### Failure Handling

- Invalid requests return HTTP 400.
- Unauthenticated requests return HTTP 401.
- Unauthorized roles return HTTP 403.
- Unknown matches return HTTP 404.
- Rate-limited requests return HTTP 429.
- Provider failures and invalid AI responses return HTTP 503.

AI inference is asynchronous and does not execute inside the simulation transaction or WebSocket broadcast pipeline.

### Trade-offs and Limitations

- Context contains aggregate statistics and the latest 12 deliveries rather than the complete historical delivery log.
- Answers represent the match state at the time the snapshot was retrieved.
- Structured output validation does not guarantee factual correctness.
- Prompt instructions mitigate prompt injection but do not eliminate it.
- Rate limiting is process-local and resets when the server restarts.
- Multiple users can collectively exhaust the shared AI provider quota.
- No vector database or external retrieval infrastructure is required for the current implementation.

## Final Backend Production Benchmark

**Date:** December 22, 2026

**Environment:** Render production server with Supabase PostgreSQL.

**Workload:** 50 concurrent WebSocket clients for 60 seconds, following integration of predictions, leaderboard, AI commentary, moderated chat and AI Q&A.

| Metric | Result |
|---|---:|
| Concurrent clients | 50 |
| Deliveries per client | 30 |
| Expected messages | 1,500 |
| Received messages | 1,500 |
| Missing deliveries | 0 |
| Sequence gaps | 0 |
| Duplicate deliveries | 0 |
| Unexpected disconnects | 0 |
| Errors | 0 |
| Missing timing metadata | 0 |
| Average payload | 1.17 KiB |
| Average end-to-end latency | 333.20 ms |
| P50 end-to-end latency | 318 ms |
| P95 end-to-end latency | 386 ms |
| P99 end-to-end latency | 507 ms |
| Maximum end-to-end latency | 507 ms |
| Average post-commit latency | 101.73 ms |
| Average database transaction latency | 231.47 ms |
| Average snapshot preparation latency | 0.27 ms |
| Deliveries exceeding 1 second | 0 |
| Initial clock uncertainty | 89 ms |
| Clock offset drift | 0.5 ms |

**Verdict:** PASS — reliability, measurement validity and estimated end-to-end latency checks all satisfied.

All 1,500 measured client deliveries arrived within one second during this benchmark.

These results demonstrate performance under the tested conditions and do not constitute a universal latency guarantee. The clients were generated from a single load-testing machine, and sustained concurrent AI workloads were not independently established by this benchmark.

## AI Resilience and Grounding

### Hybrid Chat Moderation

Chat moderation uses a local-first approach to reduce
latency and dependency on the external AI provider.

Messages are classified locally into three categories:

- SAFE: Accepted without an AI request.
- BLOCK: Rejected immediately for recognizable abuse.
- REVIEW: Sent to Groq for contextual moderation.

If the AI provider is unavailable:

- Locally accepted messages continue to work.
- Locally blocked messages remain blocked.
- Borderline messages requiring AI review fail closed.

Accepted messages are persisted in PostgreSQL before
being broadcast through the shared WebSocket connection.

This improves availability and reduces AI token usage.
Local moderation is heuristic-based and cannot guarantee
detection of every form of abuse.

Chat moderation uses a three-stage decision pipeline:

- **SAFE:** Messages that do not trigger local moderation rules are accepted without an external AI request.
- **BLOCK:** Explicit abusive patterns are rejected locally with HTTP 422.
- **REVIEW:** Potentially abusive or ambiguous messages are evaluated by the Groq AI moderation service.

If the AI provider becomes unavailable, locally accepted messages continue to work, explicitly blocked messages remain rejected, and messages requiring AI review receive HTTP 503.

This reduces external API dependency, latency and token consumption.

**Trade-off:** Local pattern matching cannot detect every form of abuse, contextual harassment or deliberate evasion. A locally accepted message is not guaranteed to be harmless. A production-scale implementation would require more comprehensive moderation.

### Grounded AI Match Q&A

The match assistant uses a deterministic-first architecture.

1. Authenticate the fan and enforce per-user rate limits.
2. Validate and normalize the submitted question.
3. Build an authoritative match context from recorded
   deliveries and computed cricket statistics.
4. Attempt to answer supported questions deterministically.
5. For other questions, send the structured context to Groq.
6. Validate the AI response against the expected JSON format.
7. Reject answers containing unsupported numeric values.
8. Return the answer or a standardized refusal.

Common questions, including the current score, leading
run scorer, wicket leaders and chase requirements, can
be answered without an external AI request.

Future scripted deliveries are never provided to the model.

Numeric grounding is an additional safeguard rather than
a complete factual verification system. A supported number
may still be associated with an incorrect player or statistic.
Deterministic answers therefore provide stronger guarantees
for supported questions.

Common statistical questions are answered directly from the authoritative match snapshot, including:

- Current score
- Top run scorer
- Leading wicket taker
- Current innings wickets
- Chase target
- Remaining runs and deliveries
- Match result

Unrecognized questions are delegated to the AI provider with structured, recorded match facts.

Common statistical questions remain available during AI provider outages.

### Numerical Grounding

AI-generated answers undergo numerical validation before being returned to the user.

Numerical values are checked against recorded batting, bowling, innings, chase, result and recent delivery statistics. Internal sequence numbers and cycle identifiers are excluded from the supported numerical values.

Answers containing unsupported numerical values are replaced with a standard insufficient-information response.

**Trade-off:** Numerical membership validation does not guarantee semantic correctness. A supported statistic may still be attributed to the wrong player, and numbers expressed as words may bypass validation. Deterministic answers provide stronger factual guarantees for supported question types.

### Prediction Over-Numbering Contract

The prediction API and serialized ball events use the same zero-based over indices:

- Valid API indices: 0–19.
- User-facing over numbers: 1–20.
- Over numbering resets to 0 at the start of each innings.
- Predictions are locked when the first delivery of the corresponding over is committed.
- Prediction uniqueness includes the match cycle, innings and over index.

The frontend converts an over index to a display number by adding one, while retaining the original index in API requests.

This convention is a documented implementation assumption pending clarification from the challenge organizers.

Regression tests cover valid and invalid indices, prediction locking, next-over eligibility, innings transitions and the final T20 over.

## Frontend Architecture

The frontend is implemented using React, TypeScript,
Vite and Tailwind CSS.

The application is served by the Express backend in
production, providing a single deployment origin for
the frontend, REST API and WebSocket connection.

### Component Organization

The frontend separates presentation, state management,
API communication and cricket-specific formatting.

- Live scoreboard and chase status
- Batting and bowling scorecards
- Ball-by-ball commentary with filters
- Over predictions
- Automatically refreshed leaderboard
- Real-time fan chat
- Grounded AI match assistant
- Role-protected administrative controls
- Completed innings summaries
- Light and dark themes

The application supports responsive mobile and desktop
layouts, keyboard navigation, accessible form controls,
loading states, error states and empty states.

### Shared WebSocket Connection

A single WebSocket connection carries both live ball
events and chat events.

Ball events use monotonically increasing sequence numbers
to detect duplicate or missing deliveries.

Chat events are routed separately and do not advance
the ball delivery sequence cursor.

This avoids maintaining independent WebSocket
connections for each real-time feature.

### Client-Side State Synchronization

The client initially retrieves an authoritative match
snapshot through the REST API.

Subsequent ball deliveries include compact match updates.

The client applies consecutive updates locally rather
than requesting a complete match snapshot after every ball.

If an update cannot be applied safely, the client
retrieves an authoritative snapshot and reconciles
buffered updates.

### Connection Recovery

The client handles:

- Unexpected WebSocket closure
- Missing delivery sequences
- Duplicate deliveries
- Browser offline and online events
- Silent connection failures
- Server restarts
- Temporary REST API failures

Reconnection uses exponential backoff with a bounded
maximum delay.

A watchdog detects inactive WebSocket connections.

The connection indicator informs fans whether the
application is connected, reconnecting or disconnected.

## Additional Features

### Completed Innings Summaries

Completed innings can be summarized through a
cycle-specific REST endpoint.

GET /api/matches/:id/innings/:innings/summary?cycle=:cycle

Summary candidates are constructed deterministically from
recorded scores and player statistics.

AI assists in selecting relevant highlights rather than
being responsible for calculating cricket statistics.

The service supports:

- Completed historical innings
- Deterministic fallback highlights
- Response caching
- Bounded cache memory
- Concurrent request deduplication
- Input validation
- AI provider failure recovery

Summary generation is independent of the live delivery
processing path.

### Voice-Assisted Match Questions

Fans can dictate questions using browser speech recognition.

Recognized speech populates the existing question input.
The fan can review or edit the question before submission.

Voice questions use the same authenticated, rate-limited
and grounded Q&A endpoint as typed questions.

Browser support, microphone permission and speech
recognition availability determine whether this feature
can be used. Typed input remains available.

### Progressive Web Application

Krikbuzz Live supports installation as a Progressive Web App.

A service worker caches application shell assets.

Public match snapshots are stored locally using IndexedDB,
allowing previously viewed match information to remain
available when the network is unavailable.

The application distinguishes cached match information
from a live connection.

When connectivity returns, the client synchronizes with
the authoritative backend state.

Offline prediction submissions, chat messages and AI
questions are not queued for automatic submission.

Authenticated API responses are not included in the
public match snapshot cache.

## Continuous Integration

GitHub Actions provides automated verification of the
application on repository changes.

The CI pipeline includes:

- Dependency installation using lockfiles
- Node.js 22 environment setup
- Isolated PostgreSQL 17 test database
- Database migration verification
- Prisma client generation
- TypeScript compilation
- Frontend production build
- Backend unit tests
- Backend integration tests
- Production dependency vulnerability audits

Integration tests require a local test database and
include safeguards against accidental execution against
the production database.

The production database and deployment credentials are
not required for the automated test pipeline.

## Production Performance Validation

### Production Regression Benchmark — December 22, 2026

The deployed application was tested using 50 concurrent
WebSocket clients over a 60-second measurement window.

| Metric | Result |
|---|---:|
| Concurrent clients | 50 |
| Deliveries per client | 30 |
| Expected deliveries | 1,500 |
| Received deliveries | 1,500 |
| Missing deliveries | 0 |
| Duplicate deliveries | 0 |
| Sequence gaps | 0 |
| Unexpected disconnects | 0 |
| Errors | 0 |
| Average payload | 1.16 KiB |
| Average corrected E2E latency | 325.37 ms |
| P50 corrected E2E latency | 320.5 ms |
| P95 corrected E2E latency | 401.5 ms |
| P99 corrected E2E latency | 415.5 ms |
| Maximum corrected E2E latency | 549.5 ms |
| Deliveries taking 1 second or longer | 0 |
| Overall verdict | PASS |

Clock synchronization was performed before and after
the benchmark.

The estimated initial clock uncertainty was 90.5 ms,
with an observed clock offset difference of 1.5 ms
between synchronization measurements.

These results demonstrate reliable delivery under the
measured workload. They do not represent a guarantee
of identical performance at larger concurrency levels.

This benchmark predates the final optional feature
additions. A final regression benchmark should be
recorded separately.

### Frontend Quality Validation

A local production-preview Lighthouse audit achieved:

| Category | Score |
|---|---:|
| Performance | 99 |
| Accessibility | 100 |
| Best Practices | 100 |
| SEO | 100 |

Responsive layouts, mobile viewport overflow, theme
contrast and WebSocket reconnection were also tested
manually.

Lighthouse results are environment-dependent and do not
constitute a complete accessibility certification.

## Scalability and Engineering Trade-offs

The current deployment intentionally uses a single
application instance to minimize operational complexity
and infrastructure costs.

### Expected Bottlenecks at 100,000 Concurrent Fans

1. WebSocket connection capacity

   Each connected fan consumes memory, connection state,
   file descriptors and network resources.

2. Broadcast fan-out

   Every committed delivery must be distributed to all
   subscribed clients.

   With an average payload of approximately 1.16 KiB and
   one delivery every two seconds, broadcasting to
   100,000 fans would require approximately 475 Mbps of
   outbound application payload bandwidth, excluding
   protocol overhead.

3. In-memory state

   Live match state, rate limiters and certain response
   caches are maintained within the application process.

   Multiple application instances would require a
   coordinated state and rate-limiting strategy.

4. Database growth

   Historical deliveries are persisted for replay.
   Storage requirements increase as the simulation runs.

5. External AI quotas

   Concurrent AI questions and borderline moderation
   requests can exhaust provider quotas.

### Proposed Scaling Strategy

A larger production deployment could introduce:

- Multiple WebSocket gateway instances
- A shared publish-subscribe mechanism
- Distributed rate limiting
- A dedicated simulation worker
- Shared caching infrastructure
- Database connection pooling
- Historical delivery partitioning and archival
- Monitoring and distributed tracing

These are proposed improvements rather than implemented
dependencies.

Redis and distributed infrastructure were deliberately
excluded from the current implementation because the
measured workload does not require their operational
complexity.

### Final Production Benchmark — December 26, 2026

The final deployed application was tested following
completion of the frontend, AI bonus features, PWA
support and React lifecycle improvements.

| Metric | Result |
|---|---:|
| Concurrent clients | 50 |
| Measurement window | 60 seconds |
| Expected deliveries | 1500 |
| Received deliveries | 1500 |
| Delivery reliability | 100% |
| Missing deliveries | 0 |
| Duplicate deliveries | 0 |
| Sequence gaps | 0 |
| Unexpected disconnects | 0 |
| Errors | 0 |
| Missing timing metadata | 0 |
| Average payload | 1.24 KiB |
| Average corrected E2E latency | 344.54 ms |
| P50 latency | 344 ms |
| P95 latency | 418 ms |
| P99 latency | 432 ms |
| Maximum latency | 500 ms |
| Average database transaction | 221.33 ms |
| Average snapshot preparation | 0.13 ms |
| Average post-commit latency | 123.21 ms |
| Deliveries at or above 1000 ms | 0 |
| Initial clock uncertainty | 82 ms |
| Clock offset difference | 6 ms |
| Overall verdict | PASS |

All reliability, measurement validity and latency
checks passed under the measured workload.

These measurements demonstrate performance with
50 concurrent WebSocket clients and do not imply
equivalent performance at arbitrary concurrency.