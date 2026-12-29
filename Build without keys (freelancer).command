#!/bin/bash
# Double-click: builds Assembler WITHOUT our keys → dist/no-keys/Assembler.zip. The team's build in dist/ stays as it is.
cd "$(dirname "$0")" || exit 1
if NO_KEYS=1 bash packaging/build_app.sh; then open dist/no-keys; else echo; echo "!! The build did not finish. Do not send anything, copy this text to Claude."; fi
read -n 1 -s -r -p "Press any key to close"
