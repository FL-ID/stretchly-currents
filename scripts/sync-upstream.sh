#!/usr/bin/env bash
#
# Brings this fork up to date with upstream Stretchly.
#
# Rebases this fork's commits onto upstream/trunk, so the history stays
# "all of upstream, then this fork's patches" and `git diff upstream/trunk`
# keeps meaning exactly "everything Currents changes".
#
# Stops before doing anything if the working tree is dirty, and leaves a
# conflicted rebase in place with instructions rather than guessing.

set -euo pipefail

UPSTREAM_REMOTE="upstream"
UPSTREAM_BRANCH="trunk"
UPSTREAM_REF="${UPSTREAM_REMOTE}/${UPSTREAM_BRANCH}"

bold() { printf '\033[1m%s\033[0m\n' "$1"; }
warn() { printf '\033[33m%s\033[0m\n' "$1"; }
fail() { printf '\033[31m%s\033[0m\n' "$1" >&2; exit 1; }

cd "$(dirname "$0")/.."

if ! git remote get-url "$UPSTREAM_REMOTE" >/dev/null 2>&1; then
  fail "No '$UPSTREAM_REMOTE' remote. Add it with:
  git remote add $UPSTREAM_REMOTE https://github.com/hovancik/stretchly.git"
fi

# A rebase rewrites commits, so anything uncommitted could be lost in the
# shuffle. Refuse rather than stash: an interrupted stash pop during a
# conflicted rebase is a genuinely unpleasant place to end up.
if ! git diff-index --quiet HEAD -- 2>/dev/null; then
  fail "Working tree has uncommitted changes. Commit or stash them first:
  git status"
fi

bold "Fetching $UPSTREAM_REF..."
git fetch --quiet "$UPSTREAM_REMOTE" "$UPSTREAM_BRANCH"

behind="$(git rev-list --count "HEAD..$UPSTREAM_REF")"
ours="$(git rev-list --count "$UPSTREAM_REF..HEAD")"

if [ "$behind" -eq 0 ]; then
  bold "Already up to date with $UPSTREAM_REF."
  echo "This fork is $ours commit(s) ahead."
  exit 0
fi

echo
bold "$behind new upstream commit(s):"
# merge commits carry the pull request titles, which read better than the
# individual commits underneath them
git log --oneline --no-merges --reverse "HEAD..$UPSTREAM_REF" | sed 's/^/  /'
echo
bold "Replaying this fork's $ours commit(s) on top..."
echo

if git rebase "$UPSTREAM_REF"; then
  echo
  bold "Rebased cleanly onto $UPSTREAM_REF."
  echo
  echo "This fork now changes $(git diff "$UPSTREAM_REF" --name-only | wc -l | tr -d ' ') file(s) against upstream."
  echo
  echo "Next:"
  echo "  npm install && npm test && npm run lint"
  echo "  npm run pack && npm run sign"
  echo "  git push --force-with-lease"
else
  echo
  warn "Rebase stopped on a conflict. Nothing is lost."
  echo
  echo "Conflicted file(s):"
  git diff --name-only --diff-filter=U | sed 's/^/  /'
  echo
  echo "To resolve: edit each file, then"
  echo "  git add <file> && git rebase --continue"
  echo
  echo "To back out entirely and return to where you started:"
  echo "  git rebase --abort"
  exit 1
fi
