#!/bin/bash
# Sub_ launcher — the captions-only profile of Assembler (double-click on macOS).
cd "$(dirname "$0")"
ulimit -n 4096 2>/dev/null

# First run: create venv + install deps.
if [ ! -d "venv" ]; then
  echo "First run — setting up (this happens only once)…"
  python3 -m venv venv
  source venv/bin/activate
  pip install --upgrade pip >/dev/null
  pip install -r requirements.txt
else
  source venv/bin/activate
fi

# ElevenLabs API key is read from config.json in this folder — nothing to set here.
# (If you prefer, you can override it by uncommenting the next line instead.)
# export ELEVENLABS_API_KEY="sk_..."

echo ""
echo "Starting Sub_ (captions only)… your browser will open automatically."
CS_PROFILE=sub python3 -m server.app

read -p "Press Enter to close…"
# 2.22.10: close THIS Terminal window too — macOS keeps it open after the script ends («[Process completed]»),
# so Enter looked like it did nothing. Only our own window (by its tty); the first time macOS may ask to allow it.
if [ "$TERM_PROGRAM" = "Apple_Terminal" ]; then
  MYTTY=$(tty)
  ( sleep 0.3; osascript -e "tell application \"Terminal\" to close (every window whose tty of tab 1 is \"$MYTTY\")" >/dev/null 2>&1 ) &
  disown
fi
exit 0
