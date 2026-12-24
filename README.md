# Krikbuzz Live

[![CI](https://github.com/rishika-2626/krikbuzz-live/actions/workflows/ci.yml/badge.svg)](https://github.com/rishika-2626/krikbuzz-live/actions/workflows/ci.yml)

A real-time cricket match centre featuring live scores, interactive predictions, moderated fan chat and AI-powered match insights.

Built for the AccioJob Full Stack Developer Build Challenge.

**Live Application:** https://krikbuzz-live-17v9.onrender.com

**Repository:** https://github.com/rishika-2626/krikbuzz-live

## Overview

Krikbuzz Live simulates a continuous T20 cricket match between Mumbai Mavericks and Chennai Titans. Deliveries are generated approximately every two seconds, persisted in PostgreSQL and broadcast to connected clients through native WebSockets.

The application combines authoritative server-side cricket scoring, reliable event replay, interactive fan engagement and grounded AI features within a single full-stack deployment.

## Features

| Feature | Status |
|---|---|
| Continuous cricket simulation | Implemented |
| Live scoreboard and player statistics | Implemented |
| Native WebSocket streaming | Implemented |
| Historical ball replay | Implemented |
| Automatic reconnection and recovery | Implemented |
| JWT authentication and role-based authorization | Implemented |
| Over predictions and automatic settlement | Implemented |
| Cumulative leaderboard | Implemented |
| Real-time fan chat | Implemented |
| Hybrid AI chat moderation | Implemented |
| AI-assisted ball commentary | Implemented |
| Grounded AI match Q&A | Implemented |
| Admin-triggered simulation | Implemented |
| AI innings summaries | Implemented |
| Responsive and accessible interface | Implemented |
| Light, dark and system themes | Implemented |
| Voice input for Ask AI | Implemented |
| Installable PWA | Implemented |
| Offline scorecard recovery | Implemented |
| GitHub Actions CI | Implemented |
| Multi-instance Redis broadcasting | Not implemented |
| Wicket push notifications | Not implemented |

## Technology Stack

| Layer | Technology |
|---|---|
| Frontend | React, TypeScript, Vite |
| Styling | Tailwind CSS, Lucide React |
| Backend | Node.js 22, Express, TypeScript |
| Realtime communication | Native WebSockets (`ws`) |
| Database | PostgreSQL |
| ORM | Prisma |
| Authentication | JWT, bcrypt |
| Validation | Zod |
| AI provider | Groq |
| AI model | openai/gpt-oss-20b |
| Offline storage | IndexedDB |
| PWA | Vite PWA, Workbox |
| Testing | Vitest, Supertest |
| CI | GitHub Actions |
| Deployment | Render and Supabase |

## System Architecture

```mermaid
flowchart TD
    Browser["React Client / PWA"]
    API["Express REST API"]
    WS["Native WebSocket Server"]
    Simulator["Cricket Simulation Engine"]
    State["Recoverable In-Memory Match State"]
    DB[("PostgreSQL / Supabase")]
    AI["Groq AI"]
    Offline[("IndexedDB")]

    Browser <-->|HTTP| API
    Browser <-->|WebSocket| WS
    Browser <--> Offline
    API <--> DB
    API <--> AI
    Simulator --> DB
    Simulator --> State
    State --> WS
    API --> Simulator
```

The frontend and backend are served from the same production origin.

PostgreSQL is the authoritative source of truth. Recoverable in-memory state and compact WebSocket updates reduce repeated database reads and network overhead.

See [ARCHITECTURE.md](ARCHITECTURE.md) for detailed design decisions, performance measurements and trade-offs.

## Local Development

### Prerequisites

- Node.js 22
- npm
- Git
- Docker
- Groq API key for external AI functionality (optional for core simulation)

### 1. Clone the repository

```bash
git clone https://github.com/rishika-2626/krikbuzz-live.git
cd krikbuzz-live
```

### 2. Install dependencies

```bash
npm run install:all
```

### 3. Start PostgreSQL

```bash
docker run --name krikbuzz-postgres \
  -e POSTGRES_USER=krikbuzz \
  -e POSTGRES_PASSWORD=krikbuzz_local_dev \
  -e POSTGRES_DB=krikbuzz_dev \
  -p 127.0.0.1:5433:5432 \
  -v krikbuzz_pgdata:/var/lib/postgresql/data \
  --restart unless-stopped \
  -d postgres:17
```

Verify database readiness:

```bash
docker exec krikbuzz-postgres \
  pg_isready -U krikbuzz -d krikbuzz_dev
```

Create the required database roles on a fresh database:

```bash
docker exec krikbuzz-postgres \
  psql -U krikbuzz -d krikbuzz_dev \
  -c "CREATE ROLE anon NOLOGIN; CREATE ROLE authenticated NOLOGIN;"
```

For an existing container, use:

```bash
docker start krikbuzz-postgres
```

### 4. Configure environment variables

```bash
cp server/.env.example server/.env
```

Configure `server/.env`:

```env
PORT=5001
NODE_ENV=development
CLIENT_URL=http://localhost:5173
DATABASE_URL="postgresql://krikbuzz:krikbuzz_local_dev@localhost:5433/krikbuzz_dev?schema=public"
JWT_SECRET=replace_with_a_secure_secret
JWT_EXPIRES_IN=7d
GROQ_API_KEY=
GROQ_MODEL=openai/gpt-oss-20b
AI_TIMEOUT_MS=5000
```

Generate a secure JWT secret using:

```bash
openssl rand -hex 32
```

The database credentials shown above are for local development only. Never commit production credentials or API keys.

### 5. Apply migrations and generate Prisma Client

```bash
npm run db:migrate
npm run build --prefix server
```

### 6. Start the backend

```bash
npm run dev --prefix server
```

The demo match is initialized automatically during server startup.

Backend: http://localhost:5001

### 7. Start the frontend

In a separate terminal:

```bash
npm run dev --prefix client
```

Frontend: http://localhost:5173

Vite proxies API and WebSocket requests to the backend during development.

## Test Accounts

Dedicated FAN and ADMIN demonstration accounts have been created on the deployed application. Evaluator credentials are provided separately through a private submission channel.

Visitors can also register their own FAN account through the application.

### Creating a local admin

Register a new account through the local application, then open PostgreSQL:

```bash
docker exec -it krikbuzz-postgres \
  psql -U krikbuzz -d krikbuzz_dev
```

Promote the account:

```sql
UPDATE public.users
SET role = 'ADMIN'
WHERE email = 'your-local-admin@example.com';
```

Log out and log back in to access the Admin Simulation panel.

Admin privileges are enforced by the backend, not merely hidden or displayed by the frontend.

## API Reference

All protected endpoints require:

```http
Authorization: Bearer <token>
```

| Method | Endpoint | Access |
|---|---|---|
| GET | `/api/health` | Public |
| GET | `/api/time` | Public |
| POST | `/api/auth/signup` | Public |
| POST | `/api/auth/login` | Public |
| GET | `/api/auth/me` | Authenticated |
| GET | `/api/matches` | Public |
| GET | `/api/matches/:id` | Public |
| GET | `/api/matches/:id/balls?since=0` | Public |
| POST | `/api/matches/:id/predictions` | FAN |
| GET | `/api/matches/:id/leaderboard` | Public |
| GET | `/api/matches/:id/chat` | Public |
| POST | `/api/matches/:id/chat` | FAN |
| POST | `/api/matches/:id/ask` | FAN |
| GET | `/api/matches/:id/innings/:innings/summary?cycle=N` | Public |
| POST | `/api/matches/:id/simulate` | ADMIN |

### Health Check

```bash
curl https://krikbuzz-live-17v9.onrender.com/api/health
```

Expected response:

```json
{"status":"ok"}
```

### Authentication

Signup request:

```json
{
  "name": "Demo Fan",
  "email": "fan@example.com",
  "password": "ExamplePassword123"
}
```

Successful authentication returns a JWT and safe user information.

### Predictions

Example request:

```json
{
  "innings": 1,
  "over": 4,
  "bucket": "6-10"
}
```

Supported buckets:

- `0-5`
- `6-10`
- `11+`

Scoring:

| Prediction result | Points |
|---|---:|
| Correct bucket | 10 |
| Adjacent bucket | 3 |
| Non-adjacent bucket | 0 |

Predictions are scoped to the user, match, cycle, innings and over. Duplicate submissions are prevented through database constraints and transactional locking.

The API uses zero-based over indices (0–19), while the interface displays overs 1–20. This is a documented implementation assumption.

### Fan Chat

```json
{
  "text": "What a brilliant six!"
}
```

Chat submissions are limited to five attempts per ten seconds per user. Abusive messages are rejected with HTTP 422.

### Ask AI

```json
{
  "question": "Who is the top scorer?"
}
```

Example response:

```json
{
  "answer": "The leading run scorer is ..."
}
```

The actual answer depends on recorded match statistics.

Questions are limited to three requests per minute per user.

## WebSocket Protocol

Production connection:

```text
wss://krikbuzz-live-17v9.onrender.com/ws?matchId=demo&since=0
```

Local connection:

```text
ws://localhost:5001/ws?matchId=demo&since=0
```

The connection supports:

- Ordered historical ball replay.
- Explicit replay completion acknowledgement.
- Monotonically increasing ball sequence numbers.
- Compact live score and player-statistics updates.
- Multiplexed fan chat events.
- Heartbeat-based connection monitoring.
- Automatic reconnection and recovery.

Ball sequence numbers remain increasing across match cycles.

The client detects missing or duplicate deliveries and uses authoritative REST snapshots when recovery is necessary.

## AI Design

### Commentary

AI commentary is generated from individual scripted delivery facts and cached before live simulation.

This avoids external AI requests in the critical delivery pipeline. Deterministic commentary is available as a fallback.

### Chat Moderation

A hybrid moderation pipeline classifies messages into three paths:

- SAFE: locally accepted.
- BLOCK: explicitly abusive patterns rejected locally.
- REVIEW: potentially abusive or ambiguous messages evaluated by AI.

Messages requiring AI review fail closed when the provider is unavailable.

### Match Q&A

Common statistical questions are answered deterministically from recorded match data.

Other questions are delegated to Groq using structured match context. Responses undergo schema validation and numerical grounding checks.

Questions that cannot be answered from available facts receive a standard refusal.

### Innings Summaries

Completed innings support three grounded highlights. The AI selects from deterministically generated statistical candidates rather than inventing new statistics.

Results are cached, with a deterministic fallback available during provider failures.

### Voice Input

Supported browsers allow users to dictate questions using the Web Speech API.

The transcript can be reviewed and edited before submission. Browser support and speech recognition availability may vary.

## Offline PWA

Krikbuzz Live can be installed as a standalone application through supported browsers.

The service worker caches the application shell, while IndexedDB stores the latest available public match snapshot.

After an initial successful online visit, users can reopen the application offline and view their last saved scorecard.

Offline data is explicitly marked as potentially outdated. Live interactions require connectivity, and the application synchronizes with the server when connectivity returns.

## Testing

Run backend tests:

```bash
npm test
```

Run frontend tests:

```bash
npm test --prefix client -- --passWithNoTests
```

Build the complete application:

```bash
npm run build
```

Check production dependencies:

```bash
npm audit --omit=dev --prefix server
npm audit --omit=dev --prefix client
```

Backend tests cover cricket scoring, delivery validation, prediction settlement, authentication-dependent API behavior, AI response validation, moderation, match state reconstruction and other application logic.

Integration tests require the isolated local PostgreSQL database on port 5433 with database name `krikbuzz_dev`. Safety checks prevent accidental execution against the production database.

Frontend behavior has also been verified through manual browser testing.

## Performance Benchmark

Production benchmark recorded on December 22, 2026:

| Metric | Result |
|---|---:|
| Concurrent WebSocket clients | 50 |
| Measurement duration | 60 seconds |
| Expected deliveries | 1,500 |
| Received deliveries | 1,500 |
| Delivery reliability | 100% |
| Missing deliveries | 0 |
| Duplicate deliveries | 0 |
| Sequence gaps | 0 |
| Unexpected disconnects | 0 |
| Average end-to-end latency | 325.37 ms |
| P95 end-to-end latency | 401.5 ms |
| P99 end-to-end latency | 415.5 ms |
| Maximum end-to-end latency | 549.5 ms |
| Average WebSocket payload | 1.16 KiB |
| Deliveries reaching or exceeding one second | 0 |

**Benchmark verdict: PASS**

Compared with the initial production benchmark:

- Average payload decreased from 7.53 KiB to 1.16 KiB.
- Average estimated end-to-end latency decreased from 639.69 ms to 325.37 ms.

Run the local load test:

```bash
npm run test:load
```

Run against production:

```bash
LOAD_TEST_URL=https://krikbuzz-live-17v9.onrender.com \
  npm run test:load
```

The benchmark uses clock-corrected latency estimates and authoritative sequence boundaries.

These results represent the measured workload from one load-testing machine. They are not a universal latency guarantee or proof of sustained performance under heavy mixed traffic.

## Continuous Integration

GitHub Actions automatically verifies pushes and pull requests targeting `main`.

The workflow:

1. Provisions Node.js 22 and an isolated PostgreSQL 17 database.
2. Installs locked dependencies.
3. Creates required database roles.
4. Applies Prisma migrations.
5. Builds the frontend and backend.
6. Executes automated tests.
7. Audits production dependencies.

No production database credentials or AI API keys are required by CI.

## Security

- Password hashing with bcrypt.
- JWT authentication and server-side role verification.
- Strict request validation using Zod.
- Authentication and interaction rate limits.
- Transactional prediction locking.
- Database uniqueness constraints.
- Database row-level security and restricted public roles.
- Environment-based secret management.
- Bounded WebSocket buffering and backpressure protection.
- AI output validation and graceful failure handling.

## Known Limitations and Trade-offs

- The deployment uses a single application instance. Redis-based distributed broadcasting is not implemented.
- In-memory rate limits and AI summary caches reset on server restart.
- Free-tier hosting and shared AI quotas may affect availability.
- Local moderation rules cannot detect every form of abuse.
- Numerical grounding reduces unsupported AI claims but does not guarantee complete semantic accuracy.
- Historical replay storage grows with the number of simulated deliveries.
- Offline mode supports saved public scorecards rather than offline submissions.
- Voice recognition depends on browser support and permissions.
- The deterministic match script repeats across cycles.
- Wicket push notifications are not implemented.
- Frontend manual testing does not replace a comprehensive automated browser test suite.

## Documentation

- [Architecture and engineering decisions](ARCHITECTURE.md)
- [Local development guide](DEVELOPMENT.md)
- [AI assistance and development log](AI_USAGE.md)

## AI Assistance Disclosure

ChatGPT was used during architecture planning, implementation, debugging, testing and documentation.

Groq is used within the application for selected AI-powered features.

AI-assisted implementation and its limitations are documented in [AI_USAGE.md](AI_USAGE.md).

## Author

Thatipamula Rishika

B.Tech. Computer Science, ABV-IIITM Gwalior

Built as an individual full-stack development challenge submission.