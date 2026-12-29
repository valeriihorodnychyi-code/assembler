"""⬆ 2.30.0 · updates from the team's Google Drive (the repository can be private).

«Assembler Library/_update/latest.json» + the code zip next to it. Val puts them there with «Publish update to the team.command»
(tools/publish_update.py). Every Mac that has the folder finds a newer version by itself:
  start / every 30 min → look() → stage(): copied, checked and unpacked to ~/.assembler/code.ready → it is swapped in when Assembler
  quits or starts (swap_ready), or at once by the Update button (server: POST /api/update).
Everybody in the team can write to that folder and this is code that runs on Macs with API keys, so latest.json is SIGNED: the private key
is only on Val's Mac (packaging/publish_key.json, git-ignored), the public one is engine/update_pubkey.txt. A wrong signature, checksum
or file = nothing is installed. The code before the update stays in ~/.assembler/code.prev (the launcher rolls back to it).
A git clone (run.command) never updates itself."""
import ast
import glob
import hashlib
import json
import os
import shutil
import tempfile
import zipfile

from . import ed25519

HERE = os.path.dirname(os.path.abspath(__file__))
ROOT = os.path.dirname(HERE)
HOME = os.path.join(os.path.expanduser("~"), ".assembler")
CODE_HOME = os.path.join(HOME, "code")
FOLDER, LIBRARY = "_update", "Assembler Library"
PUBKEY_FILE = os.path.join(HERE, "update_pubkey.txt")
_found = {"dir": None}


def ver(v):
    try:
        return tuple(int(x) for x in str(v).split(".")[:3])
    except ValueError:
        return (0,)


def version_of(root):
    try:
        with open(os.path.join(root, "version.json"), encoding="utf-8") as f:
            return str(json.load(f).get("version", "0"))
    except (OSError, ValueError):
        return "0"


def can_update():
    """Only the installed app (code in ~/.assembler/code), never a git clone."""
    return os.path.realpath(ROOT) == os.path.realpath(CODE_HOME) and not os.path.isdir(os.path.join(ROOT, ".git"))


def message(m):
    return ("assembler-update|%s|%s|%s|%d" % (m["version"], m["file"], m["sha256"], int(m["size"]))).encode()


def drive_dirs():
    """«Assembler Library» folders under any synced Google Drive (the same places the launcher looks in)."""
    home = os.path.expanduser("~")
    out = []
    for root in glob.glob(os.path.join(home, "Library", "CloudStorage", "GoogleDrive-*")) + glob.glob(os.path.join(home, "Google Drive*")):
        for mid in ("Shared drives/*", "Shared drives/*/*", "Спільні диски/*", "Спільні диски/*/*", "My Drive", "My Drive/*", "My Drive/*/*",
                    "Мій диск", "Мій диск/*", "Мій диск/*/*", ".shortcut-targets-by-id/*", ""):
            out += glob.glob(os.path.join(glob.escape(root), *[p for p in mid.split("/") if p], LIBRARY))
    return out


def update_dir():
    """The folder with latest.json: next to the library in use, else in «Assembler Library» on Google Drive. None = not found."""
    lib = os.environ.get("CS_LIBRARY_DIR", "")
    for d in [_found["dir"]] + ([os.path.join(lib, FOLDER)] if lib else []):
        if d and os.path.exists(os.path.join(d, "latest.json")):
            _found["dir"] = d
            return d
    for d in drive_dirs():
        if os.path.exists(os.path.join(d, FOLDER, "latest.json")):
            _found["dir"] = os.path.join(d, FOLDER)
            return _found["dir"]
    return None


def read_manifest(d, pubkey=None):
    """latest.json, only when its signature is ours. Raises ValueError otherwise."""
    with open(os.path.join(d, "latest.json"), encoding="utf-8") as f:
        m = json.load(f)
    if pubkey is None:
        with open(PUBKEY_FILE, encoding="utf-8") as f:
            pubkey = f.read().strip()
    try:
        ok = os.path.basename(m["file"]) == m["file"] and ed25519.verify(bytes.fromhex(pubkey), message(m), bytes.fromhex(m["sig"]))
    except (KeyError, TypeError, ValueError):
        ok = False
    if not ok:
        raise ValueError("the update file is not signed by us")
    return m


def look():
    """→ {"state": "new" | "latest" | "no_folder" | "bad", "version", "current", "notes", "ready"}"""
    cur = version_of(ROOT)
    out = {"state": "latest", "current": cur, "version": cur, "notes": "", "ready": False, "can": can_update()}
    d = update_dir()
    if not d:
        return dict(out, state="no_folder")
    try:
        m = read_manifest(d)
    except (OSError, ValueError) as e:
        return dict(out, state="bad", error=str(e))
    if ver(m["version"]) > ver(cur):
        out.update(state="new", version=m["version"], notes=str(m.get("notes") or "")[:600],
                   ready=version_of(CODE_HOME + ".ready") == m["version"])
    return out


def check_code(root):
    if not os.path.isfile(os.path.join(root, "server", "app.py")) or not os.path.isfile(os.path.join(root, "web", "index.html")):
        raise ValueError("the update has no code inside")
    for base, _dirs, files in os.walk(root):
        for fn in files:
            if fn.endswith(".py"):
                with open(os.path.join(base, fn), encoding="utf-8") as f:
                    ast.parse(f.read())   # SyntaxError is a ValueError-like stop for the caller


def stage(pubkey=None):
    """Copy, check and unpack the newest version to code.ready. → its version, or None when there is nothing newer."""
    d = update_dir()
    if not d:
        return None
    m = read_manifest(d, pubkey)
    ready = CODE_HOME + ".ready"
    if ver(m["version"]) <= ver(version_of(CODE_HOME)):
        return None
    if version_of(ready) == m["version"]:
        return m["version"]
    os.makedirs(HOME, exist_ok=True)
    tmp = tempfile.mkdtemp(prefix="upd_", dir=HOME)   # the same disk as the code: the last step is a rename
    try:
        z = os.path.join(tmp, "code.zip")
        shutil.copyfile(os.path.join(d, m["file"]), z)   # Google Drive downloads it here if it wasn't on this Mac yet
        h = hashlib.sha256()
        with open(z, "rb") as f:
            for b in iter(lambda: f.read(1 << 20), b""):
                h.update(b)
        if h.hexdigest() != m["sha256"] or os.path.getsize(z) != int(m["size"]):
            raise ValueError("the update has not finished syncing yet")
        x = os.path.join(tmp, "x")
        with zipfile.ZipFile(z) as zf:
            for n in zf.namelist():
                if n.startswith(("/", "\\")) or ".." in n.replace("\\", "/").split("/"):
                    raise ValueError("a bad path in the update")
            zf.extractall(x)
        check_code(x)
        if version_of(x) != m["version"]:
            raise ValueError("the update holds another version")
        shutil.rmtree(ready, ignore_errors=True)
        os.rename(x, ready)
        return m["version"]
    finally:
        shutil.rmtree(tmp, ignore_errors=True)


def swap_ready():
    """code.ready → code (the old one → code.prev). True when the code on disk has changed."""
    ready = CODE_HOME + ".ready"
    if not can_update() or not os.path.isfile(os.path.join(ready, "server", "app.py")):
        return False
    if ver(version_of(ready)) <= ver(version_of(CODE_HOME)):
        shutil.rmtree(ready, ignore_errors=True)
        return False
    prev = CODE_HOME + ".prev"
    shutil.rmtree(prev, ignore_errors=True)
    os.rename(CODE_HOME, prev)
    try:
        os.rename(ready, CODE_HOME)
    except OSError:
        os.rename(prev, CODE_HOME)
        raise
    return True
