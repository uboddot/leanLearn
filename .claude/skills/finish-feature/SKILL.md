---
name: finish-feature
description: Finish a feature worktree - commit leftovers, rebase on dev, run tests, merge into dev with one merge commit, remove stack, worktree and branch.
argument-hint: "[name] (only when run from the main session)"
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

# Finish feature

Bring a `feature/<name>` worktree into `dev`. Don't push and don't touch `main`.

It runs either:

- inside the feature's worktree session (no argument), or
- from the main session as `/finish-feature <name>`. In that case, run steps 2–4 with the worktree `.claude/worktrees/<name>` as the working directory.

1. **Check location.**
   - In the worktree: `<name>` is the folder name, and `git branch --show-current` must be `feature/<name>`.
   - From the main session: `.claude/worktrees/<name>` must exist on branch `feature/<name>`.
   - Otherwise stop.

2. **Commit leftovers and update docs.**
   - Check `git diff dev...HEAD` for README-relevant changes: a new or removed external service or API, env var or config property, port, compose service, dependency, or a change to how the app is run, tested or deployed. If there is one, update `README.md` to match and commit it as `docs: ...`. If `.claude/` or `scripts/` changed, update `.claude/README.md` to match. Otherwise leave the READMEs alone; don't document individual endpoints or features.
   - Check `git diff dev...HEAD` against the diagrams in `docs/` (see `docs/README.md`): a new migration → `docs/database.puml`; an added, removed or renamed entity, controller, service, repository or LLM client, or changed entity associations → `docs/classes.puml`; a new external service, compose service, port or proxy rule → `docs/architecture.puml`. If a diagram is out of date, fix it and commit it as `docs: ...`.
   - If `git status --porcelain` is not empty, group the changes into small conventional commits (`feat:`, `fix:`, `docs:`, `chore:`, `refactor:`). Never commit `.env` or other secrets.

3. **Rebase.** Run `git rebase dev`.
   - On conflicts, resolve them and keep the intent of both sides. Then `git add` the files and `git rebase --continue`.
   - If a conflict is unclear, run `git rebase --abort` and ask the user.
   - Check migrations: every `V<timestamp>` in `backend/src/main/resources/db/migration/` must be unique.
   - Check diagrams: if both this branch and `dev` changed a `docs/*.puml` since they diverged, make sure the rebased diagram shows both sides' changes (e.g. both new migrations in `database.puml`), not only one. Commit a fix as `docs: ...`.

4. **Verify.** Run `git diff --name-only dev...HEAD`.
   - If `backend/` changed, run `./mvnw verify` in `backend/`.
   - If `frontend/` changed, run `node --test` in `frontend/`.
   - On failure, fix it if the cause is clear. Otherwise stop and report the output. Never merge red tests.
   - Security review, only if the diff touches auth/JWT, security or CORS config, controllers or request DTOs, SQL, native queries or migrations, calls to external APIs, `pom.xml`, or config that could hold secrets. Start a fresh `general-purpose` agent (`Agent` tool, foreground) to review `git diff dev...HEAD` for security issues: missing auth or ownership checks (one user reaching another user's data), unvalidated input, injection, unsafe handling of external API data, leaked secrets, risky dependencies. Ask it for concrete findings with `path:line`, not general advice. Fix clear issues, commit them as `fix: ...` and re-run the tests above. If a finding is unclear or can't be fixed safely, stop and report it instead of merging.
   - Then `git status --porcelain` must be empty.

5. **Move to the main checkout.** A worktree-isolated session may not run git against the main checkout, so leave the worktree first.
   - If this session entered the worktree with `EnterWorktree`, call `ExitWorktree` with action `keep`. The session is then in the main checkout.
   - If you can't leave it (e.g. the session was started with `claude --worktree`), stop here. Tell the user everything is committed and tested, and that they should run `/finish-feature <name>` from the main session.

6. **Merge**, from the main checkout.
   - `git branch --show-current` must be `dev`. `git status --porcelain` must be empty, ignoring untracked files under `.claude/worktrees/`. Otherwise stop and tell the user.
   - The branch must sit on top of the current `dev`: `git merge-base --is-ancestor dev feature/<name>`. If that fails because `dev` moved, rebase again inside the worktree (`git -C .claude/worktrees/<name> rebase dev`), re-run step 4 there, and check again.
   - Run `git merge --no-ff feature/<name> -m "<type>: <summary>"`: one merge commit per feature, with a conventional message that sums up the whole feature (e.g. `feat: word search with add to vocabulary`). This keeps `git log --first-parent --oneline dev` readable as one line per feature, while the small commits stay underneath.

7. **Clean up**, from the main checkout. Compose names the project after the worktree folder, so the first command only removes this worktree's containers, network, DB volume and built image. It does nothing if the stack isn't running.

   ```
   docker compose -p <name> down -v --rmi local
   git worktree remove .claude/worktrees/<name>
   git branch -d feature/<name>
   ```

   - Use `-d`, never `-D`: it refuses if anything is unmerged.
   - Never use `--force` on `git worktree remove`.
   - If Windows reports the folder as busy, leave it and tell the user to delete the empty folder once the process holding it is closed.

8. **Report.** The merge commit and the commits it brought in (`git log --oneline <old-dev>..dev`), the test results, and what was removed.
