---
name: autopilot
context: fork
description: Build a small feature or bug fix in its own worktree and merge it into dev without review (start-feature + finish-feature in one go).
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
  - Bash(git merge-base --is-ancestor *)
  - Bash(git merge --no-ff *)
  - Bash(git worktree remove *)
  - Bash(git branch -d *)
---

# Autopilot

Task: $ARGUMENTS

Build this task end to end and merge it into `dev` without asking for review. The user typing `/autopilot` is the instruction to use a worktree.

1. **Build.** Follow steps 1–2 of `.claude/skills/start-feature/SKILL.md` (isolate, implement). Skip the review stack. Where start-feature says to ask the user, apply the hard stops below instead.

2. **Finish.** Follow steps 2–7 of `.claude/skills/finish-feature/SKILL.md`: commit, rebase on `dev`, verify, leave the worktree, merge into `dev` with one merge commit, and remove the stack, worktree and branch.

3. **Report.** What changed, the merged commits, and the test results.

## Hard stops

Don't merge in these cases. Keep the worktree, explain why, and hand back to the user. They can continue in this session and later type `/finish-feature`.

- The task is ambiguous or bigger than a small, self-contained change.
- A new dependency would be needed. `CLAUDE.md` requires asking first.
- Tests still fail after reasonable fixing.
- The security review reports a finding that is unclear or can't be fixed safely.
- A rebase conflict is unclear.
- The change would edit an already-applied migration or anything in `frontend/laf/`.
