# AI Usage Log — Krikbuzz Live

## AI Tool Used

ChatGPT — development guidance, architecture discussions, implementation assistance, debugging and code review.

## December 21, 2026 — Day 1

### Project Planning
- Discussed challenge requirements and implementation priorities.
- Evaluated technology stack and hosting options.
- Designed a modular backend architecture.
- Planned the development schedule.

### Backend Foundation
- Assisted with Express and TypeScript configuration.
- Provided guidance for native WebSocket integration.
- Assisted with environment configuration and Git setup.

### Database
- Assisted with Prisma and Supabase configuration.
- Helped troubleshoot dependency vulnerabilities and Prisma configuration issues.
- Reviewed the User schema and database migration process.

### Authentication and Authorization
- Assisted with JWT authentication, bcrypt password hashing and Zod validation.
- Provided implementation guidance for authentication controllers, services and middleware.
- Reviewed role-based access control and security considerations.

### Deployment
- Assisted with Render build configuration and environment variables.
- Provided commands for manual production verification.

### Infrastructure Hardening
- Reviewed database security and environment isolation.
- Assisted with RLS migration and Data API restrictions.
- Guided local PostgreSQL setup using Docker.
- Discussed uptime monitoring and free-tier hosting limitations.

### Verification
The developer executed the setup commands, applied migrations, tested authentication endpoints, verified WebSocket connections and confirmed production deployment.

AI-assisted implementation decisions and generated code are reviewed and tested during development. Final implementation responsibility remains with the developer.

### Match APIs and frontend development

AI assistance was used for:
- Designing player batting and bowling statistics.
- Implementing consistent match snapshots and match listing APIs.
- Writing REST API integration tests.
- Configuring React, TypeScript, Tailwind CSS and Vite proxy.
- Designing a reusable frontend API client.
- Implementing WebSocket sequence tracking, duplicate detection,
  reconnection and request coalescing.
- Resolving React ESLint errors.

Developer verification:
- All 118 backend tests passed.
- Frontend production build and ESLint checks passed.
- Verified live score updates across multiple browser tabs.
- Tested backend restart and automatic frontend reconnection.
- Verified persistence of match state and sequence numbers.

Known trade-offs:
- Frontend refreshes authoritative REST snapshots upon receiving
  WebSocket deliveries, introducing additional HTTP requests.
- API types are maintained separately in frontend and backend.
- Silent WebSocket disconnections require heartbeat detection.
- Formal 50-client performance testing remains pending.


### Live scoreboard optimization

- Extended live WebSocket events with authoritative match snapshots.
- Reused the existing server-side scoring and player statistics logic.
- Eliminated per-delivery frontend REST requests.
- Preserved historical replay compatibility and sequence validation.
- Added protection against stale snapshot responses.
- Verified using Chrome DevTools that the scoreboard
  continues updating without additional Fetch/XHR requests.

Trade-offs:
- Larger WebSocket payloads due to complete snapshots.
- One server-side snapshot calculation per delivery.
- Heartbeat detection and snapshot failure recovery remain pending.
- Performance with 50 concurrent clients is yet to be measured.


### WebSocket reliability improvements

- Implemented native WebSocket ping/pong heartbeat.
- Added automatic initial snapshot retries.
- Implemented exponential reconnection backoff.
- Preserved delivery broadcasting when snapshot generation fails.
- Added explicit replay completion acknowledgment.
- Implemented conditional recovery snapshot requests.
- Added frontend inactivity watchdog.
- Added timer, request and socket cleanup.

Verification:
- Unresponsive WebSocket client terminated after 36.2 seconds.
- Frontend recovered automatically from backend unavailability.
- Simulated snapshot failures preserved sequence continuity.
- Recovery requests verified using Chrome DevTools.
- Backend suspension tested using SIGSTOP and SIGCONT.
- Frontend recovered without manual page refresh.

Limitations:
- Browser background timer throttling may delay detection.
- Automated reliability and concurrent-client tests remain pending.

### Automated WebSocket load testing

- Developed a configurable-target load testing script
  using 50 independent native WebSocket clients.
- Added replay synchronization, sequence validation,
  latency percentiles and payload measurements.
- Executed a 60-second local benchmark.

Actual results:
- 1500/1500 expected messages received.
- Average latency: 17.65 ms.
- P95 latency: 25 ms.
- Maximum latency: 28 ms.
- Zero missing deliveries, duplicates, gaps,
  disconnects or errors.

Result: PASS (local environment).
Production verification remains pending.

### Realtime Performance Optimization

AI assistance was used to:

- Analyze production latency measurements and identify database snapshot overhead.
- Design clock-corrected load testing and latency instrumentation.
- Implement recoverable in-memory match state.
- Design compact WebSocket update contracts.
- Implement sequence-aware frontend state reconstruction and recovery buffering.
- Develop full-match reconstruction and payload-size tests.
- Optimize broadcast serialization and backpressure checks.
- Interpret benchmark results and document performance limitations.

Verification included local builds, 144 automated tests, deterministic match reconstruction, local load testing and production load testing with 50 concurrent WebSocket clients.

The final production benchmark achieved zero delivery loss, zero duplicates, zero sequence gaps and 99.8% sub-second post-commit delivery. The strict all-deliveries latency target was not fully satisfied.

## Day 2 — December 22, 2026

### AI Assistance

- Designed prediction schema, database constraints and scoring logic.
- Assisted with transactional prediction locking and automatic settlement.
- Designed cumulative leaderboard aggregation and consistent read isolation.
- Assisted with integration tests, concurrent request testing and edge-case coverage.
- Resolved Vitest API compatibility issues.
- Designed a shared execution queue for automatic and admin-triggered simulation.
- Assisted with production migration, deployment verification and benchmark interpretation.

### Developer Verification

- Ran local unit and integration tests.
- Verified prediction submission, duplicate rejection and over locking.
- Independently queried persisted deliveries to verify actual over runs and awarded points.
- Tested admin authentication and manual simulation.
- Applied the production prediction migration.
- Deployed the updated backend to Render.
- Executed a production load test with 50 concurrent WebSocket clients.

### Results

The production benchmark received all 1,500 expected messages without losses, duplicates, sequence gaps or unexpected disconnects.

Average estimated end-to-end latency was 323.18 ms, P95 was 359 ms, and maximum latency was 569 ms. All benchmark checks passed.

### AI Commentary Quality Assurance

- Generated commentary for 245 scripted deliveries
  using Groq's openai/gpt-oss-20b model.
- Used structured JSON and Zod response validation.
- Implemented resumable generation and rate-limit pacing.
- Inspected generated commentary for factual accuracy.
- Identified and corrected unsupported cumulative
  statistics, incorrect wicket attribution, and
  incorrect extras descriptions.
- Retained deterministic fallback commentary.
- No AI requests are required during live ball delivery.
- Structural validation and keyword checks do not
  guarantee complete factual accuracy.

  ### Day 2 — AI Chat Moderation

AI assistance was used to design and implement structured chat moderation, response validation, sliding-window rate limiting, chat persistence, WebSocket broadcasting and automated tests.

The moderation service uses Groq with the openai/gpt-oss-20b model. User messages are treated as untrusted data, and model responses are validated using Zod.

Six real moderation test cases were executed, covering positive reactions, sporting criticism, personal abuse, threats and prompt injection containing abuse. All six passed, with an average response latency of approximately 517 ms.

Automated tests use mocked AI responses to avoid consuming API quota and to verify deterministic failure handling.

A production regression benchmark after chat deployment successfully delivered all 1,500 expected cricket events to 50 concurrent clients, with a maximum estimated end-to-end latency of 452.5 ms.

### Day 2 — AI Match Q&A and Backend Regression Testing

AI assistance was used for:

- Designing a grounded match context using authoritative database snapshots.
- Implementing deterministic player rankings and handling tied leaders.
- Developing structured AI prompts and response validation.
- Designing refusal behavior for unavailable information and prompt injection attempts.
- Implementing request validation, authentication and per-user rate limiting.
- Designing unit tests and API integration tests, including concurrent request handling.
- Reviewing production benchmark results and documenting implementation limitations.

Developer verification:

- Tested the actual Groq provider with seven representative questions.
- Observed successful responses for all seven requests, with an average response time of approximately 642 ms.
- Verified refusals for unavailable weather information, future deliveries and a prompt injection attempt.
- Completed all seven local Q&A API smoke checks.
- Executed the final production WebSocket benchmark with 50 concurrent clients.
- Verified receipt of all 1,500 expected deliveries without loss, duplication, sequence gaps or unexpected disconnections.
- Recorded an average end-to-end latency of 333.2 ms and a maximum of 507 ms.

Known limitations include shared AI provider quotas, process-local rate limiting, limited historical context and the absence of independent semantic verification for every generated answer.

## Day 2 — AI Resilience and Contract Verification

**Date:** December 22, 2026

### AI-assisted development

- Designed a hybrid local and AI-based chat moderation pipeline.
- Implemented deterministic responses for common cricket statistics.
- Added numerical grounding validation for AI-generated answers.
- Developed unit and integration tests for provider outages, unsupported statistics and deterministic responses.
- Extended prediction integration tests to verify zero-based over numbering and innings boundaries.
- Used AI assistance to diagnose regression test failures caused by changes in question routing.

### Developer verification

- Executed local unit and integration tests.
- Verified that common match questions bypass the external AI provider.
- Verified that messages accepted by local moderation remain available during provider outages.
- Verified that unsupported numerical claims produce a standard refusal.
- Verified that authentication and rate-limiting behavior remain unchanged.
- Verified prediction numbering consistency with serialized ball events.

### Design decisions and limitations

- Local moderation reduces provider dependency but cannot guarantee comprehensive abuse detection.
- Numerical grounding is a defensive validation layer rather than complete factual verification.
- Deterministic answers are preferred wherever authoritative match statistics are sufficient.
- Zero-based over numbering is retained consistently across backend interfaces.
- No database schema changes were required for these improvements.