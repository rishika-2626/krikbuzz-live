# Local Development Guide

This guide describes how to install, configure, run and
test Krikbuzz Live in an isolated local environment.

## 1. Prerequisites

- Node.js 22.x
- npm
- Git
- Docker
- A modern web browser
- Groq API key (optional, for AI-powered features)

Production uses Render and Supabase PostgreSQL.
Local development uses PostgreSQL 17 through Docker.

## 2. Clone the Repository

```bash
git clone https://github.com/rishika-2626/krikbuzz-live.git
cd krikbuzz-live
```

Verify the development environment:

```bash
node --version
npm --version
docker --version
```

## 3. Install Dependencies

From the project root:

```bash
npm run install:all
```

This installs both frontend and backend dependencies
using their respective lockfiles.

## 4. Configure Local PostgreSQL

### Create the Database Container

Run once:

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

The database is exposed only on the local loopback
interface.

The named Docker volume preserves database contents
when the container is stopped or restarted.

### Verify Database Readiness

```bash
docker exec krikbuzz-postgres \
  pg_isready -U krikbuzz -d krikbuzz_dev
```

### Create Required Database Roles

Run once on a fresh database:

```bash
docker exec krikbuzz-postgres \
  psql -U krikbuzz -d krikbuzz_dev \
  -c "CREATE ROLE anon NOLOGIN; CREATE ROLE authenticated NOLOGIN;"
```

These roles ensure compatibility with database security
migrations used in the Supabase production environment.

### Restart an Existing Container

```bash
docker start krikbuzz-postgres
```

### Stop the Database

```bash
docker stop krikbuzz-postgres
```

Stopping the container does not delete its persistent
database volume.

## 5. Configure Environment Variables

From the project root:

```bash
cp server/.env.example server/.env
```

Generate a unique JWT secret:

```bash
openssl rand -hex 32
```

Configure `server/.env`:

```env
PORT=5001
NODE_ENV=development
CLIENT_URL=http://localhost:5173

DATABASE_URL="postgresql://krikbuzz:krikbuzz_local_dev@localhost:5433/krikbuzz_dev?schema=public"

JWT_SECRET="replace-with-generated-secret"
JWT_EXPIRES_IN=7d

GROQ_API_KEY=
GROQ_MODEL=openai/gpt-oss-20b
AI_TIMEOUT_MS=5000
```

### Environment Variable Reference

| Variable | Purpose |
|---|---|
| PORT | Backend HTTP and WebSocket port |
| NODE_ENV | Application environment |
| CLIENT_URL | Allowed frontend origin |
| DATABASE_URL | PostgreSQL connection string |
| JWT_SECRET | Authentication token signing secret |
| JWT_EXPIRES_IN | Authentication token lifetime |
| GROQ_API_KEY | Optional external AI API credentials |
| GROQ_MODEL | Configurable language model |
| AI_TIMEOUT_MS | Maximum AI request duration |

The supplied database credentials are intended exclusively
for local development.

Never commit real API keys, JWT secrets or production
database credentials.

## 6. Apply Database Migrations

From the project root:

```bash
npm run db:migrate
```

Generate the Prisma client and compile the backend:

```bash
npm run build --prefix server
```

The server automatically initializes the demo match
during startup if it does not already exist.

An existing match is not reset during normal startup.

The seed script can also be executed manually:

```bash
npm run db:seed --prefix server
```

## 7. Start the Development Environment

Open two terminal windows.

### Terminal 1 — Backend

From the project root:

```bash
npm run dev --prefix server
```

Backend URL:

http://localhost:5001

### Terminal 2 — Frontend

From the project root:

```bash
npm run dev --prefix client
```

Frontend URL:

http://localhost:5173

Vite proxies `/api` and `/ws` requests to the backend.

The application should display the simulated match and
begin receiving live score updates automatically.

### Verify Backend Health

```bash
curl http://localhost:5001/api/health
```

Expected response:

```json
{"status":"ok"}
```

### Verify Match Data

```bash
curl http://localhost:5001/api/matches/demo
```

### Verify WebSocket Connectivity

```bash
npx wscat -c "ws://localhost:5001/ws?matchId=demo&since=0"
```

The server replays previously recorded deliveries before
continuing with live events.

For a database with extensive match history, use a recent
sequence cursor instead of zero to avoid replaying the
entire history.

## 8. Create Test Users

Register a fan account through the application interface.

Public registration creates a FAN account.

### Create a Local Administrator

To test administrative functionality, first register a
separate local account through the application.

Connect to the local database:

```bash
docker exec -it krikbuzz-postgres \
  psql -U krikbuzz -d krikbuzz_dev
```

Promote only the intended test account:

```sql
UPDATE users
SET role = 'ADMIN'
WHERE email = 'admin@example.com';
```

Replace the example email with the registered local
administrator's email address.

Verify the role:

```sql
SELECT id, name, email, role
FROM users
WHERE email = 'admin@example.com';
```

Exit PostgreSQL:

```sql
\q
```

Sign out and sign in again to obtain a fresh authenticated
session.

Administrator privileges must not be granted through
public registration or client-controlled role selection.

## 9. AI Configuration

The application supports optional Groq integration.

To enable AI features, configure:

```env
GROQ_API_KEY=your-api-key
GROQ_MODEL=openai/gpt-oss-20b
AI_TIMEOUT_MS=5000
```

Restart the backend after modifying environment variables.

### Test AI Connectivity

```bash
cd server
npx tsx src/scripts/test-ai.ts
```

### Preview Commentary Generation

```bash
npm run ai:commentary:preview
```

The preview command does not write commentary to the
database.

### Generate Missing Commentary

```bash
npm run ai:commentary
```

This generates and persists missing commentary for
scripted deliveries.

Generation may be resumed if interrupted by provider
rate limits.

### Transfer Cached Commentary

Export commentary:

```bash
npm run ai:commentary:export
```

Validate an import without database writes:

```bash
npm run ai:commentary:import -- --dry-run
```

Production imports require explicit production access
and should only be performed by the deployment owner.

### Operation Without AI Credentials

The live simulation, scoring, predictions, leaderboard
and WebSocket delivery do not require an AI API key.

Additional fallback behavior includes:

- Deterministic ball commentary.
- Locally accepted chat messages.
- Local rejection of recognizable abuse.
- Deterministic answers to supported match questions.
- Deterministic completed innings highlights.

Requests requiring contextual AI processing may be
unavailable without a configured provider.

## 10. Automated Testing

Integration tests use the isolated local PostgreSQL
database.

The expected local database configuration is:

- Host: localhost
- Port: 5433
- Database: krikbuzz_dev

Production database URLs must never be used when running
integration tests.

Start the local database and apply migrations before
running tests.

### Backend Tests

From the project root:

```bash
npm test
```

The backend test suite covers:

- Cricket rules and delivery validation.
- Player statistics and scoring.
- Match state reconstruction.
- Compact WebSocket updates.
- Prediction validation and settlement.
- Concurrent prediction submissions.
- Leaderboard calculation.
- Chat moderation.
- AI match context.
- Deterministic match answers.
- Numerical grounding.
- Request validation and rate limiting.
- REST API integration.
- Innings summaries.

AI provider responses are mocked in automated tests
where necessary to avoid consuming external API quota.

### Frontend Test Command

```bash
npm test --prefix client -- --passWithNoTests
```

This permits the test command to succeed if no frontend
test files are present.

Frontend functionality is additionally verified through
manual browser testing.

### Watch Mode

```bash
npm run test:watch --prefix server
```

### Frontend Linting

```bash
npm run lint --prefix client
```

## 11. WebSocket Load Testing

The benchmark measures live delivery reliability and
estimated end-to-end latency.

Default configuration:

- 50 concurrent WebSocket clients
- 60-second measurement window
- Demo match
- 1,000 ms latency threshold

### Local Benchmark

Ensure the local backend is running.

From the project root:

```bash
npm run test:load
```

### Production Benchmark

```bash
LOAD_TEST_URL=https://krikbuzz-live-17v9.onrender.com \
npm run test:load
```

The benchmark reports:

- Received and expected deliveries
- Missing deliveries
- Sequence gaps
- Duplicate deliveries
- Unexpected disconnections
- Timing metadata completeness
- Average payload size
- Clock synchronization diagnostics
- Average, P50, P95 and P99 latency
- Maximum latency
- Overall benchmark verdict

End-to-end latency measurements are clock-corrected
estimates and remain subject to network uncertainty.

Load testing should only target environments that the
operator is authorized to benchmark.

## 12. Production Build

From the project root:

```bash
npm run build
```

This builds the React frontend, generates the Prisma
client and compiles the TypeScript backend.

To test production mode locally, first stop the
development backend to avoid a port conflict.

```bash
NODE_ENV=production \
CLIENT_URL=http://localhost:5001 \
npm start
```

Open:

http://localhost:5001

The Express server serves the compiled frontend, REST API
and WebSocket endpoint through one origin.

### Frontend Preview

The compiled frontend may also be previewed using:

```bash
npm run preview --prefix client
```

Default preview URL:

http://localhost:4173

For full-stack production verification, prefer the
Express production server so that the frontend, API
and WebSocket share the same origin.

## 13. Progressive Web Application Testing

The production frontend build generates:

- Web application manifest.
- Application icons.
- Service worker.
- Precached application shell assets.

Service worker functionality is disabled in the normal
Vite development environment.

Test PWA functionality using a production build on
localhost or the deployed HTTPS application.

### Manual Verification

1. Open the application while online.
2. Wait for the live match snapshot to load.
3. Verify service worker registration in browser DevTools.
4. Switch the browser network condition to offline.
5. Confirm that the previously cached match remains visible.
6. Confirm that the application indicates offline status.
7. Restore connectivity.
8. Confirm that authoritative live state is recovered.

Offline prediction submissions, chat messages and AI
questions are not queued automatically.

Browser installation support varies by platform.

## 14. Manual Frontend Verification

Before deployment, verify:

- Live score updates.
- Batting and bowling scorecards.
- Commentary filtering.
- Fan registration, login and logout.
- Prediction submission and over locking.
- Leaderboard updates.
- Live fan chat across multiple sessions.
- Moderation rejection behavior.
- Grounded AI questions and unsupported questions.
- Completed innings summaries.
- Voice input where supported.
- Administrator simulation controls.
- Light and dark theme persistence.
- Mobile layout and horizontal overflow.
- Offline detection and automatic recovery.
- Keyboard navigation and accessible controls.

Lighthouse may be used to evaluate performance,
accessibility, best practices and SEO.

Automated accessibility audits should be supplemented
with manual testing.

## 15. Dependency Security

Run production dependency audits:

```bash
npm audit --prefix server --omit=dev
npm audit --prefix client --omit=dev
```

Full dependency audits:

```bash
npm audit --prefix server
npm audit --prefix client
```

The PWA build toolchain has had reported transitive
development dependency advisories.

Production and development dependency audit results
are evaluated separately.

Do not apply forced dependency downgrades or breaking
upgrades without reviewing compatibility and rerunning
the build and test suites.

## 16. Continuous Integration

The GitHub Actions workflow is located at:

`.github/workflows/ci.yml`

The workflow runs on pushes and pull requests targeting
the main branch and supports manual execution.

CI performs:

1. Repository checkout.
2. Node.js 22 setup.
3. Dependency installation.
4. Isolated PostgreSQL 17 initialization.
5. Database role creation.
6. Database migrations.
7. Frontend and backend builds.
8. Backend automated tests.
9. Frontend test command.
10. Production dependency vulnerability audits.

CI does not require production database credentials
or a live Groq API key.

## 17. Production Deployment

The application is deployed as a single Render web
service backed by Supabase PostgreSQL.

Production URL:

https://krikbuzz-live-17v9.onrender.com

Build and start commands use the root package scripts:

```bash
npm run install:all
npm run build
npm start
```

Database migrations must be applied before starting
a version that requires schema changes:

```bash
npm run db:migrate
```

Render environment variables must contain the appropriate
production configuration.

Development and production databases must remain
independent.

## 18. Troubleshooting

### Database Connection Failure

Check whether the PostgreSQL container is running:

```bash
docker ps
```

Start it if necessary:

```bash
docker start krikbuzz-postgres
```

Verify the database port and DATABASE_URL.

### Port Already in Use

Ensure another backend or Vite process is not already
using the configured port.

On macOS:

```bash
lsof -i :5001
lsof -i :5173
lsof -i :4173
```

Stop the existing development process before starting
another instance.

### Prisma Client Missing

Regenerate and compile the backend:

```bash
npm run build --prefix server
```

### AI Provider Failure

Check the server logs for:

- Missing API credentials.
- Unsupported model configuration.
- Rate-limit exhaustion.
- Request timeout.

The non-AI core application remains independent
of provider availability.

### Stale PWA Assets

In browser DevTools, inspect Application → Service
Workers and Cache Storage.

During local development, unregister an outdated service
worker if it interferes with testing.

Avoid clearing application storage unnecessarily because
this may remove cached snapshots and local preferences.

### WebSocket Disconnection

Verify that the backend is running and `/ws` is reachable.

The frontend automatically attempts reconnection and
state recovery.

## 19. Additional Documentation

- `README.md` — Project overview and usage.
- `ARCHITECTURE.md` — System design, engineering decisions,
  performance measurements and scalability trade-offs.
- `AI_USAGE.md` — AI-assisted development disclosure,
  grounding techniques and AI feature limitations.