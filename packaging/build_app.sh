#!/bin/bash
# Build Assembler.app on a Mac (Apple Silicon / M-series).
# Run from anywhere:  bash packaging/build_app.sh
# Output: dist/Assembler.app
set -euo pipefail

HERE="$(cd "$(dirname "$0")" && pwd)"
REPO="$(cd "$HERE/.." && pwd)"
cd "$REPO"
# NO_KEYS=1 bash packaging/build_app.sh → dist/no-keys/: the same app WITHOUT our keys (for a freelancer). The team's dist/ is not touched.
DIST="$REPO/dist"
if [[ -n "${NO_KEYS:-}" ]]; then DIST="$REPO/dist/no-keys"; export NO_KEYS; mkdir -p "$DIST"; echo "==> Build WITHOUT keys"; fi

echo "==> Repo: $REPO"

# --- 1. clean build venv with deps + pyinstaller -----------------------------
BUILD_VENV="$HERE/build/venv"
echo "==> Creating build venv"
rm -rf "$HERE/build"
mkdir -p "$HERE/build"
python3 -m venv "$BUILD_VENV"
source "$BUILD_VENV/bin/activate"
pip install --upgrade pip >/dev/null
pip install -r "$REPO/requirements.txt"
pip install pyinstaller

# --- 2. stage a clean code snapshot (what gets reloaded at runtime) ----------
STAGED="$HERE/build/code"
echo "==> Staging code snapshot -> $STAGED"
mkdir -p "$STAGED"
rsync -a \
  --exclude '.git' --exclude 'venv' --exclude 'packaging' \
  --exclude 'library' --exclude 'Heroes' --exclude 'design' \
  --exclude '__pycache__' --exclude '*.pyc' \
  --exclude 'config.json' --exclude 'license.json' \
  --exclude 'web/index_backup_*.html' \
  engine server web tools styles fonts version.json caption_rules.json requirements.txt README.md \
  "$STAGED/"

# --- 3. ensure arm64 ffmpeg + ffprobe in packaging/vendor/bin ----------------
VENDOR_BIN="$HERE/vendor/bin"
mkdir -p "$VENDOR_BIN"
if [[ ! -x "$VENDOR_BIN/ffmpeg" || ! -x "$VENDOR_BIN/ffprobe" ]]; then
  echo "==> ffmpeg/ffprobe not found in vendor/bin."
  echo "    Trying to download native arm64 macOS builds…"
  # Native Apple-Silicon (arm64) static builds — no Rosetta needed on M-series.
  : "${FFMPEG_URL:=https://ffmpeg.martin-riedl.de/redirect/latest/macos/arm64/release/ffmpeg.zip}"
  : "${FFPROBE_URL:=https://ffmpeg.martin-riedl.de/redirect/latest/macos/arm64/release/ffprobe.zip}"
  TMP="$(mktemp -d)"
  if curl -fsSL "$FFMPEG_URL" -o "$TMP/ffmpeg.zip" && curl -fsSL "$FFPROBE_URL" -o "$TMP/ffprobe.zip"; then
    unzip -o "$TMP/ffmpeg.zip" -d "$VENDOR_BIN" >/dev/null
    unzip -o "$TMP/ffprobe.zip" -d "$VENDOR_BIN" >/dev/null
    chmod +x "$VENDOR_BIN/ffmpeg" "$VENDOR_BIN/ffprobe" || true
    rm -rf "$TMP"
    echo "    Downloaded arm64 ffmpeg/ffprobe."
    echo "    (If you ever need a specific build, drop ffmpeg/ffprobe into: $VENDOR_BIN)"
  else
    echo "!! Could not download ffmpeg automatically."
    echo "   Place arm64 'ffmpeg' and 'ffprobe' binaries in: $VENDOR_BIN"
    echo "   Then re-run this script."
    exit 1
  fi
fi
echo "==> ffmpeg arch: $(file "$VENDOR_BIN/ffmpeg" | sed 's/.*: //')"

# --- 4. build the .app -------------------------------------------------------
echo "==> Running PyInstaller"
pyinstaller "$HERE/Assembler.spec" --clean --noconfirm \
  --distpath "$DIST" --workpath "$HERE/build/pyi"

APP="$DIST/Assembler.app"
if [[ -n "${NO_KEYS:-}" ]]; then
  # stop if a key file, or any key from our own file, got into the app
  python3 - "$APP" "$HERE/preconfig.json" "$REPO/config.json" <<'PY'
import json, os, sys
app, vals = sys.argv[1], set()
def walk(o):
    if isinstance(o, dict): [walk(v) for k, v in o.items() if not str(k).startswith("_")]
    elif isinstance(o, list): [walk(v) for v in o]
    elif isinstance(o, str) and len(o) >= 20 and not any(c in o for c in " /\\"): vals.add(o.encode())
for p in sys.argv[2:]:
    if os.path.exists(p): walk(json.load(open(p, encoding="utf-8")))
bad = []
for r, _, fs in os.walk(app):
    for f in fs:
        p = os.path.join(r, f)
        if f in ("preconfig.json", "config.json"): bad.append(p); continue
        if os.path.islink(p): continue
        b = open(p, "rb").read()
        if any(v in b for v in vals): bad.append(p)
if bad: sys.exit("!! KEYS FOUND, do not send this build:\n  " + "\n  ".join(bad))
print("==> Checked: none of our keys are inside")
PY
fi
ZIP="$DIST/Assembler.zip"
echo "==> Zipping for distribution (app + uninstaller)"
# Stage a folder so the team gets the app AND a one-click uninstaller together.
DISTDIR="$DIST/Assembler"
rm -rf "$DISTDIR"; mkdir -p "$DISTDIR"
cp -R "$APP" "$DISTDIR/"
cp "$HERE/uninstall.command" "$DISTDIR/Uninstall Assembler.command"
chmod +x "$DISTDIR/Uninstall Assembler.command"
cp "$HERE/update.command" "$DISTDIR/Update Assembler.command"
chmod +x "$DISTDIR/Update Assembler.command"
rm -f "$ZIP"
ditto -c -k --keepParent "$DISTDIR" "$ZIP"
echo ""
echo "============================================================"
echo " Built: $APP"
echo " Zip:   $ZIP   ($(du -h "$ZIP" | cut -f1))"
echo "============================================================"
echo " UNSIGNED. On each colleague's Mac, first launch:"
echo "   right-click Assembler.app -> Open -> Open anyway"
echo " (or strip quarantine: xattr -dr com.apple.quarantine Assembler.app)"
echo "============================================================"
