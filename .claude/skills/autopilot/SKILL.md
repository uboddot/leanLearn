---
name: autopilot
description: Build a small feature or bug fix in its own worktree and merge it into dev without review.
argument-hint: <feature or bug description>
disable-model-invocation: true
---

# Autopilot

Task: $ARGUMENTS

Build this task end to end in an isolated worktree and merge it into `dev` without asking for review. The user typing `/autopilot` is the instruction to use a worktree.

1. **Isolate.** Derive a short kebab-case name from the task (e.g. `fix-empty-word-crash`, `add-word-search`). Call `EnterWorktree` with that name. The `WorktreeCreate` hook creates `feature/<name>` from `dev`.

2. **Implement.**
   - Follow `CLAUDE.md` and `.claude/rules/*`.
   - Add or extend tests: model tests in `frontend/tests/`, and `*Test`/`*IT` in the backend.
   - Make small conventional commits.

3. **Finish.** Follow steps 2–5 of `.claude/skills/finish-feature/SKILL.md` (commit, rebase on `dev`, verify, fast-forward `dev`).

4. **Clean up.**
   - If you started a Docker stack, run `docker compose -f docker-compose.dev.yml down -v` in the worktree.
   - Call `ExitWorktree` with action `remove`.
   - Then run `git branch -d feature/<name>` in the main checkout.

5. **Report.** What changed, the merged commits, and the test results.

## Hard stops

Don't merge in these cases. Keep the worktree, explain why, and hand back to the user:
- The task is ambiguous or bigger than a small, self-contained change.
- A new dependency would be needed. `CLAUDE.md` requires asking first.
- Tests still fail after reasonable fixing.
- A rebase conflict is unclear.
- The change would edit an already-applied migration or anything in `frontend/laf/`.
