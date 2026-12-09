---
name: finish-feature
description: Finish the current feature worktree - commit leftovers, rebase on dev, run tests, fast-forward dev.
disable-model-invocation: true
---

# Finish feature

Bring the current `feature/*` worktree into `dev`. Don't push and don't touch `main`.

1. **Check location.**
   - `git branch --show-current` must be `feature/<name>`. Otherwise stop.
   - Main checkout root: `root=$(dirname "$(git rev-parse --path-format=absolute --git-common-dir)")`. It must differ from `git rev-parse --show-toplevel`, so you are in a worktree.

2. **Commit leftovers.** If `git status --porcelain` is not empty, group the changes into small conventional commits (`feat:`, `fix:`, `chore:`, `refactor:`). Never commit `.env` or other secrets.

3. **Rebase.** Run `git rebase dev`.
   - On conflicts, resolve them and keep the intent of both sides. Then `git add` the files and `git rebase --continue`.
   - If a conflict is unclear, run `git rebase --abort` and ask the user.
   - Check migrations: every `V<timestamp>` in `backend/src/main/resources/db/migration/` must be unique.

4. **Verify.** Run `git diff --name-only dev...HEAD`.
   - If `backend/` changed, run `./mvnw verify` in `backend/`.
   - If `frontend/` changed, run `node --test` in `frontend/`.
   - On failure, fix it if the cause is clear. Otherwise stop and report the output. Never merge red tests.

5. **Merge.**
   - `git -C "$root" branch --show-current` must be `dev`. `git -C "$root" status --porcelain` must be empty, ignoring untracked files under `.claude/worktrees/`. Otherwise stop and tell the user.
   - Run `git -C "$root" merge --ff-only feature/<name>`. If that fails because `dev` moved, go back to step 3.

6. **Stop the worktree's Docker stack.** Compose names the project after the worktree folder, so this removes only this worktree's containers, network, DB volume and built image. It does nothing if the stack isn't running:
   ```
   docker compose -p <name> down -v --rmi local
   ```

7. **Remove the worktree.** Only after a successful merge and once `git status --porcelain` is empty:
   - Call `ExitWorktree` with action `remove`.
   - Then run `git -C "$root" branch -d feature/<name>`. Use `-d`, never `-D`: it refuses if anything is unmerged.
   - If `ExitWorktree` is unavailable or refuses (e.g. the session wasn't started with `--worktree`), don't force anything. Give the user these commands to run from the main checkout once this session is closed:
     ```
     git worktree remove .claude/worktrees/<name>
     git branch -d feature/<name>
     ```

8. **Report.** The merged commits (`git log --oneline <old-dev>..dev`), the test results, and what was removed.
