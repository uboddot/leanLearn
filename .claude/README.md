# Claude Code setup

A map of the Claude Code setup in this repo. Rules and conventions live in `CLAUDE.md`.

## Skills

`.claude/skills/*/SKILL.md`. All have `disable-model-invocation: true`, so only the user can start them.

| Skill | What it does | What it calls |
|-------|--------------|---------------|
| `/start-feature <task>` | Plans the task in plan mode and, once the plan is approved, builds it in its own worktree, starts that worktree's stack and stops for review | `EnterPlanMode`/`ExitPlanMode`, then `EnterWorktree`, which runs the `WorktreeCreate` hook |
| `/finish-feature [name]` | Commits leftovers, updates the READMEs and checks the `docs/*.puml` diagrams against the diff, rebases on `dev`, runs the tests, merges into `dev` with one `--no-ff` merge commit per feature, removes the stack, worktree and branch | Starts a fresh agent for a security review when the diff is security-relevant |
| `/autopilot <task>` | start-feature + finish-feature in one go, without review (runs in a fork) | start-feature steps 1–2, then finish-feature steps 2–7. Stops before merging if a hard-stop case comes up |
| `/ask <question>` | Answers a question directly | Read-only: Read/Grep/Glob and read-only git commands |

## Hooks

- `WorktreeCreate` (in `.claude/settings.json`) runs `scripts/claude-hooks/worktree-create.sh`, which creates `.claude/worktrees/<name>` on `feature/<name>`, branched from `dev`. It reuses the branch if it already exists.
- Git hook `scripts/git-hooks/post-checkout` writes a `.env` with free `DB_PORT`/`BACKEND_PORT`/`FRONTEND_PORT` into each new worktree. Enable it once per clone with `git config core.hooksPath scripts/git-hooks`.

## Permissions (`.claude/settings.json`)

- Allow: `docker compose`, `./mvnw`, `npm run`, `npx playwright`, `git status`/`diff`/`log`, and WebFetch on github.com, raw.githubusercontent.com and uboddot.github.io.
- Deny: reading `.env`, editing `frontend/laf/**`, `git push`, `git branch -D`, `git reset --hard`, `git worktree remove --force`/`-f`, `git checkout main*` and `git merge * main*`.
- Each skill adds its own `allowed-tools` in its frontmatter.

## Rules

`CLAUDE.md` (layout, working rules, parallel work) plus `.claude/rules/backend.md`, `frontend.md` and `database.md`. These rules also say which changes update the PlantUML diagrams in `docs/` (`database.puml`, `classes.puml`, `architecture.puml`; see `docs/README.md`).

## Typical flow

- A lead session on `dev` hands small tasks to background agents or `/autopilot`.
- A bigger feature gets its own session: `/start-feature`, approve the plan, then review in the browser, then `/finish-feature`.
