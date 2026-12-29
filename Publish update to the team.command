#!/bin/bash
# ⬆ Double-click: send the version in `main` to the whole team through Google Drive (Assembler Library/_update).
# It asks before sending. Your current branch and files are not touched.
cd "$(dirname "$0")" || exit 1
PY=venv/bin/python3; [ -x "$PY" ] || PY=python3
"$PY" tools/publish_update.py
echo; read -n 1 -s -r -p "Press any key to close…"
