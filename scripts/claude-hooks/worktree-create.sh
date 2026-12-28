#!/bin/sh
# WorktreeCreate hook for `claude --worktree <name>`: creates
# .claude/worktrees/<name> on branch feature/<name>, branched from dev.
# Claude reads the worktree path from the last stdout line; all else goes to stderr.
set -e
name=$(sed -n 's/.*"name"[[:space:]]*:[[:space:]]*"\([^"]*\)".*/\1/p')
[ -n "$name" ] || { echo "worktree-create: no name in hook input" >&2; exit 1; }

# Main checkout root, even when called from inside another worktree.
root=$(dirname "$(git rev-parse --path-format=absolute --git-common-dir)")
dir="$root/.claude/worktrees/$name"
branch="feature/$name"

if git -C "$root" show-ref --verify --quiet "refs/heads/$branch"; then
  git -C "$root" worktree add "$dir" "$branch" >&2
else
  git -C "$root" worktree add -b "$branch" "$dir" dev >&2
fi
echo "$dir"
