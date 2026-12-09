# leanLearn

Vocabulary learning app.

## Layout

- `backend/`: Spring Boot REST API, see `.claude/rules/backend.md`
- `frontend/`: LAF + plain CSS, see `.claude/rules/frontend.md`
- Database: PostgreSQL + Flyway, see `.claude/rules/database.md`
- `docker-compose.dev.yml`: local dev with db (5432), backend (8080), frontend

## Working rules

- Keep it lean: no dependency or abstraction unless it is needed. Always ask if you want to add a dependency.
- Small commits, conventional messages (`feat:`, `fix:`, `chore:`, `refactor:`).
- Branches: `main` (prod), `dev`, `feature/*`.

## Parallel work

- One git worktree per feature (`claude --worktree <name>`, under `.claude/worktrees/`), branched from `dev` as `feature/<name>`. Rebase on `dev` before merging.
- To run the dev stack in a worktree, put a `.env` there with free ports, e.g. `DB_PORT=5433`, `BACKEND_PORT=8081`, `FRONTEND_PORT=5174`. Compose names containers and the DB volume after the folder, so each worktree gets its own stack and DB.
- Name new migrations with timestamps (see `.claude/rules/database.md`).
