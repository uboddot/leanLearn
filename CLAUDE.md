# leanLearn

Vocabulary learning app.

## Layout

- `backend/`: Spring Boot REST API, see `.claude/rules/backend.md`
- `frontend/`: LAF + plain CSS, see `.claude/rules/frontend.md`
- Database: PostgreSQL + Flyway, see `.claude/rules/database.md`
- `docker-compose.dev.yml`: local dev with db (5432), backend (8080), frontend
- `docs/`: PlantUML diagrams (DB schema, backend classes, architecture), kept current per the rules. See `docs/README.md`.
- `README.md`: documents services, configuration, running and deployment. Keep it current when those change.

## Working rules

- Keep it lean: no dependency or abstraction unless it is needed. Always ask if you want to add a dependency.
- Small commits, conventional messages (`feat:`, `fix:`, `docs:`, `chore:`, `refactor:`).
- Branches: `main` (prod), `dev`, `feature/*`.

## Parallel work

- One git worktree per feature (`claude --worktree <name>`, under `.claude/worktrees/`), branched from `dev` as `feature/<name>` by the `WorktreeCreate` hook in `.claude/settings.json` (`scripts/claude-hooks/worktree-create.sh`). Rebase on `dev` before merging.
- New worktrees get a `.env` with free dev ports (`DB_PORT`, `BACKEND_PORT`, `FRONTEND_PORT`) from `scripts/git-hooks/post-checkout`. Enable once per clone: `git config core.hooksPath scripts/git-hooks`. Compose names containers and the DB volume after the folder, so each worktree gets its own stack and DB.
- Name new migrations with timestamps (see `.claude/rules/database.md`).
- `/start-feature <task>` (from the main session) plans the task in plan mode and, once you approve the plan, builds it in its own worktree, starts its stack and stops for review. Then type `/finish-feature` in that session: it commits, rebases on `dev`, runs the tests, merges into `dev` with one `--no-ff` merge commit (`git log --first-parent dev` reads one line per feature), and removes the stack, worktree and branch.
- `/autopilot <task>` does both in one go without review. Use it for small, self-contained work.
