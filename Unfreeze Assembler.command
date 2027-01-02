#!/bin/bash
# Assembler hangs and does not start again? Double-click. It closes ONLY the stuck Assembler (the program that holds its port),
# nothing else; your projects and clips stay. Then start Assembler as usual.
PORT="${CS_PORT:-8765}"; HERE="$(cd "$(dirname "$0")" && pwd)"; OUT="$(dirname "$HERE")/_assembler_hang.txt"
# -sTCP:LISTEN: the server itself, not the browser that is connected to it
PIDS="$(lsof -nP -tiTCP:"$PORT" -sTCP:LISTEN 2>/dev/null)"
if [ -z "$PIDS" ]; then
  echo "Nothing holds the port: no stuck Assembler. Start it as usual."
else
  for P in $PIDS; do
    CMD="$(ps -o command= -p "$P")"
    case "$CMD" in
      *[Aa]ssembler*|*server.app*|*captions_studio*) ;;
      *) echo "Port $PORT is held by another program, I leave it alone: $CMD"; continue;;
    esac
    echo "Closing the stuck Assembler ($P)…"
    { date; ps -o pid,stat,etime,time,%cpu,rss,command -p "$P"; sample "$P" 2 2>/dev/null | head -400; } > "$OUT" 2>&1   # what it was stuck on, for the fix
    kill -USR1 "$P" 2>/dev/null; sleep 1     # 2.37.1+: it writes down where every thread stands (~/.assembler/hang.txt)
    [ -f "$HOME/.assembler/hang.txt" ] && cat "$HOME/.assembler/hang.txt" >> "$OUT"
    kill "$P" 2>/dev/null; sleep 2; kill -9 "$P" 2>/dev/null
  done
  sleep 1
  if [ -z "$(lsof -nP -tiTCP:"$PORT" -sTCP:LISTEN 2>/dev/null)" ]; then echo "✓ Done. Start Assembler as usual."; else echo "✗ The port is still busy. Restart the Mac."; fi
fi
echo; read -n 1 -s -r -p "Press any key to close…"
