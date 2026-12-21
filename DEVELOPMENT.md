# Local Development Setup

## PostgreSQL

Development uses a local PostgreSQL 17 Docker container. Production uses Supabase PostgreSQL.

### Start the database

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

### Verify database readiness

```bash
docker exec krikbuzz-postgres \
  pg_isready -U krikbuzz -d krikbuzz_dev
```

### Create required database roles

Run once on a fresh database:

```bash
docker exec krikbuzz-postgres \
  psql -U krikbuzz -d krikbuzz_dev \
  -c "CREATE ROLE anon NOLOGIN; CREATE ROLE authenticated NOLOGIN;"
```

These roles ensure compatibility with the database security migrations used in Supabase.

### Configure the backend

Copy `server/.env.example` to `server/.env` and configure the required variables.

Local database URL:

```env
DATABASE_URL="postgresql://krikbuzz:krikbuzz_local_dev@localhost:5433/krikbuzz_dev?schema=public"
```

The credentials above are for local development only.

Generate a separate JWT secret:

```bash
openssl rand -hex 32
```

### Apply migrations and start the server

```bash
cd server
npm ci
npx prisma migrate deploy --config prisma7.config.ts
npm run build
npm run dev
```

### Restart an existing database container

```bash
docker start krikbuzz-postgres
```

### Environment isolation

- Development: local PostgreSQL through Docker.
- Production: Supabase PostgreSQL through Render.
- Production credentials must never be committed.
- Local and production databases must remain independent.