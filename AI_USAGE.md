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

An early production benchmark achieved zero delivery loss, zero duplicates, zero sequence gaps and 99.8% sub-second post-commit delivery. The strict all-deliveries latency target was not fully satisfied at this stage.

Subsequent optimizations and production regression
benchmarks satisfied the latency and reliability targets.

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

The initial moderation service used Groq with the openai/gpt-oss-20b model for message classification.
User messages were treated as untrusted data, and model responses were validated using Zod.

This implementation was subsequently extended with local-first hybrid moderation to improve availability
and reduce AI dependency..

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
- Executed a production regression benchmark with 50 concurrent clients following AI Q&A deployment.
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

## December 23–24, 2026 — Additional Features and Finalization

### AI-Assisted Development

- Implemented completed innings summaries using
  deterministically calculated cricket statistics.
- Designed summary caching, response validation,
  request deduplication and deterministic fallbacks.
- Integrated browser speech recognition into the
  AI match assistant.
- Implemented Progressive Web App support.
- Added IndexedDB persistence for public match snapshots.
- Improved offline recovery and reconnection behavior.
- Refined responsive layouts and theme accessibility.
- Configured automated GitHub Actions CI.
- Reviewed dependency vulnerabilities.
- Updated project documentation.

### Developer Verification

- Verified completed innings summaries locally and
  in the deployed application.
- Tested microphone input and transcription.
- Verified offline behavior and connection recovery.
- Confirmed that Chrome offers PWA installation.
- Tested frontend responsiveness and theme contrast.
- Verified production builds and automated tests.
- Confirmed successful GitHub Actions CI execution.

### Design Decisions

- Preserved the existing frontend layout after reviewing
  alternative AI-assisted design suggestions.
- Retained light and dark theme support.
- Avoided introducing Redis or unnecessary distributed
  infrastructure.
- Prioritized reliability, accessibility and documentation
  over additional feature expansion.

## Final AI Architecture

Krikbuzz Live uses a hybrid approach that combines
deterministic cricket logic with Groq-powered AI features.

The configured language model is openai/gpt-oss-20b.

AI enhances the fan experience but is not responsible
for maintaining authoritative match state, calculating
scores, validating cricket rules or settling predictions.

### AI Feature Overview

| Feature | AI responsibility | Fallback |
|---|---|---|
| Commentary | Generate natural-language descriptions | Deterministic commentary |
| Chat moderation | Classify borderline messages | Local decisions remain available; borderline messages fail closed |
| Match Q&A | Answer non-deterministic questions | Refusal or service error |
| Innings summaries | Select factual highlights | Deterministic highlights |

Voice input uses browser speech recognition rather than
the Groq language model.

## Commentary Generation and Reuse

AI commentary is generated before live simulation and
stored alongside scripted deliveries.

All 245 deliveries in the demo match have cached
commentary.

This approach:

- Avoids AI requests during live delivery processing.
- Reduces repeated token consumption.
- Prevents AI latency from delaying score broadcasts.
- Allows simulation to continue during AI outages.
- Reuses commentary across repeated match cycles.

A deterministic commentary generator provides a
fallback when cached commentary is unavailable.

Commentary generation supports dry runs, resumable
batch processing and validated database imports.

## Hybrid Chat Moderation

The original AI-only moderation approach introduced
an availability dependency on the external AI provider.

The final implementation uses local-first moderation:

- Locally accepted messages bypass AI.
- Recognizable abusive messages are blocked locally.
- Borderline messages are classified using Groq.

If the AI provider fails, locally accepted messages
remain available while borderline messages fail closed.

This reduces latency, token usage and unnecessary
external requests.

Local moderation remains heuristic-based and may not
detect every possible form of abuse.

## Deterministic-First Match Assistant

Common match questions are answered directly using
authoritative cricket statistics.

Examples include:

- Current match score
- Leading run scorer
- Leading wicket taker
- Required runs and chase information

Other questions use a structured match context
containing recorded deliveries and computed statistics.

The model does not receive future scripted deliveries.

### Hallucination Mitigation

The following safeguards are implemented:

1. Authoritative match context.
2. Deterministic answers for supported questions.
3. Structured system instructions.
4. Separation of user questions from system instructions.
5. JSON response validation.
6. Numeric grounding checks.
7. Standardized refusal for unsupported questions.

Numeric grounding extracts numeric literals from generated answers, normalizes them and checks them against numerical values present in the authoritative match context.

Answers containing unsupported numeric literals are rejected.

This validation does not independently verify relationships between players and statistics, numbers written entirely in words, or every non-numerical factual claim.

However, matching numeric values alone cannot prove that every statement is factually correct.

For example, a valid score could still be attributed to the wrong player.

Deterministic computation therefore remains the preferred approach for common statistical questions.

## AI-Assisted Innings Summaries

Completed innings summaries are generated from deterministically calculated cricket facts.

The language model assists in selecting relevant highlights rather than calculating match statistics.

Summary generation includes:

- Completed innings validation
- Historical cycle selection
- Structured response validation
- Response caching
- Concurrent request deduplication
- Deterministic fallback highlights

The feature remains separate from the real-time
simulation and WebSocket broadcast path.

## Voice-Assisted Questions

Browser speech recognition allows fans to dictate
questions into the match assistant.

Recognized text can be reviewed and edited before
submission.

Voice input does not bypass authentication,
request validation, rate limiting or grounding checks.

Microphone permission and browser support are required.
The speech recognition provider may also depend on
external services.

Typed questions remain available as an alternative.

## AI Cost and Availability Controls

The application minimizes AI consumption through:

- Pre-generated and cached commentary
- Local-first chat moderation
- Deterministic answers for common questions
- Cached innings summaries
- Per-user request rate limiting
- Bounded output token limits
- Configurable request timeouts
- Disabled automatic provider retries

The live cricket simulation does not depend on
successful AI requests.

## Responsible AI Development Disclosure

ChatGPT was used during development to assist with:

- Architecture planning and design discussions
- Implementation suggestions and code generation
- Cricket rule and scoring logic review
- Database schema and migration guidance
- WebSocket synchronization and recovery
- AI prompt and response validation design
- Unit and integration test development
- Debugging TypeScript and runtime errors
- Dependency vulnerability remediation
- Frontend component development
- Accessibility and responsive layout improvements
- Deployment and CI configuration
- Technical documentation

The developer manually integrated the suggested code,
ran local tests, investigated failures, made design
decisions, verified deployed functionality and evaluated
performance.

AI-generated suggestions were treated as implementation
assistance rather than automatically verified solutions.

The developer remains responsible for understanding,
maintaining and explaining the submitted implementation.