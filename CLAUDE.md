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
