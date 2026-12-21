#!/bin/bash
# ⇪ One click: push main, v2 and v3 to GitHub (instead of switching branches in GitHub Desktop three times).
# Since 2.3.0 v3 = v2 (merged); it is still pushed so the remote stays in step.
# Pushes only what is already committed. Nothing is changed, merged or deleted.
cd "$(dirname "$0")" || exit 1
echo "Pushing main, v2, v3 → origin…"
if git push origin main v2 v3; then
  echo; echo "✓ Done — all three branches are on GitHub."
else
  echo; echo "✗ The push failed (see above)."
  echo "  If it asked for a login: GitHub Desktop keeps its own sign-in, the Terminal needs one once —"
  echo "  install GitHub CLI (brew install gh) and run: gh auth login   (then: gh auth setup-git)."
fi
echo; read -n 1 -s -r -p "Press any key to close…"
