---
name: ask
description: Answer a question about the project or anything else directly. Read-only, no plans, no edits.
argument-hint: <question>
disable-model-invocation: true
allowed-tools:
  - Read
  - Grep
  - Glob
  - Bash(git log *)
  - Bash(git diff *)
  - Bash(git status *)
  - Bash(git show *)
  - Bash(git branch *)
---

# Ask

Question: $ARGUMENTS

Answer the question directly.

- Read-only: use only Read, Grep, Glob and read-only git commands. Never edit, write, commit, run builds/tests, start containers or spawn agents.
- No plan mode, no todo list, no worktree, no clarifying back-and-forth unless the question can't be answered without it.
- Look things up only as far as the answer needs. Cite code as `path:line`.
- If the answer suggests a change, describe it (a short snippet is fine) but don't apply it.
- Keep it short.
