---
name: start-feature
description: Plan a feature or bug fix in plan mode and, once the user approves, build it in its own worktree, start its stack and stop for review. Finish later with /finish-feature.
argument-hint: <feature or bug description>
disable-model-invocation: true
allowed-tools:
  - Edit(./**)
  - Write(./**)
  - Bash(git add *)
  - Bash(git commit *)
  - Bash(git rebase *)
  - Bash(git status *)
  - Bash(git diff *)
  - Bash(git log *)
  - Bash(git branch --show-current)
  - Bash(git rev-parse *)
  - Bash(node --test*)
  - Bash(docker compose *)
  - Bash(./mvnw *)
---

# Start feature

Task: $ARGUMENTS

Build this task in an isolated worktree and stop for the user's review. Don't merge. The user typing `/start-feature` is the instruction to use a worktree.

0. **Plan.** Skip this if an approved plan for the task is already in the conversation.
   - Call `EnterPlanMode`, explore the code and ask the user about open questions.
   - Start the plan with: "Execute via `.claude/skills/start-feature/SKILL.md`, steps 1–4: worktree, implement, start stack, hand off."
   - Call `ExitPlanMode`. Approval is the handoff: continue with step 1. Until then, create no worktree and edit nothing.

1. **Isolate.** Derive a short kebab-case name from the task (e.g. `fix-empty-word-crash`, `add-word-search`). Call `EnterWorktree` with that name. The `WorktreeCreate` hook creates `feature/<name>` from `dev`, and the post-checkout hook writes a `.env` with free dev ports.

2. **Implement.**
   - Follow `CLAUDE.md` and `.claude/rules/*`.
   - Update the affected `docs/*.puml` (see `.claude/rules/*`).
   - Add or extend tests (model tests in `frontend/tests/`, `*Test`/`*IT` in the backend) and run them.
   - Make small conventional commits.
   - Ask the user when the task is unclear, when a new dependency would be needed, or when the change would touch an already-applied migration or `frontend/laf/`.

3. **Start the stack for review.**
   - Run `docker compose -f docker-compose.dev.yml up -d --build` in the worktree. Compose uses the worktree's `.env` ports.
   - Get the URL with `docker compose -f docker-compose.dev.yml port frontend 80`. Don't read `.env`.
   - The backend downloads dependencies on first start, so the healthcheck may report "unhealthy" for a while. Wait until the backend log shows `Tomcat started`.

4. **Hand off.** Report what changed, the commits, the test results and the review URL. End with: "Review it, then type `/finish-feature` in this session."
