# leanLearn

Vocabulary learning app: Spring Boot REST API, LAF (plain ES modules) frontend, PostgreSQL.

Conventions live in `CLAUDE.md` and `.claude/rules/*.md` (backend, frontend, database). The Claude Code setup is mapped in `.claude/README.md`.

## Run locally

```
docker compose -f docker-compose.dev.yml up -d --build
```

| Service  | URL / port                                     |
|----------|------------------------------------------------|
| frontend | http://localhost:5173                          |
| backend  | http://localhost:8080                          |
| db       | localhost:5432 (db/user/password `leanlearn`)  |

- Swagger UI (dev profile only): http://localhost:8080/swagger-ui/index.html
- Frontend changes: refresh the browser (nginx serves `frontend/` live).
- Backend `src/` changes: `docker compose -f docker-compose.dev.yml restart backend` (`src/` is mounted and recompiled on start). `pom.xml` changes need `docker compose -f docker-compose.dev.yml up -d --build backend`.
- Worktrees: each gets a `.env` with free `DB_PORT`/`BACKEND_PORT`/`FRONTEND_PORT` from `scripts/git-hooks/post-checkout`. Enable it once per clone with `git config core.hooksPath scripts/git-hooks`.

Tests:

- backend: `./mvnw verify` in `backend/` (unit `*Test`, integration `*IT`, Checkstyle)
- frontend: `node --test` in `frontend/`

## Services

| Service       | Purpose                                                            | Where configured |
|---------------|--------------------------------------------------------------------|------------------|
| PostgreSQL 17 | App data, schema via Flyway                                        | `docker-compose.dev.yml` (`db`), `spring.datasource.*`, `backend/src/main/resources/db/migration/` |
| wiktapi.dev   | Dictionary lookup and word forms (Wiktionary data), cached in memory until restart | `app.dictionary.wiktapi.*` in `application.yml`, `config/WiktapiConfig.java` |
| nginx         | Serves `frontend/`, proxies `/api/` to the backend (dev)           | `frontend/nginx.conf`, `docker-compose.dev.yml` (`frontend`) |

## Configuration

| Variable / property | Purpose | Default |
|---------------------|---------|---------|
| `SPRING_DATASOURCE_URL` / `_USERNAME` / `_PASSWORD` | DB connection | dev: `jdbc:postgresql://localhost:5432/leanlearn`, `leanlearn`/`leanlearn` (compose uses host `db`); prod: none, must be set |
| `APP_JWT_SECRET` (`app.jwt.secret`) | JWT signing key, base64, >= 256 bits | prod: empty, startup fails; dev: fixed dev-only key |
| `app.jwt.expiration` | Login lifetime | `7d` |
| `app.jwt.cookie-secure` | Secure flag on the auth cookie | `true`; dev `false` |
| `app.cors.allowed-origins` | Allowed CORS origins | empty; dev `http://localhost:*,http://127.0.0.1:*` |
| `app.dictionary.wiktapi.base-url` / `edition` / `timeout` | Dictionary API | `https://api.wiktapi.dev`, `en`, `5s` |
| Spring profile `dev` | Swagger UI, all actuators, dev defaults above | off; `Dockerfile.dev` enables it |
| `DB_PORT` / `BACKEND_PORT` / `FRONTEND_PORT` | Host ports in compose | `5432` / `8080` / `5173` |

`application.yml` holds prod-safe defaults (Swagger off, only `/actuator/health`); `application-dev.yml` overrides them.

## Deployment

- `backend/Dockerfile`: multi-stage build (`maven:*-temurin-25` builds the jar, `eclipse-temurin:25` runs it on port 8080), meant to be published as `ghcr.io/<owner>/backend_lean_learn`.
- Prod needs `SPRING_DATASOURCE_*` and `APP_JWT_SECRET`.
- No CI workflows and no frontend production image yet.

## Branches

`main` (prod), `dev`, `feature/*`; one git worktree per feature. See `CLAUDE.md` for the workflow (`/start-feature`, `/finish-feature`, `/autopilot`).
