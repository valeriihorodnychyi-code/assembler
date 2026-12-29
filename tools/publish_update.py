#!/usr/bin/env python3
"""⬆ Give the team a new version: the code of `main` → «Assembler Library/_update» on Google Drive, signed.
Run by «Publish update to the team.command» on Val's Mac. `--init` makes the signing key once (packaging/publish_key.json is
git-ignored: keep a copy in a password manager; whoever has it can send code to the whole team)."""
import argparse
import hashlib
import json
import os
import secrets
import subprocess
import sys
import tempfile
import time

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
sys.path.insert(0, ROOT)
from engine import ed25519, selfupdate as su  # noqa: E402

KEY = os.path.join(ROOT, "packaging", "publish_key.json")
PARTS = ["engine", "server", "web", "tools", "styles", "fonts", "version.json", "caption_rules.json", "requirements.txt", "README.md"]   # = packaging/build_app.sh


def git(*a):
    return subprocess.check_output(["git", "-C", ROOT, *a], text=True).strip()


def init():
    if os.path.exists(KEY):
        print("The key is already there."); return
    sk = secrets.token_bytes(32)
    with open(os.open(KEY, os.O_WRONLY | os.O_CREAT | os.O_EXCL, 0o600), "w") as f:
        json.dump({"_": "Signs the updates for the team. Never commit or send it.", "secret": sk.hex()}, f)
    with open(su.PUBKEY_FILE, "w") as f:
        f.write(ed25519.public_key(sk).hex() + "\n")
    print("Key made. Its public half: engine/update_pubkey.txt (commit it).")


def library():
    try:
        with open(os.path.join(os.path.expanduser("~"), ".assembler", "config.json"), encoding="utf-8") as f:
            d = str(json.load(f).get("library_dir") or "")
        if os.path.basename(os.path.normpath(d)) == su.LIBRARY and os.path.isdir(d):
            return d
    except (OSError, ValueError):
        pass
    return (su.drive_dirs() or [None])[0]


def publish(lib, ref="main", notes=None, key=KEY):
    with open(key, encoding="utf-8") as f:
        sk = bytes.fromhex(json.load(f)["secret"])
    v = str(json.loads(git("show", f"{ref}:version.json"))["version"])
    if notes is None:
        log = git("show", f"{ref}:CHANGELOG.md").split("## Releases", 1)[-1]
        notes = next((ln[2:].split("—", 1)[-1].strip() for ln in log.splitlines() if ln.startswith("- ")), "").replace("**", "")
    out = os.path.join(lib, su.FOLDER)
    os.makedirs(out, exist_ok=True)
    with tempfile.TemporaryDirectory() as tmp:
        z = os.path.join(tmp, "c.zip")
        have = [p for p in PARTS if git("ls-tree", "--name-only", ref, p)]
        subprocess.check_call(["git", "-C", ROOT, "archive", "--format=zip", "-o", z, ref, *have])
        import zipfile
        with zipfile.ZipFile(z) as zf:
            zf.extractall(os.path.join(tmp, "x"))
        su.check_code(os.path.join(tmp, "x"))
        if not os.path.exists(os.path.join(tmp, "x", "engine", "update_pubkey.txt")):
            raise SystemExit("✗ The code in main can't update itself from Google Drive yet (older than 2.30.0). Move main first.")
        data = open(z, "rb").read()
    m = {"version": v, "file": f"assembler-{v}.zip", "sha256": hashlib.sha256(data).hexdigest(), "size": len(data),
         "date": time.strftime("%Y-%m-%d %H:%M"), "notes": notes[:600]}
    m["sig"] = ed25519.sign(sk, su.message(m)).hex()
    for name, b in ((m["file"], data), ("latest.json", json.dumps(m, ensure_ascii=False, indent=1).encode())):   # the zip first, the note about it last
        p = os.path.join(out, name)
        with open(p + ".tmp", "wb") as f:
            f.write(b)
        os.replace(p + ".tmp", p)
    su.read_manifest(out, ed25519.public_key(sk).hex())
    return m, out


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--init", action="store_true")
    ap.add_argument("--yes", action="store_true")
    a = ap.parse_args()
    if a.init:
        return init()
    if not os.path.exists(KEY):
        raise SystemExit("✗ No signing key on this Mac (packaging/publish_key.json).")
    lib = library()
    if not lib:
        raise SystemExit(f"✗ Can't find the «{su.LIBRARY}» folder on Google Drive. Is Google Drive running?")
    v = json.loads(git("show", "main:version.json"))["version"]
    try:
        was = su.read_manifest(os.path.join(lib, su.FOLDER))["version"]
    except (OSError, ValueError):
        was = "nothing yet"
    print(f"\n  The team has: {was}\n  main:         {v}\n  Folder:       {os.path.join(lib, su.FOLDER)}\n")
    if git("rev-parse", "main") != git("rev-parse", "origin/main"):
        print("  ! main is not pushed yet. While the repository is public, Assembler also takes the code from GitHub at start: push main too.\n")
    if su.ver(v) <= su.ver(was):
        print("  The team already has this version. Nothing to do."); return
    if not a.yes and input(f"  Send {v} to the whole team? (y / n) ").strip().lower() not in ("y", "yes", "т", "так"):
        print("  Not sent."); return
    m, _ = publish(lib)
    print(f"\n✓ {m['version']} is in the folder ({m['size'] / 1e6:.0f} MB). Google Drive syncs it now; everyone gets it at the next start or with the Update button.")


if __name__ == "__main__":
    main()
