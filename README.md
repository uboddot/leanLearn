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
- Registration code (dev profile only): `leanlearn-dev`, needed to create an account.
- Demo user (dev profile only): `demo` / `demo1234`, with AI features and 100 common Finnish words at mixed levels. Seeded by `backend/src/main/resources/db/dev-seed/`, which `application-dev.yml` adds to the Flyway locations; skipped if a user `demo` already exists.
- Admin (dev profile only): `admin` / `admin1234`.
- Frontend changes: refresh the browser (nginx serves `frontend/` live).
- Backend `src/` changes: `docker compose -f docker-compose.dev.yml restart backend` (`src/` is mounted and recompiled on start). `pom.xml` changes need `docker compose -f docker-compose.dev.yml up -d --build backend`.
- Worktrees: each gets a `.env` with free `DB_PORT`/`BACKEND_PORT`/`FRONTEND_PORT` from `scripts/git-hooks/post-checkout`. Enable it once per clone with `git config core.hooksPath scripts/git-hooks`.

Tests:

- backend: `./mvnw verify` in `backend/` (unit `*Test`, integration `*IT`, Checkstyle). Every compile also runs the NullAway null check, so a null-safety violation fails the build, the Docker image build and the dev backend's start.
- frontend: `node --test` in `frontend/`

## Services

Diagrams of the architecture, the backend classes and the DB schema are in [`docs/`](docs/README.md).

| Service       | Purpose                                                            | Where configured |
|---------------|--------------------------------------------------------------------|------------------|
| PostgreSQL 17 | App data, schema via Flyway                                        | `docker-compose.dev.yml` (`db`), `spring.datasource.*`, `backend/src/main/resources/db/migration/` |
| wiktapi.dev   | Dictionary lookup, word forms and English → Finnish translations (Wiktionary data), cached in memory until restart | `app.dictionary.wiktapi.*` in `application.yml`, `config/WiktapiConfig.java` |
| Google Gemini | LLM features (optional), called through Spring AI's `ChatClient` (starter `spring-ai-starter-model-google-genai`) in `services/llm/SpringAiLlmClient`, behind the provider-neutral `services/llm/LlmClient`. Today: guessing the lemma of words without a dictionary entry (e.g. `hassulta` → `hassu`), checked against the lemma's forms, writing practice sentences from a random pick of the user's words, and suggesting an example sentence for one sense of a word, in contrast to its other senses. Only for users with `app_user.uses_ai_features` (true for users created before it existed, false for new ones), which users switch on their profile page (`#/profile`, `PATCH /api/auth/me`) | `spring.ai.*` and `app.llm.*` in `application.yml`, `services/llm/SpringAiLlmClient.java` |
| GitHub API    | Optional: the admin creates issues from feedback in the public repository `app.github.repo`. Visitors and users send feedback (`POST /api/feedback`); the admin account sees only the inbox with it (`/api/admin/feedback`), where entries get a status and a linked issue | `app.github.*` in `application.yml`, `config/GitHubConfig.java`, `services/GitHubIssueClient.java` |
| nginx         | Serves `frontend/`, proxies `/api/` to the backend. In prod it also limits login and register attempts and sent feedback per client IP | dev: `frontend/nginx.conf`, `docker-compose.dev.yml` (`frontend`); prod: `frontend/nginx.prod.conf`, `frontend/Dockerfile` |

## Data sources

- CEFR word lists (`cefr_word`, `cefr_word_translation`): the A1 and A2 words of *The CEFR-J Wordlist Version 1.5. Compiled by Yukio Tono, Tokyo University of Foreign Studies.* ([olp-en-cefrj](https://github.com/openlanguageprofiles/olp-en-cefrj), free for commercial use if cited), translated to Finnish with wiktapi.dev and reviewed by hand, with pronunciation and grammar (the same columns as a saved word) looked up once from Wiktionary. Read with `GET /api/cefr-lists` (levels with counts) and `/api/cefr-lists/{level}`, shown on the Word lists page (More menu) with the citation. `POST /api/cefr-lists/{level}/import` with `{"count": N}` (1–200) adds N random list words the user does not have yet to their words, at level 1 and tagged with the level (e.g. `a1`); every list word they already have (same original, case ignored, and part of speech) is filled in instead, never reset. The Word lists page shows the lists A–Z like the user's words and offers the import as "Add to my words".
- Regenerate the seed with the dev tools in `scripts/seed/cefrj/` (Node 22, no dependencies):
  1. `node scripts/seed/cefrj/translate.mjs` reads the CEFR-J CSV, looks every word up on wiktapi.dev (cached in the git-ignored `scripts/seed/cefrj/.cache/`, so reruns make no requests), applies `overrides.csv` (`headword,pos,finnish,skip`; a Finnish word replaces the chosen one, `skip` drops the row) and writes `cefrj-a1-a2-fi.csv`. The `flagged` column marks rows to review; fix them in `overrides.csv` and rerun.
  2. With the dev stack running, `LEANLEARN_URL=http://localhost:5173 node scripts/seed/cefrj/grammar.mjs` looks every Finnish word up once through the backend's dictionary endpoint and writes its pronunciation and grammar to `cefrj-a1-a2-fi-grammar.csv`, so importing a list later needs no lookups. It logs in as a dev user `cefr-seed` without AI features, so no LLM guesses (on a local stack created if missing, with `APP_REGISTRATION_CODE` or the dev default; elsewhere it needs `LEANLEARN_USER`/`LEANLEARN_PASSWORD` of an existing user), waits 1 s between lookups (`DELAY_MS`) to spare wiktapi.dev, and caches the answers in `.cache/dictionary/`. A full run takes about an hour.
  3. `node scripts/seed/cefrj/to-sql.mjs backend/src/main/resources/db/migration/V<yyyyMMddHHmm>__<name>.sql` writes the seed migration. Ids are stable, derived from level and position. An applied seed is never edited: a change goes into a new migration.

## Configuration

| Variable / property | Purpose | Default |
|---------------------|---------|---------|
| `SPRING_DATASOURCE_URL` / `_USERNAME` / `_PASSWORD` | DB connection | dev: `jdbc:postgresql://localhost:5432/leanlearn`, `leanlearn`/`leanlearn` (compose uses host `db`); prod: none, must be set |
| `APP_JWT_SECRET` (`app.jwt.secret`) | JWT signing key, base64, >= 256 bits | prod: empty, startup fails; dev: fixed dev-only key |
| `APP_REGISTRATION_CODE` (`app.registration.code`) | Shared code needed to register; login does not need it | prod: empty, startup fails; dev: `leanlearn-dev` |
| `APP_ADMIN_USERNAME` / `APP_ADMIN_PASSWORD` (`app.admin.*`) | The admin account, 3–50 and 8–72 characters. Synced on every start: created, its password updated, and admin accounts with another name deleted. Startup fails if only one is set or the name belongs to a normal user. A login from before a change stays valid until it expires; a new `APP_JWT_SECRET` ends all logins at once | prod: empty, no admin; dev: `admin` / `admin1234` |
| `app.jwt.expiration` | Login lifetime | `7d` |
| `app.jwt.cookie-secure` | Secure flag on the auth cookie | `true`; dev `false` |
| `app.cors.allowed-origins` | Allowed CORS origins | empty; dev `http://localhost:*,http://127.0.0.1:*` |
| `app.dictionary.wiktapi.base-url` / `edition` / `timeout` | Dictionary API | `https://api.wiktapi.dev`, `en`, `5s` |
| `APP_GITHUB_TOKEN` (`app.github.token`) | GitHub token with which the admin creates issues from feedback: fine-grained, only for the repository, "Issues" read and write. Compose passes it from the shell or `.env` | empty: issues can only be linked |
| `app.github.repo` | Repository of the issues, `owner/name` | `uboddot/leanLearn` |
| `GEMINI_API_KEY` (`spring.ai.google.genai.api-key`) | Gemini API key (Gemini Developer API); compose passes it from the shell or `.env` | empty: LLM features off |
| `spring.ai.model.chat` | Chat model Spring AI configures: `google-genai`, or `none` to switch LLM features off | `google-genai` |
| `spring.ai.google.genai.chat.model` / `max-output-tokens` / `response-mime-type` | Gemini model, cap on billed output tokens per request, JSON answers | `gemini-3.5-flash-lite`, `1024`, `application/json` |
| `spring.ai.retry.max-attempts` | Attempts per LLM request; 1 fails fast on errors and 429 instead of paying for retries | `1` |
| `app.llm.daily-limit-per-user` | LLM requests per user and UTC day, for all LLM features; counted in memory, so a restart resets it | `100` |
| `BACKEND_URL` | Backend address for the frontend production image, without a trailing slash, e.g. `http://backend.railway.internal:8080` | none, must be set |
| Spring profile `dev` | Swagger UI, all actuators, dev defaults above | off; `Dockerfile.dev` enables it |
| `DB_PORT` / `BACKEND_PORT` / `FRONTEND_PORT` | Host ports in compose | `5432` / `8080` / `5173` |

`application.yml` holds prod-safe defaults (Swagger off, only `/actuator/health`); `application-dev.yml` overrides them.

## Deployment

- `backend/Dockerfile`: multi-stage build (`maven:*-temurin-25` builds the jar, `eclipse-temurin:25` runs it on port 8080), meant to be published as `ghcr.io/<owner>/backend_lean_learn`.
- Prod needs `SPRING_DATASOURCE_*`, `APP_JWT_SECRET` and `APP_REGISTRATION_CODE`. `GEMINI_API_KEY` is optional; without it LLM features are off. `APP_ADMIN_USERNAME` and `APP_ADMIN_PASSWORD` are optional; without them there is no admin. `APP_GITHUB_TOKEN` is optional; without it the admin can link GitHub issues but not create them.
- `frontend/Dockerfile`: `nginx:alpine` with the static files and `frontend/nginx.prod.conf`, on port 80. Needs `BACKEND_URL`.
- The frontend image limits `/api/auth/login` and `/api/auth/register` together to 5 attempts per minute and client IP, after a burst; more get a 429. Sending feedback (`/api/feedback`), which needs no login, has its own limit of 5 per minute. It takes the IP from the `X-Real-IP` header, which Railway's proxy sets. Without that header there is no limit, so another host in front must set it too, overwriting what the client sends. Give the backend no public domain: requests sent to it directly bypass the limit.

### Release flow

1. A PR from `dev` to `main` runs `.github/workflows/ci.yml`: backend `verify`, frontend tests and a build of both images. It deploys nothing.
2. Merging runs the same workflow on `main`. Railway waits for it and then builds and deploys the services whose watch paths changed. If it fails, nothing is deployed.
3. The backend runs new Flyway migrations on start. CI does not run them against a database, so start the dev stack with them first. If the new version does not get healthy, the old one keeps running, but migrations that already ran stay, so keep them compatible with the previous version.

### Railway settings

Set in the dashboard; there is no `railway.toml`, because Railway has deprecated it. The project has a PostgreSQL 17 service named `Postgres` and two services from this repo:

| Setting | `backend` | `frontend` |
|---------|-----------|------------|
| Branch | `main`, "Wait for CI" on | `main`, "Wait for CI" on |
| Root directory | `/backend` | `/frontend` |
| Watch paths | `/backend/**` | `/frontend/**` |
| Healthcheck path | `/actuator/health`, timeout 300 s | `/` |
| Public domain | none | yes, port 80 |
| Variables | see below | `PORT=80`, `BACKEND_URL=http://backend.railway.internal:8080` |

Variables of `backend`:

```
PORT=8080
SPRING_DATASOURCE_URL=jdbc:postgresql://${{Postgres.PGHOST}}:${{Postgres.PGPORT}}/${{Postgres.PGDATABASE}}
SPRING_DATASOURCE_USERNAME=${{Postgres.PGUSER}}
SPRING_DATASOURCE_PASSWORD=${{Postgres.PGPASSWORD}}
APP_JWT_SECRET=<openssl rand -base64 32>
APP_REGISTRATION_CODE=<openssl rand -hex 16>
GEMINI_API_KEY=<optional>
APP_ADMIN_USERNAME=<optional>
APP_ADMIN_PASSWORD=<with APP_ADMIN_USERNAME>
APP_GITHUB_TOKEN=<optional>
```

Never set the `dev` profile there: it creates the public `demo` user and opens Swagger and all actuators.

## Branches

`main` (prod), `dev`, `feature/*`; one git worktree per feature. See `CLAUDE.md` for the workflow (`/start-feature`, `/finish-feature`, `/autopilot`).
