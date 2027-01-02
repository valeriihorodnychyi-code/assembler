"""Captions Studio — local FastAPI server.

Runs on the user's Mac. The browser handles design/preview; this server handles
the heavy lifting (transcription + the Pillow/ffmpeg render). Same code can later
be deployed to a VPS with no rewrite.

Endpoints:
    GET  /                       -> the web app
    GET  /api/info               -> encoder, engines, style list
    GET  /api/styles             -> list saved styles
    GET  /api/styles/{name}      -> one style
    POST /api/styles             -> save a style {name, style}
    POST /api/transcribe         -> upload video, get word timecodes + a file_id
    POST /api/render             -> render formats for a file_id, get download links
    GET  /download/{fid}/{name}  -> fetch a rendered file
"""
import os
import re
import sys
import uuid
import shutil
import tempfile
from typing import Optional, List

from fastapi import FastAPI, UploadFile, File, Form, HTTPException, Request
from fastapi.responses import FileResponse, JSONResponse, Response
from fastapi.staticfiles import StaticFiles
from pydantic import BaseModel

# allow "python -m server.app" and direct execution
sys.path.insert(0, os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
# Optional offline Whisper (2.1.30): installed on demand from ⚙ Settings into ~/.assembler/pylib,
# because team builds no longer bundle it. APPENDED so the bundled libraries always win.
PYLIB = os.path.join(os.path.expanduser("~"), ".assembler", "pylib")
if os.path.isdir(PYLIB) and PYLIB not in sys.path:
    sys.path.append(PYLIB)
from engine import styles as st, compose, transcribe, ffmpeg_utils, localize, library, subtitles, textrules, synclab, jira, revoice, music11, bodydetect, selfupdate, blend  # noqa: E402
from engine.render_queue import RenderQueue  # noqa: E402

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
WEB_DIR = os.path.join(ROOT, "web")


def app_version():
    try:
        import json as __j
        with open(os.path.join(ROOT, "version.json"), encoding="utf-8") as __f:
            return __j.load(__f).get("version", "dev")
    except Exception:
        return "dev"


# Sessions live in the persistent per-machine home, NOT the system temp dir: macOS wipes
# /var/folders on its own, and a closed tab used to mean the pack was gone. A session = one
# folder of clips (+ project.json once the pack has been saved / autosaved).
WORK_ROOT = os.environ.get("CS_WORK_ROOT") or os.path.join(os.path.expanduser("~"), ".assembler", "sessions")
os.makedirs(WORK_ROOT, exist_ok=True)
TRASH_PREFIX = ".trash_"
UNSAVED_DAYS = float(os.environ.get("CS_UNSAVED_DAYS", "7"))    # a session that never became a project
TRASH_DAYS = float(os.environ.get("CS_TRASH_DAYS", "14"))       # a deleted project, before it really goes


def prune_sessions():
    """Housekeeping on start: drop sessions that never became a project (older than UNSAVED_DAYS)
    and deleted projects older than TRASH_DAYS. Saved projects are never touched."""
    import time as _t
    now, freed, n = _t.time(), 0, 0
    try:
        for d in os.listdir(WORK_ROOT):
            p = os.path.join(WORK_ROOT, d)
            if not os.path.isdir(p):
                continue
            age = (now - os.path.getmtime(p)) / 86400
            trash = d.startswith(TRASH_PREFIX)
            if (trash and age > TRASH_DAYS) or (not trash and age > UNSAVED_DAYS
                                                 and not os.path.exists(os.path.join(p, "project.json"))):
                for root, _, fs in os.walk(p):
                    for f in fs:
                        try:
                            freed += os.path.getsize(os.path.join(root, f))
                        except OSError:
                            pass
                shutil.rmtree(p, ignore_errors=True)
                n += 1
    except Exception as e:
        print(f"[sessions] prune skipped ({type(e).__name__}: {e})", flush=True)
        return
    if n:
        print(f"[sessions] pruned {n} old session(s), freed {freed/1e6:.0f} MB", flush=True)

# STYLES come in two tiers:
#   • OFFICIAL — curated presets shipped with the code (ROOT/styles), versioned & read-only.
#   • CUSTOM   — everyone's saved presets. These live NEXT TO the shared library folder
#                (<library>/_styles) so the whole team sees each other's styles the same way
#                they share bodies/packshots. If no shared library is set, they fall back to a
#                persistent per-machine folder (~/.assembler/styles) that survives updates.
# The UI merges both tiers (see styles.list_styles), so official + team customs both show up.
_ASSEMBLER_HOME = os.path.join(os.path.expanduser("~"), ".assembler")
os.environ.setdefault("CS_FONTS_DIR", os.path.join(ROOT, "fonts"))
st.FONTS_DIR = os.environ["CS_FONTS_DIR"]


def _seed_and_recover_styles():
    """Recover genuine custom presets from a previous code copy into the active custom dir.

    Only recovers user-made presets (skips names that are official, and never overwrites an
    existing file), so the shared folder isn't polluted with copies of shipped presets.
    """
    import glob as _glob, shutil as _sh
    dest = st.STYLES_DIR
    official = set(f[:-5] for f in os.listdir(st.OFFICIAL_STYLES_DIR)
                   if f.endswith(".json")) if os.path.isdir(st.OFFICIAL_STYLES_DIR) else set()
    try:
        os.makedirs(dest, exist_ok=True)
    except Exception:
        return
    # Also recover from the persistent local MIRROR (~/.assembler/styles). Every saved preset is
    # mirrored there (see post_style), so if the shared Drive folder gets wiped by corporate
    # retention/sync, the next launch re-seeds the customs from the local copy.
    sources = [os.path.join(_ASSEMBLER_HOME, "styles"),
               os.path.join(_ASSEMBLER_HOME, "code.prev", "styles"),
               os.path.join(_ASSEMBLER_HOME, "code", "styles")]
    for src in sources:
        if not os.path.isdir(src) or os.path.abspath(src) == os.path.abspath(dest):
            continue
        for f in _glob.glob(os.path.join(src, "*.json")):
            base = os.path.basename(f)
            if base[:-5] in official:      # official presets come via the merge, don't copy
                continue
            target = os.path.join(dest, base)
            if not os.path.exists(target):  # never overwrite a preset already there
                try:
                    _sh.copy2(f, target)
                except Exception:
                    pass


def _custom_styles_dir():
    """Where custom/team presets live. Next to a real shared library folder if one is set;
    otherwise a persistent per-machine folder (never inside the auto-updated code dir)."""
    lib = os.environ.get("CS_LIBRARY_DIR", "")
    in_code = os.path.abspath(lib).startswith(os.path.abspath(ROOT) + os.sep) if lib else True
    if lib and not in_code:
        return os.path.join(lib, "_styles")   # shared via the same Drive/Dropbox folder
    return os.path.join(_ASSEMBLER_HOME, "styles")


def _apply_styles_dirs():
    """(Re)point official + custom style dirs. Call after the library folder is resolved
    or changed at runtime, so styles always follow the shared library."""
    st.OFFICIAL_STYLES_DIR = os.path.join(ROOT, "styles")
    st.STYLES_DIR = _custom_styles_dir()
    os.environ["CS_OFFICIAL_STYLES_DIR"] = st.OFFICIAL_STYLES_DIR
    os.environ["CS_STYLES_DIR"] = st.STYLES_DIR
    _seed_and_recover_styles()
    _apply_caption_rules_path()


def _apply_caption_rules_path():
    """Keep the caption-rules file (keep-together / glue / widows) OUTSIDE the auto-updated
    code dir so custom phrases survive updates. Lives next to the shared library when one is
    set (so the whole team shares them), else in the persistent per-machine home. Seeded once
    from the shipped defaults so built-in rules aren't lost."""
    base = os.path.dirname(_custom_styles_dir())            # <library> or ~/.assembler
    dst = os.path.join(base, "caption_rules.json")
    shipped = os.path.join(ROOT, "caption_rules.json")
    try:
        os.makedirs(base, exist_ok=True)
        if not os.path.exists(dst):
            if os.path.exists(shipped):
                shutil.copy(shipped, dst)
        elif os.path.exists(shipped):
            # MERGE, don't just seed: rules shipped with the code (team-wide, edited on GitHub)
            # must reach everyone on update, while each machine keeps its own additions.
            # Local values win per key; new keys/entries from the code are added in.
            try:
                import json as _j
                ship = _j.load(open(shipped, encoding="utf-8"))
                local = _j.load(open(dst, encoding="utf-8"))

                def _merge(s, l):
                    if isinstance(s, dict) and isinstance(l, dict):
                        out = dict(s)
                        for k, v in l.items():
                            out[k] = _merge(s.get(k), v) if k in s else v
                        return out
                    if isinstance(s, list) and isinstance(l, list):
                        seen, out = set(), []
                        for x in s + l:                       # shipped first, then local extras
                            key = str(x).lower()
                            if key not in seen:
                                seen.add(key)
                                out.append(x)
                        return out
                    return l if l is not None else s

                merged = _merge(ship, local)
                # 2.24.1: files seeded by 1.9.24–2.0.0 kept «min_number: 2» (1–9 stay words: «seven min»); the
                # shipped rule is 1 (every number as digits) and «local wins» never let it through. Once, per file.
                _mig = list(merged.get("_migrated") or [])
                if "min_number_1" not in _mig:
                    for _lg, _cfg in ((merged.get("text_rules") or {}).items()):
                        if isinstance(_cfg, dict) and int(_cfg.get("min_number", 1) or 1) == 2:
                            _cfg["min_number"] = 1
                    merged["_migrated"] = _mig + ["min_number_1"]
                if merged != local:
                    _j.dump(merged, open(dst, "w", encoding="utf-8"), ensure_ascii=False, indent=2)
                    print("[rules] merged shipped caption rules into the local file", flush=True)
            except Exception as e:
                print(f"[rules] merge skipped ({type(e).__name__}: {e})", flush=True)
        os.environ["CS_CAPTION_RULES"] = dst
    except OSError:
        pass  # fall back to the shipped path (subtitles._rules_path default)

# Library lives in a configurable folder (point CS_LIBRARY_DIR / config.json
# "library_dir" at a shared Drive/Dropbox folder to share it across the team).
os.environ.setdefault("CS_LIBRARY_DIR", os.path.join(ROOT, "library"))
if "://" in os.environ.get("CS_LIBRARY_DIR", ""):   # a web link can never be a library folder
    os.environ["CS_LIBRARY_DIR"] = os.path.join(ROOT, "library")
library.LIBRARY_DIR = os.environ["CS_LIBRARY_DIR"]

import json as _json
import uuid as _uuid, hashlib as _hashlib

# Per-machine key store, OUTSIDE the shared project folder (~/.assembler/config.json).
# This is the preferred place for API keys so they aren't sitting in a folder the
# whole team can copy. It WINS over the legacy shared config.json below.
_PCFG = os.path.join(os.path.expanduser("~"), ".assembler", "config.json")
if os.path.exists(_PCFG):
    try:
        _pc = _json.load(open(_PCFG, encoding="utf-8"))
        if _pc.get("elevenlabs_api_key"):
            os.environ.setdefault("ELEVENLABS_API_KEY", _pc["elevenlabs_api_key"])
        if _pc.get("heygen_api_key"):
            os.environ.setdefault("HEYGEN_API_KEY", _pc["heygen_api_key"])
        if _pc.get("synclab_api_key"):
            os.environ.setdefault("SYNCLAB_API_KEY", _pc["synclab_api_key"])
        if _pc.get("gemini_api_key"):
            os.environ.setdefault("GEMINI_API_KEY", _pc["gemini_api_key"])
        if _pc.get("wavespeed_api_key"):
            os.environ.setdefault("WAVESPEED_API_KEY", _pc["wavespeed_api_key"])
        if _pc.get("adam_api_key"):     # 2.2.6 · ADAM read-only (the user's own key, like BodyUp)
            os.environ.setdefault("ADAM_API_KEY", _pc["adam_api_key"])
        if _pc.get("adam_env"):
            os.environ.setdefault("ADAM_ENV", _pc["adam_env"])
        # persist the chosen library folder across restarts — but ignore a stored web link
        # (an older build accepted URLs and pointed the whole library at a bogus folder)
        _lib = (_pc.get("library_dir") or "").strip()
        if _lib and "://" not in _lib:
            os.environ["CS_LIBRARY_DIR"] = os.path.expanduser(_lib)
            library.LIBRARY_DIR = os.environ["CS_LIBRARY_DIR"]
    except Exception:
        pass


def _log_timing(op, secs, meta=""):
    """Append one timing row to ~/.assembler/timings.csv.

    On-screen timers vanish with the toast; this file is the durable record used to
    benchmark machines (local Mac vs a cloud worker) and to size render capacity.
    Columns: when, op, seconds, encoder, machine, notes
    """
    try:
        os.makedirs(_ASSEMBLER_HOME, exist_ok=True)
        p = os.path.join(_ASSEMBLER_HOME, "timings.csv")
        new = not os.path.exists(p)
        with open(p, "a", encoding="utf-8") as f:
            if new:
                f.write("timestamp,op,seconds,encoder,machine,notes\n")
            import datetime as _dt
            enc = ffmpeg_utils.video_encoder()
            note = str(meta).replace(",", ";").replace("\n", " ")[:300]
            f.write(f"{_dt.datetime.now().isoformat(timespec='seconds')},{op},{secs:.2f},{enc},{machine_id()},{note}\n")
    except Exception:
        pass


def machine_id():
    """Short stable per-laptop id (from the MAC). A soft licensing deterrent — not real DRM."""
    return _hashlib.sha256(str(_uuid.getnode()).encode()).hexdigest()[:12]


def license_ok():
    """Open by default. If license.json exists with a non-empty 'allowed' list, only those
    machine ids may use the app. Admin (Val) maintains the list."""
    p = os.path.join(ROOT, "license.json")
    if not os.path.exists(p):
        return True
    try:
        d = _json.load(open(p, encoding="utf-8"))
        al = d.get("allowed", []) if isinstance(d, dict) else d
        return (not al) or (machine_id() in al)
    except Exception:
        return True


def save_keys(eleven, heygen, synclab="", gemini="", wavespeed="", adam_key="", adam_env=""):
    os.makedirs(os.path.dirname(_PCFG), exist_ok=True)
    cur = {}
    if os.path.exists(_PCFG):
        try:
            cur = _json.load(open(_PCFG, encoding="utf-8"))
        except Exception:
            cur = {}
    if eleven:
        cur["elevenlabs_api_key"] = eleven
        os.environ["ELEVENLABS_API_KEY"] = eleven
    if heygen:
        cur["heygen_api_key"] = heygen
        os.environ["HEYGEN_API_KEY"] = heygen
    if synclab:
        cur["synclab_api_key"] = synclab
        os.environ["SYNCLAB_API_KEY"] = synclab
    if gemini:
        cur["gemini_api_key"] = gemini
        os.environ["GEMINI_API_KEY"] = gemini
    if wavespeed:
        cur["wavespeed_api_key"] = wavespeed
        os.environ["WAVESPEED_API_KEY"] = wavespeed
    if adam_key:
        cur["adam_api_key"] = adam_key
        os.environ["ADAM_API_KEY"] = adam_key
    if adam_env in ("prod", "stage"):
        cur["adam_env"] = adam_env
        os.environ["ADAM_ENV"] = adam_env
    _json.dump(cur, open(_PCFG, "w", encoding="utf-8"), indent=2)


# Optional shared config.json (legacy fallback) so the team can set the key once in the
# project folder. Per-machine store above takes precedence.
_CFG = os.path.join(ROOT, "config.json")
if os.path.exists(_CFG):
    try:
        import json as _json
        _cfg = _json.load(open(_CFG, encoding="utf-8"))
        if _cfg.get("elevenlabs_api_key") and not os.environ.get("ELEVENLABS_API_KEY"):
            os.environ["ELEVENLABS_API_KEY"] = _cfg["elevenlabs_api_key"]
        if _cfg.get("heygen_api_key") and not os.environ.get("HEYGEN_API_KEY"):
            os.environ["HEYGEN_API_KEY"] = _cfg["heygen_api_key"]
        if _cfg.get("synclab_api_key") and not os.environ.get("SYNCLAB_API_KEY"):
            os.environ["SYNCLAB_API_KEY"] = _cfg["synclab_api_key"]
        if _cfg.get("gemini_api_key") and not os.environ.get("GEMINI_API_KEY"):
            os.environ["GEMINI_API_KEY"] = _cfg["gemini_api_key"]
        if _cfg.get("library_dir") and "://" not in _cfg["library_dir"] and not os.environ.get("CS_LIBRARY_DIR"):
            os.environ["CS_LIBRARY_DIR"] = os.path.expanduser(_cfg["library_dir"])
    except Exception:
        pass

# Library folder is now final → point styles next to it (or the local fallback) + recover.
_apply_styles_dirs()
try:      # keep the normalized-clip cache from growing forever (entries are rebuilt on demand)
    compose.prune_cache()
except Exception:
    pass
prune_sessions()          # unsaved sessions > 7 days, deleted projects > 14 days


# --- delivery: drop finished creatives into the team "Finished Work" Drive folder ----
# Local method: the file is copied into the Google-Drive-synced folder; Drive uploads it.
# No rclone / OAuth needed on a Mac that already syncs Drive (that's the headless-VPS path).


def _detect_drive_folder(folder_name):
    import glob as _g
    home = os.path.expanduser("~")
    roots = (_g.glob(os.path.join(home, "Library", "CloudStorage", "GoogleDrive-*"))
             + _g.glob(os.path.join(home, "Library", "CloudStorage", "Dropbox*"))
             + _g.glob(os.path.join(home, "Google Drive*")))
    mids = ["Shared drives/*", "Shared drives/*/*", "Спільні диски/*", "Спільні диски/*/*",
            "My Drive", "My Drive/*", "My Drive/*/*", "", "*"]
    for root in roots:
        if not os.path.isdir(root):
            continue
        for mid in mids:
            parts = [p for p in mid.split("/") if p]
            pat = os.path.join(root, *parts, folder_name) if parts else os.path.join(root, folder_name)
            hits = sorted(_g.glob(pat))
            if hits:
                return hits[0]
    return None


def _resolve_finished_dir(scan=False):
    """Where delivered creatives go. Reads env, then config — FAST, no disk scan.
    Only globs the Drive tree when scan=True, which happens lazily on the first delivery
    (never at startup), and the result is CACHED to config so it's never scanned again.
    (Scanning Google Drive at every launch was making the app slow to open.)"""
    d = os.environ.get("CS_FINISHED_DIR", "")
    if not d:
        try:
            if os.path.exists(_PCFG):
                d = (_json.load(open(_PCFG, encoding="utf-8")).get("finished_dir") or "")
        except Exception:
            d = ""
    if not d and scan:
        d = _detect_drive_folder("Finished Work") or ""
        if d:
            try:
                save_finished_dir(d)   # cache the hit so we never scan the Drive again
            except Exception:
                pass
    if d:
        os.environ["CS_FINISHED_DIR"] = os.path.expanduser(d)
    return os.environ.get("CS_FINISHED_DIR", "")


def save_finished_dir(path):
    path = os.path.expanduser((path or "").strip())
    if path:
        os.makedirs(path, exist_ok=True)
        os.environ["CS_FINISHED_DIR"] = path
    os.makedirs(os.path.dirname(_PCFG), exist_ok=True)
    cur = {}
    if os.path.exists(_PCFG):
        try:
            cur = _json.load(open(_PCFG, encoding="utf-8"))
        except Exception:
            cur = {}
    cur["finished_dir"] = path
    _json.dump(cur, open(_PCFG, "w", encoding="utf-8"), indent=2)


def _deliver_to_finished(named_paths):
    """named_paths = [(src_path, dest_filename)]. Copy each into the Finished Work folder."""
    dst = os.environ.get("CS_FINISHED_DIR", "")
    if not dst or not os.path.isdir(dst):
        return {"ok": False, "delivered": 0, "dir": dst, "reason": "no Finished Work folder set/synced"}
    n = 0
    for src, name in named_paths:
        try:
            shutil.copy2(src, os.path.join(dst, os.path.basename(name)))
            n += 1
        except Exception:
            pass
    return {"ok": True, "delivered": n, "dir": dst}


_resolve_finished_dir()

app = FastAPI(title="Captions Studio", version="0.1.0")

# ---------- Sub_ profile: the same app, captions only ----------
# CS_PROFILE=sub → a light captions tool (load · transcribe · text / captions · style · export).
# Everything else (Loc, Assemble, Seedance, re-voice, music, Jira, the library…) is hidden in the
# UI AND refused here, so a Sub_ install can't reach it even by URL. Default = the full Assembler.
PROFILE = (os.environ.get("CS_PROFILE") or "full").strip().lower()
SUB_API = ("/api/info", "/api/settings", "/api/shutdown", "/api/restart", "/api/update", "/api/styles", "/api/transcribe", "/api/transcribe_clip",
           "/api/layout", "/api/preview_frame", "/api/render", "/api/srt", "/api/font_metrics", "/api/text/clean", "/api/text/song", "/api/text/translate", "/api/captions/improve",
           "/api/caption_rules", "/api/project", "/api/projects", "/api/project_package", "/api/project_import", "/api/upload_clip", "/api/detect_cuts",
           "/api/voices", "/api/clip_info", "/api/reveal", "/api/setup/export", "/api/setup/import", "/api/waveform", "/api/stats",
           "/api/ping", "/api/bye", "/api/audio_as_video", "/api/clip_as_video", "/api/project/rename")


@app.middleware("http")
async def sub_profile_gate(request, call_next):
    if PROFILE == "sub":
        p = request.url.path
        if p.startswith("/api/") and not any(p == a or p.startswith(a + "/") for a in SUB_API):
            from fastapi.responses import JSONResponse
            return JSONResponse({"detail": "Not available in Sub_ (captions only)."}, status_code=404)
        if p.startswith(("/library", "/download_locs")):
            from fastapi.responses import JSONResponse
            return JSONResponse({"detail": "Not available in Sub_."}, status_code=404)
    return await call_next(request)


def _index_html():
    with open(os.path.join(WEB_DIR, "index.html"), encoding="utf-8") as f:
        html = f.read()
    if PROFILE == "sub":   # the page knows it's Sub_ before any script runs
        html = html.replace("<head>", "<head><script>window.CS_PROFILE='sub'</script>", 1)
        html = html.replace("<body>", "<body class='sub'>", 1)
    return html


@app.middleware("http")
async def no_cache_html(request, call_next):
    """Never cache the app shell, so code updates always show after a restart."""
    resp = await call_next(request)
    p = request.url.path
    if p == "/" or p.endswith((".html", ".js", ".css")):
        resp.headers["Cache-Control"] = "no-store, must-revalidate"
    return resp


_FID = re.compile(r"^[A-Za-z0-9_-]{1,64}$")


def _fid_ok(fid) -> bool:
    """A session id is a short token we generated — never a path ("../", "/")."""
    return bool(fid) and bool(_FID.match(str(fid)))


def _session_dir(fid: str) -> str:
    if not _fid_ok(fid):
        raise HTTPException(400, "Bad session id")
    d = os.path.join(WORK_ROOT, fid)
    if not os.path.isdir(d):
        raise HTTPException(404, "Unknown file_id (session expired?)")
    return d


def list_fonts():
    """Every font in fonts/, including SUBFOLDERS — so a family can live in its own folder
    (fonts/Poppins/Poppins-SemiBold.ttf) and stay tidy on GitHub. Returns paths relative to
    fonts/ ('Poppins/Poppins-Bold.ttf' or just 'Oswald-Bold.ttf' for flat files)."""
    d = st.FONTS_DIR
    if not os.path.isdir(d):
        return []
    out = []
    for base, dirs, files in os.walk(d):
        dirs[:] = [x for x in dirs if not x.startswith(".")]
        for f in files:
            if f.lower().endswith((".ttf", ".otf", ".ttc")) and not f.startswith("."):
                out.append(os.path.relpath(os.path.join(base, f), d))
    return sorted(out, key=str.lower)


# ----- 🎵 Song localization TEST (2.1.42): same song, other words — ElevenLabs Music v2.5 ---------
def _song_state_path(sdir, key):
    return os.path.join(sdir, f"songloc_{key}.json")


@app.post("/api/song/analyze")
async def song_analyze(file_id: str = Form(...), clip: str = Form(""), file: UploadFile = File(None)):
    """Upload the ORIGINAL song once to ElevenLabs (stored for inpainting) and get its sections
    (lyrics, lengths, styles). Source: an uploaded audio file (the clean Suno mp3 is best) or the
    audio of `clip`. Cached by the source file, so a second analyze of the same song is free."""
    import hashlib, json as _json, requests as _rq, subprocess as _sp
    from engine import songloc
    sdir = _session_dir(file_id)
    if file is not None and file.filename:
        ext = os.path.splitext(file.filename)[1].lower() or ".mp3"
        raw = await file.read()
        key = hashlib.sha1(raw).hexdigest()[:12]
        src = os.path.join(sdir, f"songsrc_{key}{ext}")
        if not os.path.exists(src):
            with open(src, "wb") as f:
                f.write(raw)
    else:
        cp = os.path.join(sdir, os.path.basename(clip or ""))
        if not clip or not os.path.exists(cp):
            raise HTTPException(400, "Open a clip with the song — or choose the song file.")
        stt = os.stat(cp)
        key = hashlib.sha1(f"{os.path.basename(cp)}|{stt.st_size}|{int(stt.st_mtime)}".encode()).hexdigest()[:12]
        src = os.path.join(sdir, f"songsrc_{key}.mp3")
        if not os.path.exists(src):
            _sp.run(["ffmpeg", "-y", "-i", cp, "-vn", "-ac", "2", "-ar", "48000", "-c:a", "libmp3lame", "-b:a", "192k", src],
                    capture_output=True, timeout=300)
        if not os.path.exists(src):
            raise HTTPException(400, "This clip has no audio.")
    stp = _song_state_path(sdir, key)
    if os.path.exists(stp):
        with open(stp, encoding="utf-8") as f:
            st_ = _json.load(f)
        return {"key": key, "rows": st_["rows"], "duration": st_.get("duration"), "cached": True}
    try:
        up = songloc.upload(src, _rq)
    except Exception as e:  # noqa: BLE001
        raise HTTPException(400, f"ElevenLabs upload: {e}")
    rows_ = songloc.rows(up["plan"])
    if not rows_:
        raise HTTPException(400, "ElevenLabs returned no sections for this song.")
    dur = round(sum(r["dur_ms"] for r in rows_) / 1000, 2)
    with open(stp, "w", encoding="utf-8") as f:
        _json.dump({"song_id": up["song_id"], "rows": rows_, "words": up["words"], "src": os.path.basename(src),
                    "duration": dur}, f, ensure_ascii=False)
    return {"key": key, "rows": rows_, "duration": dur, "cached": False}


class SongTranslateReq(BaseModel):
    file_id: str
    key: str
    lang: str = "es"


@app.post("/api/song/translate")
def song_translate(req: SongTranslateReq):
    """Singable draft translation, section by section (same line count, ~same syllables) — a DRAFT:
    a native speaker checks it, claims go to Legal."""
    import json as _json, requests as _rq
    from engine import songloc, wavespeed as ws
    sdir = _session_dir(req.file_id)
    stp = _song_state_path(sdir, os.path.basename(req.key))
    if not os.path.exists(stp):
        raise HTTPException(404, "Analyze the song first.")
    if not os.environ.get("WAVESPEED_API_KEY"):
        raise HTTPException(400, "No WaveSpeed key (LLM) — ⚙ Settings → API keys.")
    with open(stp, encoding="utf-8") as f:
        st_ = _json.load(f)
    try:
        texts = songloc.translate(st_["rows"], req.lang, lambda p, system=None: ws.llm(p, _rq, system=system, max_tokens=2500, timeout=90))
    except Exception as e:  # noqa: BLE001
        raise HTTPException(400, str(e))
    return {"lang": req.lang, "texts": texts}


class SongGenerateReq(BaseModel):
    file_id: str
    key: str
    lang: str = "es"
    texts: List[List[str]] = []
    strength: str = "high"
    keep_instrumental: bool = True
    clip: str = ""
    mode: str = "beat"          # beat · fresh · mix (see engine/songloc.build_plan)
    seed: Optional[int] = None


@app.post("/api/song/generate")
def song_generate(req: SongGenerateReq):
    """→ the localized song (mp3) + the clip with it as its sound (picture untouched, same length)."""
    import json as _json, requests as _rq, subprocess as _sp, time as _t
    from engine import songloc
    sdir = _session_dir(req.file_id)
    stp = _song_state_path(sdir, os.path.basename(req.key))
    if not os.path.exists(stp):
        raise HTTPException(404, "Analyze the song first.")
    with open(stp, encoding="utf-8") as f:
        st_ = _json.load(f)
    rows_ = st_["rows"]
    texts = (req.texts or []) + [[] for _ in range(len(rows_) - len(req.texts or []))]
    mode = req.mode if req.mode in songloc.MODES else "beat"
    cond = None
    if mode == "beat":                      # the original's INSTRUMENTAL, stored once per song
        cond = st_.get("inst_song_id")
        if not cond:
            from engine import music11
            try:
                inst, _voc = music11.separate_music(os.path.join(sdir, st_["src"]), _rq)
                ip = os.path.join(sdir, f"songinst_{req.key}.mp3")
                with open(ip, "wb") as f:
                    f.write(inst)
                cond = songloc.upload(ip, _rq, plan=False)["song_id"]
            except Exception as e:  # noqa: BLE001
                raise HTTPException(400, f"Instrumental reference: {e}")
            st_["inst_song_id"] = cond
            with open(stp, "w", encoding="utf-8") as f:
                _json.dump(st_, f, ensure_ascii=False)
    plan = songloc.build_plan(st_["song_id"], rows_, texts[:len(rows_)], req.strength, req.keep_instrumental,
                              lang=req.lang, mode=mode, cond_song_id=cond)
    t0 = _t.time()
    try:
        audio = songloc.compose(plan, _rq, seed=req.seed)
    except Exception as e:  # noqa: BLE001
        raise HTTPException(400, f"ElevenLabs compose: {e}")
    lang = re.sub(r"[^a-z]", "", (req.lang or "xx").lower())[:3] or "xx"
    n = 1
    while os.path.exists(os.path.join(sdir, f"song_{req.key}_{lang}_{n}.mp3")):
        n += 1
    mp3 = f"song_{req.key}_{lang}_{n}.mp3"
    with open(os.path.join(sdir, mp3), "wb") as f:
        f.write(audio)
    _log_timing("song_localize", _t.time() - t0, f"lang={lang} mode={mode} strength={req.strength} seed={req.seed} chunks={len(plan['chunks'])}")
    out = {"audio": mp3, "audio_url": f"/clip/{req.file_id}/{mp3}", "seconds": round(_t.time() - t0, 1), "mode": mode}
    vid = _song_onto_clip(sdir, req.clip, mp3, lang, n)
    if vid:
        out.update(clip=vid, url=f"/clip/{req.file_id}/{vid}")
    return out


def _song_onto_clip(sdir, clip, mp3, lang, n=None, offset=0.0):
    """The clip with `mp3` as its sound (picture untouched, same length). `offset` = where the clip's
    t=0 sits in the song (another stretch of the same song); < 0 = the clip starts before the song."""
    import subprocess as _sp
    cp = os.path.join(sdir, os.path.basename(clip or ""))
    if not clip or not os.path.exists(cp):
        return None
    stem = re.sub(r"_mix_[0-9a-f]{10}$", "", os.path.splitext(os.path.basename(clip))[0])
    L = lang.upper()
    base = re.sub(r"_EN_", f"_{L}_", stem, count=1, flags=re.I) if re.search(r"_EN_", stem, re.I) else f"{stem}_{L}"
    if n is None:                       # first free name
        n = 1
        while os.path.exists(os.path.join(sdir, base + (f"_v{n}" if n > 1 else "") + ".mp4")):
            n += 1
    vid = base + (f"_v{n}" if n > 1 else "") + ".mp4"   # WF_…_WO_EN_… → WF_…_WO_ES_… (the same rule as Export)
    vd = ffmpeg_utils.get_video_duration(cp)
    off = float(offset or 0)
    ain = (["-ss", f"{off:.3f}"] if off > 0 else []) + ["-i", os.path.join(sdir, mp3)]
    af = (f"adelay={int(round(-off * 1000))}:all=1," if off < 0 else "") + "apad"
    _sp.run(["ffmpeg", "-nostdin", "-y", "-i", cp] + ain + ["-map", "0:v:0", "-map", "1:a:0",
             "-c:v", "copy", "-af", af, "-t", f"{vd:.3f}", "-c:a", "aac", "-b:a", "192k", "-ar", "44100",
             "-ac", "2", os.path.join(sdir, vid)], capture_output=True, timeout=300)
    return vid if os.path.exists(os.path.join(sdir, vid)) else None


class SongSameReq(BaseModel):
    file_id: str
    clips: List[str] = []


@app.post("/api/song/same")
def song_same(req: SongSameReq):
    """🎵 Which clips of the pack carry the SAME song (2.2.23): the longest clip is the master, every
    other clip → where it sits in the master's audio + how sure. Local only (ffmpeg + numpy), free."""
    from engine import songmatch
    sdir = _session_dir(req.file_id)
    paths = {}
    for c in req.clips:
        cp = os.path.join(sdir, os.path.basename(c or ""))
        if c and os.path.exists(cp):
            paths[c] = cp
    if len(paths) < 2:
        return {"master": None, "clips": {}}
    dur = {c: ffmpeg_utils.get_video_duration(p) or 0 for c, p in paths.items()}
    master = max(dur, key=lambda c: dur[c])
    others = [c for c in paths if c != master]
    m = songmatch.match(paths[master], [paths[c] for c in others])
    return {"master": master, "master_dur": dur[master],
            "clips": {c: dict(m[paths[c]], dur=dur[c]) for c in others}}


class SongApplyReq(BaseModel):
    file_id: str
    audio: str                  # the master's localized song (mp3 in the session)
    clip: str
    offset: float = 0.0
    lang: str = "es"


@app.post("/api/song/apply")
def song_apply(req: SongApplyReq):
    """The master's localized song onto another clip of the same song, at that clip's stretch."""
    sdir = _session_dir(req.file_id)
    mp3 = os.path.basename(req.audio or "")
    if not mp3 or not os.path.exists(os.path.join(sdir, mp3)):
        raise HTTPException(404, "Localized song not found.")
    lang = re.sub(r"[^a-z]", "", (req.lang or "xx").lower())[:3] or "xx"
    vid = _song_onto_clip(sdir, req.clip, mp3, lang, None, req.offset)
    if not vid:
        raise HTTPException(400, "Couldn’t put the song onto the clip.")
    return {"clip": vid, "url": f"/clip/{req.file_id}/{vid}"}


# ----- 🎙 Dub / 📢 Voice-over (2.1.47): speech localization without lips, ElevenLabs only ------
import threading as _thr
_SPEECH_LOCK = _thr.Lock()
_SPEECH_KEYLOCKS = {}
_SPEECH_CLONES = {}     # (file_id, key) → voice_id of the instant clone (DUB), deleted by /api/speech/done


class SpeechLocReq(BaseModel):
    file_id: str
    clip: str
    words: List[dict] = []
    lang: str = "es"
    mode: str = "dub"          # dub = same voice (clone) · vo = narrator on top, original voice ducked underneath
    gender: str = ""           # vo: "female" / "male" — empty = guess from the voice pitch


def _speech_key(cp):
    import hashlib
    stt = os.stat(cp)
    return hashlib.sha1(f"{os.path.basename(cp)}|{stt.st_size}|{int(stt.st_mtime)}".encode()).hexdigest()[:12]


def _speech_stems(sdir, cp, key, _rq):
    """Instrumental + vocals of the clip — ElevenLabs stem separation, once per clip version."""
    import subprocess as _sp
    from engine import music11
    inst, voc = os.path.join(sdir, f"speech_{key}_inst.mp3"), os.path.join(sdir, f"speech_{key}_voc.mp3")
    if os.path.exists(inst) and os.path.exists(voc):
        return inst, voc
    src = os.path.join(sdir, f"speech_{key}_src.mp3")
    if not os.path.exists(src):
        _sp.run(["ffmpeg", "-v", "error", "-y", "-i", cp, "-vn", "-ac", "2", "-ar", "44100", "-c:a", "libmp3lame", "-b:a", "192k", src],
                check=True, timeout=300)
    a, v = music11.separate_music(src, _rq)
    with open(inst, "wb") as f:
        f.write(a)
    with open(voc, "wb") as f:
        f.write(v or b"")
    return inst, voc


@app.post("/api/speech/localize")
def speech_localize(req: SpeechLocReq):
    """One language → a new clip: the translation spoken in the speaker's own voice (dub) or by a
    narrator over the quiet original (vo), music / SFX untouched, captions from the TTS timing."""
    import json as _json, requests as _rq, subprocess as _sp, tempfile as _tf, time as _t, shutil as _sh
    from engine import speechloc as SL, revoice as RV, wavespeed as ws
    sdir = _session_dir(req.file_id)
    cp = os.path.join(sdir, os.path.basename(req.clip or ""))
    if not req.clip or not os.path.exists(cp):
        raise HTTPException(404, "Open the clip first.")
    if not os.environ.get("ELEVENLABS_API_KEY"):
        raise HTTPException(400, "No ElevenLabs key — add it in ⚙ Settings.")
    if not os.environ.get("WAVESPEED_API_KEY"):
        raise HTTPException(400, "No WaveSpeed key (LLM) — ⚙ Settings → API keys.")
    mode = "vo" if req.mode == "vo" else "dub"
    sents = SL.sentences(req.words)
    if not sents:
        raise HTTPException(400, "No words in this clip — Transcribe it first.")
    t0 = _t.time()
    key = _speech_key(cp)
    with _SPEECH_LOCK:
        kl = _SPEECH_KEYLOCKS.setdefault((req.file_id, key), _thr.Lock())
    with kl:                                            # stems and the clone are made once, then shared by every language
        try:
            inst, voc = _speech_stems(sdir, cp, key, _rq)
        except Exception as e:  # noqa: BLE001
            raise HTTPException(400, f"Separating voice and music: {e}")
        voice, who = None, ""
        if mode == "dub":
            voice = _SPEECH_CLONES.get((req.file_id, key))
            if not voice:
                smp = os.path.join(sdir, f"speech_{key}_sample.mp3")
                _sp.run(["ffmpeg", "-v", "error", "-y", "-i", voc, "-t", "110", "-c:a", "libmp3lame", "-b:a", "128k", smp], check=True)
                try:
                    voice = RV.clone_voice(smp, _rq)
                except Exception as e:  # noqa: BLE001
                    raise HTTPException(400, str(e))
                _SPEECH_CLONES[(req.file_id, key)] = voice
            who = "same voice (clone)"
        else:
            g = req.gender if req.gender in ("female", "male") else ""
            if not g:
                hz = RV.voice_pitch(voc, [(s["start"], s["end"]) for s in sents])
                g = "male" if (hz and hz < 165) else "female"
            voice, who = SL.NARRATORS[g], f"narrator ({g})"
    try:
        texts = SL.translate(sents, req.lang, lambda p, system=None: ws.llm(p, _rq, system=system, max_tokens=2500, timeout=90))
    except Exception as e:  # noqa: BLE001
        raise HTTPException(400, f"Translation: {e}")
    clip_dur = ffmpeg_utils.get_video_duration(cp)
    wd = _tf.mkdtemp(prefix="speech_", dir=sdir)
    try:
        pieces = []
        for k, ((t_0, room), txt) in enumerate(zip(SL.slots(sents, clip_dur, mode), texts)):
            if not txt.strip():
                continue
            try:
                audio, al = RV.synth(voice, txt, _rq, previous_text=" ".join(texts[max(0, k - 2):k]),
                                     next_text=" ".join(texts[k + 1:k + 3]))
            except Exception as e:  # noqa: BLE001
                raise HTTPException(400, f"Voice line {k + 1}: {e}")
            lp = os.path.join(wd, f"line_{k}.mp3")
            with open(lp, "wb") as f:
                f.write(audio)
            pieces.append({"path": lp, "t0": t_0, "room": room, "words": RV.alignment_words(al)})
        lines = SL.place_lines(pieces, wd, clip_dur, mode)
        stem = re.sub(r"_mix_[0-9a-f]{10}$", "", os.path.splitext(os.path.basename(req.clip))[0])
        L = re.sub(r"[^a-z]", "", req.lang.lower())[:3].upper() or "XX"
        base = re.sub(r"_EN_", f"_{L}_", stem, count=1, flags=re.I) if re.search(r"_EN_", stem, re.I) else f"{stem}_{L}"
        tag = "_VO" if mode == "vo" else "_DUB"
        n = 1
        while os.path.exists(os.path.join(sdir, f"{base}{tag}{'' if n == 1 else f'_v{n}'}.mp4")):
            n += 1
        out = f"{base}{tag}{'' if n == 1 else f'_v{n}'}.mp4"
        try:
            SL.mix(cp, inst, voc, lines, os.path.join(sdir, out), mode, clip_dur,
                   extend=(lines[0].get("extend") if lines else 0.0) or 0.0)
        except _sp.CalledProcessError as e:
            raise HTTPException(500, f"Mixing failed: {(e.stderr or b'').decode('utf-8', 'ignore')[-300:]}")
    finally:
        _sh.rmtree(wd, ignore_errors=True)
    words = [w for ln in lines for w in ln["words"]]
    _log_timing("speech_localize", _t.time() - t0, f"lang={L} mode={mode} lines={len(lines)} sped={sum(1 for x in lines if x['tempo'] > 1)}")
    return {"clip": out, "url": f"/clip/{req.file_id}/{out}", "words": words, "voice": who, "lang": req.lang.lower(),
            "lines": [{"src": s["text"], "text": t} for s, t in zip(sents, texts)],
            "sped_up": sum(1 for x in lines if x["tempo"] > 1.0), "seconds": round(_t.time() - t0, 1),
            "extended": (lines[0].get("extend") if lines else 0.0) or 0.0, "orig_duration": round(clip_dur, 3)}


class SpeechDoneReq(BaseModel):
    file_id: str
    clip: str = ""


@app.post("/api/speech/done")
def speech_done(req: SpeechDoneReq):
    """Delete the temporary voice clone(s) of this session (ElevenLabs keeps a limited number of voices)."""
    import requests as _rq
    from engine import revoice as RV
    gone = 0
    for k in [k for k in list(_SPEECH_CLONES) if k[0] == req.file_id]:
        vid = _SPEECH_CLONES.pop(k, None)
        if vid and RV.delete_voice(vid, _rq):
            gone += 1
    return {"deleted": gone}


# ----- Assemble board: planned running time (2.1.31) -----------------------------------------
_DUR_CACHE = {}


class DurReq(BaseModel):
    file_id: str = ""
    refs: List[dict] = []   # [{"type":"library|session","ref":"..."}]


@app.post("/api/durations")
def durations(req: DurReq):
    """Seconds per board item (hook / body part / packshot) so the board can show the creative's
    planned running time before anything is rendered. ffprobe once per file (cached by size+mtime)."""
    sdir = _session_dir(req.file_id) if req.file_id else None
    out = {}
    for r in req.refs[:200]:
        t, ref = r.get("type"), r.get("ref", "")
        p = None
        if t == "library":
            p = library.item_path(ref)
        elif sdir:
            for base in (os.path.join(sdir, "output"), sdir):
                c = os.path.join(base, os.path.basename(ref))
                if os.path.exists(c):
                    p = c
                    break
        if not p:
            out[ref] = None
            continue
        try:
            stt = os.stat(p)
            key = (p, stt.st_size, int(stt.st_mtime))
            if key not in _DUR_CACHE:
                _DUR_CACHE[key] = round(float(ffmpeg_utils.get_video_duration(p) or 0), 3)
            out[ref] = _DUR_CACHE[key]
        except Exception:  # noqa: BLE001
            out[ref] = None
    return {"durations": out}


# ----- ⚙ Settings → Whisper (offline) — optional install --------------------------------------
_WHISPER_JOB = {"state": "idle", "log": [], "error": ""}


def _whisper_log(msg):
    print(f"[whisper-install] {msg}", flush=True)
    _WHISPER_JOB["log"] = (_WHISPER_JOB["log"] + [msg])[-12:]


def _whisper_install_cmd():
    """pip command that puts faster-whisper where THIS interpreter will find it.
    Dev run (a real venv): plain pip into it. Frozen .app (no pip inside): the Mac's own python3
    downloads wheels built for the BUNDLED Python version / this CPU into ~/.assembler/pylib."""
    import platform
    if not getattr(sys, "frozen", False):
        return [sys.executable, "-m", "pip", "install", "--upgrade", "faster-whisper"]
    py = next((c for c in (shutil.which("python3"), "/opt/homebrew/bin/python3", "/usr/local/bin/python3", "/usr/bin/python3")
               if c and os.path.exists(c)), None)
    if not py:
        raise RuntimeError("python3 isn’t installed on this Mac — install Command Line Tools (in Terminal: xcode-select --install) and try again")
    arch = "arm64" if platform.machine() == "arm64" else "x86_64"
    plats = []
    for v in ("11_0", "12_0", "13_0", "14_0", "15_0"):
        plats += ["--platform", f"macosx_{v}_{arch}", "--platform", f"macosx_{v}_universal2"]
    if arch == "x86_64":
        plats += ["--platform", "macosx_10_9_x86_64", "--platform", "macosx_10_15_x86_64"]
    ver = f"{sys.version_info.major}.{sys.version_info.minor}"
    return [py, "-m", "pip", "install", "--upgrade", "--target", PYLIB, "--only-binary=:all:",
            "--implementation", "cp", "--python-version", ver] + plats + ["faster-whisper"]


def _whisper_install_run(model):
    import subprocess as _sp
    import importlib
    try:
        _WHISPER_JOB.update(state="installing", error="", log=[])
        if not transcribe.whisper_available():
            os.makedirs(PYLIB, exist_ok=True)
            cmd = _whisper_install_cmd()
            _whisper_log("pip: " + " ".join(cmd[:4]) + " … faster-whisper")
            p = _sp.Popen(cmd, stdout=_sp.PIPE, stderr=_sp.STDOUT, text=True)
            for line in p.stdout:
                line = line.strip()
                if line.startswith(("Collecting", "Downloading", "Successfully", "ERROR")):
                    _whisper_log(line[:160])
            if p.wait() != 0:
                raise RuntimeError("pip couldn’t install faster-whisper (details in the server log)")
            if PYLIB not in sys.path:
                sys.path.append(PYLIB)
            importlib.invalidate_caches()
        if not transcribe.whisper_available():
            raise RuntimeError("package installed but can’t be imported — restart Assembler")
        _WHISPER_JOB["state"] = "model"
        _whisper_log(f"downloading model «{model}» (one time only)…")
        from faster_whisper import WhisperModel
        WhisperModel(model, device="cpu", compute_type="int8")
        _whisper_log("done ✓")
        _WHISPER_JOB["state"] = "done"
    except Exception as e:  # noqa: BLE001
        _WHISPER_JOB.update(state="error", error=str(e))
        _whisper_log("✕ " + str(e))


@app.get("/api/whisper/status")
def whisper_status():
    return {"available": transcribe.whisper_available(), "state": _WHISPER_JOB["state"],
            "log": _WHISPER_JOB["log"], "error": _WHISPER_JOB["error"], "frozen": bool(getattr(sys, "frozen", False))}


class WhisperInstallReq(BaseModel):
    model: str = "small"


@app.post("/api/whisper/install")
def whisper_install(req: WhisperInstallReq):
    import threading
    if _WHISPER_JOB["state"] in ("installing", "model"):
        return whisper_status()
    model = req.model if req.model in ("small", "medium", "large-v3") else "small"
    threading.Thread(target=_whisper_install_run, args=(model,), daemon=True).start()
    _WHISPER_JOB["state"] = "installing"
    return whisper_status()


@app.get("/api/info")
def info():
    return {
        "encoder": ffmpeg_utils.video_encoder(),
        "engines": ["scribe"] + (["whisper"] if transcribe.whisper_available() else []),
        "scribe_key_present": bool(os.environ.get("ELEVENLABS_API_KEY")),
        "heygen_key_present": bool(os.environ.get("HEYGEN_API_KEY")),
        "formats": list(ffmpeg_utils.DIMS.keys()),
        "styles": st.list_styles(),
        "fonts": list_fonts(),
        "default_style": st.DEFAULT_STYLE,
        "machine_id": machine_id(),
        "allowed": license_ok(),
        "version": app_version(),
        "boot": _BOOT,
        # true only in the maintainer's git clone (run.command from the repo). The packaged .app
        # and auto-updated code have no .git, so the 'Save as app default' button is hidden there
        # (it would write into the bundle and never reach GitHub).
        "maintainer": os.path.isdir(os.path.join(ROOT, ".git")),
        "profile": PROFILE,
    }


def _looks_like_url(p):
    import re as _re
    return bool(_re.match(r"^[a-zA-Z][a-zA-Z0-9+.-]*://", (p or "").strip()))


@app.get("/api/drive_roots")
def drive_roots():
    """Candidate LOCAL paths of synced cloud folders on this Mac, so the user can pick one
    instead of pasting a web link (Google Drive for desktop mounts under ~/Library/CloudStorage)."""
    home = os.path.expanduser("~")
    out, seen = [], set()

    def add(p):
        if os.path.isdir(p) and p not in seen:
            seen.add(p)
            out.append(p)
    cs = os.path.join(home, "Library", "CloudStorage")
    if os.path.isdir(cs):
        for e in sorted(os.listdir(cs)):
            p = os.path.join(cs, e)
            add(p)
            for sub in ("My Drive", "Мій диск", "Shared drives", "Спільні диски"):
                add(os.path.join(p, sub))
    for e in sorted(os.listdir(home)) if os.path.isdir(home) else []:
        low = e.lower()
        if low.startswith("google drive") or low.startswith("dropbox"):
            add(os.path.join(home, e))
    return {"roots": out[:40], "current": os.environ.get("CS_LIBRARY_DIR", "")}


def save_library_dir(path):
    """Persist the shared library folder to the per-machine config and apply it live."""
    path = os.path.expanduser((path or "").strip().strip('"').strip("'"))
    if not path:
        return
    # A web link (https://drive.google.com/…) can't be read by ffmpeg or Python. It used to be
    # accepted and os.makedirs() then CREATED a folder literally named after the URL — the
    # library looked "✓ set" and was permanently empty. Refuse it with a usable hint instead.
    if _looks_like_url(path):
        raise HTTPException(400,
                            "This is a web link, not a folder on this Mac. Open the folder in Finder "
                            "(Google Drive), right-click → «Copy as Pathname» (⌥⌘C) and paste the PATH, "
                            "e.g. /Users/…/Library/CloudStorage/GoogleDrive-…/My Drive/Assembler_Library")
    if not os.path.isdir(path):
        parent = os.path.dirname(path.rstrip(os.sep))
        if not (parent and os.path.isdir(parent)):
            raise HTTPException(400, f"Folder doesn’t exist, and neither does its parent folder: {path}")
        os.makedirs(path, exist_ok=True)   # only one new level, inside a folder that really exists
    os.environ["CS_LIBRARY_DIR"] = path
    library.LIBRARY_DIR = path
    _apply_styles_dirs()   # styles follow the shared library folder (or fall back locally)
    os.makedirs(os.path.dirname(_PCFG), exist_ok=True)
    cur = {}
    if os.path.exists(_PCFG):
        try:
            cur = _json.load(open(_PCFG, encoding="utf-8"))
        except Exception:
            cur = {}
    cur["library_dir"] = path
    _json.dump(cur, open(_PCFG, "w", encoding="utf-8"), indent=2)


class DeliverReq(BaseModel):
    file_id: str
    shots: List[dict] = []   # [{"file": "batch_x.mp4", "name": "PROJ-123_hook1_es"}]


@app.post("/api/deliver_finished")
def deliver_finished(req: DeliverReq):
    """Copy the named finished creatives into the team 'Finished Work' Drive folder
    (Google Drive for Desktop uploads them). Names use the same creative names as export."""
    sdir = _session_dir(req.file_id)
    out = os.path.join(sdir, "output")
    if not os.environ.get("CS_FINISHED_DIR", ""):
        _resolve_finished_dir(scan=True)   # lazy one-time Drive scan on first delivery (then cached)
    named = []
    for s in (req.shots or []):
        vf = os.path.join(out, os.path.basename(s.get("file", "")))
        if not os.path.exists(vf):
            continue
        nm = _safe_name(s.get("name"), os.path.splitext(os.path.basename(vf))[0])
        named.append((vf, nm + ".mp4"))
    if not named:  # no naming info → deliver whatever finals exist, as-is
        import glob as _g
        for v in (sorted(_g.glob(os.path.join(out, "batch_*.mp4"))) or sorted(_g.glob(os.path.join(out, "*.mp4")))):
            named.append((v, os.path.basename(v)))
    res = _deliver_to_finished(named)
    if not res["ok"]:
        raise HTTPException(400, res.get("reason", "delivery unavailable"))
    return res


class KeysReq(BaseModel):
    elevenlabs_api_key: Optional[str] = None
    heygen_api_key: Optional[str] = None
    synclab_api_key: Optional[str] = None
    gemini_api_key: Optional[str] = None
    wavespeed_api_key: Optional[str] = None
    adam_api_key: Optional[str] = None
    adam_env: Optional[str] = None
    jira_email: Optional[str] = None
    jira_api_token: Optional[str] = None
    jira_site: Optional[str] = None
    library_dir: Optional[str] = None
    finished_dir: Optional[str] = None


@app.get("/api/settings")
def get_settings():
    return {"machine_id": machine_id(), "allowed": license_ok(),
            "scribe_key_present": bool(os.environ.get("ELEVENLABS_API_KEY")),
            "heygen_key_present": bool(os.environ.get("HEYGEN_API_KEY")),
            "synclab_key_present": bool(os.environ.get("SYNCLAB_API_KEY")),
            "gemini_key_present": bool(os.environ.get("GEMINI_API_KEY")),
            "wavespeed_key_present": bool(os.environ.get("WAVESPEED_API_KEY")),
            "adam_key_present": bool(os.environ.get("ADAM_API_KEY")), "adam_env": os.environ.get("ADAM_ENV", "prod"),
            "jira_configured": jira.configured(),
            "jira_email": jira.load_creds()[1],
            "library_dir": os.environ.get("CS_LIBRARY_DIR", ""),
            "library_exists": os.path.isdir(os.environ.get("CS_LIBRARY_DIR", "")),
            "finished_dir": os.environ.get("CS_FINISHED_DIR", ""),
            "finished_exists": os.path.isdir(os.environ.get("CS_FINISHED_DIR", "")),
            "keys_location": _PCFG}


def save_jira(email="", token="", site=""):
    """Each designer's OWN Jira token, per machine — never shared, never in the repo. Tasks
    carry a security level, so a shared token would show people tasks Jira hides from them."""
    if not (email or token or site):
        return
    os.makedirs(os.path.dirname(_PCFG), exist_ok=True)
    cur = {}
    if os.path.exists(_PCFG):
        try:
            cur = _json.load(open(_PCFG, encoding="utf-8"))
        except Exception:
            cur = {}
    if email:
        cur["jira_email"] = email.strip()
    if token:
        cur["jira_api_token"] = token.strip()
    if site:
        cur["jira_site"] = site.strip().replace("https://", "").replace("http://", "").strip("/")
    _json.dump(cur, open(_PCFG, "w", encoding="utf-8"), indent=2)


@app.post("/api/settings")
def post_settings(body: KeysReq):
    save_jira(body.jira_email or "", body.jira_api_token or "", body.jira_site or "")
    save_keys((body.elevenlabs_api_key or "").strip(), (body.heygen_api_key or "").strip(),
              (body.synclab_api_key or "").strip(), (body.gemini_api_key or "").strip(),
              (body.wavespeed_api_key or "").strip(), (body.adam_api_key or "").strip(), (body.adam_env or "").strip())
    if body.library_dir is not None and body.library_dir.strip():
        save_library_dir(body.library_dir)
    if body.finished_dir is not None:
        save_finished_dir(body.finished_dir)
    return {"saved": True,
            "scribe_key_present": bool(os.environ.get("ELEVENLABS_API_KEY")),
            "heygen_key_present": bool(os.environ.get("HEYGEN_API_KEY")),
            "synclab_key_present": bool(os.environ.get("SYNCLAB_API_KEY")),
            "gemini_key_present": bool(os.environ.get("GEMINI_API_KEY")),
            "wavespeed_key_present": bool(os.environ.get("WAVESPEED_API_KEY")),
            "adam_key_present": bool(os.environ.get("ADAM_API_KEY")), "adam_env": os.environ.get("ADAM_ENV", "prod"),
            "jira_configured": jira.configured(),
            "jira_email": jira.load_creds()[1],
            "library_dir": os.environ.get("CS_LIBRARY_DIR", ""),
            "library_exists": os.path.isdir(os.environ.get("CS_LIBRARY_DIR", ""))}


# ---------------------------------------------------------------- 🅰 ADAM · read-only (2.2.6)
# Search hooks / bodies / assets in ADAM and pull their video into the Library or the board. Only GET
# requests reach ADAM; a download is allowed only for a URL that came back in a search (by id).
_ADAM_SEEN = {}   # id → {"media", "thumb", "name", ...}


@app.get("/api/adam/status")
def adam_status():
    import requests as _rq
    from engine import adam
    if not adam.key():
        return {"ok": False, "env": adam.env(), "error": "not set"}
    try:
        return {"ok": adam.check(_rq), "env": adam.env()}
    except Exception as e:  # noqa: BLE001
        return {"ok": False, "env": adam.env(), "error": str(e)[:200]}


@app.get("/api/adam/search")
def adam_search(kind: str = "body", q: str = "", offset: int = 0, limit: int = 50):
    import requests as _rq
    from engine import adam
    try:
        items, total = adam.search(kind, q, _rq, limit=max(1, min(100, limit)), offset=max(0, offset))
    except adam.AdamError as e:
        raise HTTPException(400, str(e))
    except Exception as e:  # noqa: BLE001  (network)
        raise HTTPException(502, f"ADAM unavailable: {e}")
    for it in items:
        if it["id"]:
            _ADAM_SEEN[f"{kind}:{it['id']}"] = it
    out = [{k: v for k, v in it.items() if k not in ("media", "thumb")} | {"has_media": bool(it.get("media")), "has_thumb": bool(it.get("thumb"))}
           for it in items]
    return {"items": out, "total": total, "env": adam.env()}


@app.get("/api/adam/thumb/{kind}/{iid}")
def adam_thumb(kind: str, iid: str):
    import requests as _rq
    from engine import adam
    from fastapi.responses import Response
    it = _ADAM_SEEN.get(f"{kind}:{iid}")
    if not it or not it.get("thumb"):
        raise HTTPException(404, "no thumbnail")
    cache = os.path.join(os.path.expanduser("~"), ".assembler", "adam_thumbs")
    os.makedirs(cache, exist_ok=True)
    cp = os.path.join(cache, "".join(c for c in f"{kind}_{iid}" if c.isalnum() or c in "_-"))
    if os.path.exists(cp):
        return FileResponse(cp, media_type="image/jpeg")
    try:
        data, ct = adam.fetch_thumb(it["thumb"], _rq)
    except Exception as e:  # noqa: BLE001
        raise HTTPException(502, str(e)[:120])
    try:
        open(cp, "wb").write(data)
    except OSError:
        pass
    return Response(content=data, media_type=ct)


class AdamImportReq(BaseModel):
    kind: str                  # hook / body / creative / asset (where it was found)
    id: str
    to: str = "body"           # body / packshot → Library · hook → the board (this session)
    file_id: Optional[str] = None
    lang: Optional[str] = None
    fmt: Optional[str] = None


@app.post("/api/adam/import")
def adam_import(req: AdamImportReq):
    import requests as _rq, tempfile as _tf
    from engine import adam
    it = _ADAM_SEEN.get(f"{req.kind}:{req.id}")
    if not it or not it.get("media"):
        raise HTTPException(404, "Search again — this ADAM item has no video link (or the search is stale).")
    lang = (req.lang or it.get("lang") or "en").lower()
    fmt = req.fmt or {"9x16": "9:16", "16x9": "16:9", "1x1": "1:1", "4x5": "4:5"}.get(it.get("size") or "", "")
    if req.to in ("body", "packshot"):
        tmp = os.path.join(_tf.mkdtemp(prefix="adam_"), os.path.basename(it["name"]) or "part.mp4")
        try:
            adam.download(it["media"], tmp, _rq)
            name = f"{it.get('base') or os.path.splitext(it['name'])[0]}_{lang.upper()}"
            item = library.add_item(tmp, name, lang, fmt, kind=req.to)
        except adam.AdamError as e:
            raise HTTPException(400, str(e))
        finally:
            try:
                os.remove(tmp)
            except OSError:
                pass
        return {"to": req.to, "item": item, "items": library.list_items()}
    if req.to == "hook":
        fid = req.file_id
        if not _fid_ok(fid) or not os.path.isdir(os.path.join(WORK_ROOT, fid)):
            fid = uuid.uuid4().hex[:12]
        sdir = os.path.join(WORK_ROOT, fid)
        os.makedirs(os.path.join(sdir, "output"), exist_ok=True)
        nm = "".join(c for c in os.path.basename(it["name"]) if c.isalnum() or c in "._- ") or "hook.mp4"
        dst, k = os.path.join(sdir, nm), 2
        while os.path.exists(dst):
            dst = os.path.join(sdir, f"{os.path.splitext(nm)[0]}_{k}{os.path.splitext(nm)[1]}"); k += 1
        try:
            adam.download(it["media"], dst, _rq)
        except adam.AdamError as e:
            raise HTTPException(400, str(e))
        return {"to": "hook", "file_id": fid, "name": os.path.basename(dst), "lang": lang}
    raise HTTPException(400, "to must be body / packshot / hook")


@app.get("/api/wavespeed/status")
def wavespeed_status():
    """Key check for ⚙ Settings: the balance in USD, or why the key doesn't work."""
    import requests as _rq
    from engine import wavespeed
    if not os.environ.get("WAVESPEED_API_KEY"):
        return {"ok": False, "error": "not set"}
    try:
        return {"ok": True, "balance": wavespeed.balance(_rq)}
    except wavespeed.WaveSpeedError as e:
        return {"ok": False, "error": str(e)}
    except Exception as e:  # noqa: BLE001  (network)
        return {"ok": False, "error": f"WaveSpeed unavailable: {e}"}


_BOOT = str(int(__import__("time").time() * 1000))   # changes on every start → the page knows a restart finished


# ----- close the tab → Assembler quits (2.1.51) ------------------------------------------------
# Every open tab pings every 10 s and says «bye» (sendBeacon) when it closes. When the LAST tab is
# gone — a bye and no ping for 8 s (a reload re-pings within ~1 s), or no ping at all for 3 min
# (a sleeping laptop / a crashed browser; background tabs are throttled, so not shorter) — and no
# request is still running (a render, a localization…), the server exits, so the .app quits too.
# Opt out: CS_KEEP_RUNNING=1 (dev).
import threading as _thr2
_TABS = {}                 # tab id → last ping (monotonic)
_TAB_STATE = {"seen": False, "bye_at": None, "restarting": False}
_INFLIGHT = {"n": 0}
_TAB_LOCK = _thr2.Lock()


@app.middleware("http")
async def _count_inflight(request, call_next):
    p = request.url.path
    track = p.startswith(("/api/", "/download", "/clip/")) and p not in ("/api/ping", "/api/bye")
    if track:
        with _TAB_LOCK:
            _INFLIGHT["n"] += 1
    try:
        return await call_next(request)
    finally:
        if track:
            with _TAB_LOCK:
                _INFLIGHT["n"] -= 1


class TabReq(BaseModel):
    tab: str = ""


@app.post("/api/ping")
def tab_ping(req: TabReq):
    import time as _t
    with _TAB_LOCK:
        _TABS[req.tab or "?"] = _t.monotonic()
        _TAB_STATE["seen"] = True
        _TAB_STATE["bye_at"] = None
    return {"ok": True, "tabs": len(_TABS)}


@app.post("/api/bye")
async def tab_bye(request: Request):
    import json as _json, time as _t
    try:
        tab = (_json.loads((await request.body()) or b"{}") or {}).get("tab") or "?"
    except Exception:  # noqa: BLE001
        tab = "?"
    with _TAB_LOCK:
        _TABS.pop(tab, None)
        if not _TABS:
            _TAB_STATE["bye_at"] = _t.monotonic()
    return {"ok": True}


def _tab_watchdog():
    import time as _t
    while True:
        _t.sleep(2.0)
        if os.environ.get("CS_KEEP_RUNNING") or _TAB_STATE["restarting"]:
            continue
        now = _t.monotonic()
        with _TAB_LOCK:
            for k in [k for k, v in _TABS.items() if now - v > 180]:
                _TABS.pop(k, None)
            alive, busy, bye = bool(_TABS), _INFLIGHT["n"] > 0 or QUEUE.active() > 0, _TAB_STATE["bye_at"]   # 2.6.0: the queue finishes first
            seen = _TAB_STATE["seen"]
        if not seen or alive or busy:
            continue
        if bye is not None and now - bye < 8:
            continue
        print("[assembler] the last tab is closed — quitting", flush=True)
        try:
            from engine import library as _lib
            _lib.flush_probe_cache()
        except Exception:  # noqa: BLE001
            pass
        _swap_update()
        os._exit(0)


# ---------- ⬆ 2.30.0 · updates from Google Drive (engine/selfupdate.py) ----------
_UPD = {"at": 0.0, "info": None, "error": ""}


def _update_look():
    import time as _t
    try:
        _UPD["info"] = selfupdate.look()
    except Exception as e:  # noqa: BLE001  (Drive not ready, a half-synced file…)
        _UPD["info"] = {"state": "bad", "current": app_version(), "version": app_version(), "notes": "", "ready": False,
                        "can": False, "error": f"{type(e).__name__}: {e}"}
    _UPD["at"] = _t.time()
    return _UPD["info"]


def _update_loop():
    """A minute after the start, then every 30 min: is there a newer version? It is made ready quietly and goes in at quit / start."""
    import time as _t
    _t.sleep(20)
    while True:
        if _update_look().get("state") == "new" and _UPD["info"].get("can"):
            try:
                _UPD["info"]["ready"] = bool(selfupdate.stage())
                _UPD["error"] = ""
            except Exception as e:  # noqa: BLE001
                _UPD["error"] = str(e)
        _t.sleep(1800)


def _swap_update():
    try:
        ok = selfupdate.swap_ready()
        if ok:
            os.chdir(selfupdate.CODE_HOME)   # we stood in the old folder, it is code.prev now: a restart must begin in the new one
        return ok
    except Exception as e:  # noqa: BLE001
        print(f"[update] not swapped ({type(e).__name__}: {e})", flush=True)
        return False


@app.get("/api/update")
def update_info(check: int = 0):
    if check:   # «Check for updates»
        _update_look()
    if not _UPD["info"]:   # the first look is still to come (it reads Google Drive, so never at the start itself)
        return {"state": "wait", "current": app_version()}
    return dict(_UPD["info"], stage_error=_UPD["error"])


@app.post("/api/update")
def update_now():
    """The Update button: take the newest version now and restart with it."""
    if not selfupdate.can_update():
        raise HTTPException(400, "This copy runs from the repository: it is updated with git")
    try:
        if not selfupdate.stage():
            raise HTTPException(409, "You already have the latest version")
    except (OSError, ValueError, SyntaxError) as e:
        raise HTTPException(409, f"Not updated: {e}. Your version is untouched, try again in a minute")
    if not _swap_update():
        raise HTTPException(409, "Not updated. Your version is untouched")
    return restart()


@app.post("/api/restart")
def restart():
    """↻ Restart in place (⋯ More): the same command starts again, so the .app picks up the
    update from main on its way up and a repo run reloads the code from disk. No new browser tab."""
    import threading
    import sys as _sys

    _TAB_STATE["restarting"] = True     # the tab reloads; the watchdog must not quit meanwhile
    QUEUE.cancel()                      # no ffmpeg left running without its app

    def _again():
        _swap_update()
        os.environ["CS_NO_BROWSER"] = "1"
        args = list(getattr(_sys, "orig_argv", None) or ([_sys.executable] + _sys.argv))
        try:
            os.execv(_sys.executable, args)
        except Exception:
            os._exit(3)
    threading.Timer(0.5, _again).start()
    return {"ok": True, "boot": _BOOT}


@app.post("/api/shutdown")
def shutdown():
    """Cleanly stop the local server (the Quit button) instead of force-killing the terminal."""
    import threading
    QUEUE.cancel()                      # no ffmpeg left running without its app
    _swap_update()                      # ⬆ an update that is ready goes in now, the next start is the new version
    threading.Timer(0.4, lambda: os._exit(0)).start()
    return {"ok": True}


def _official_names():
    d = st.OFFICIAL_STYLES_DIR
    if not d or not os.path.isdir(d):
        return []
    return sorted(f[:-5] for f in os.listdir(d) if f.endswith(".json"))


# ☆ 2.18 · title templates: a title saved in Edit, to put on any clip / creative later. On this Mac, in every project
# (~/.assembler/title_templates.json); not in the shared styles folder, so nothing reaches the team by itself.
_TPL_FILE = os.path.join(_ASSEMBLER_HOME, "title_templates.json")


def _tpl_read():
    try:
        with open(_TPL_FILE, encoding="utf-8") as f:
            d = _json.load(f)
        return d if isinstance(d, list) else []
    except Exception:  # noqa: BLE001  (no file yet / broken)
        return []


class TplReq(BaseModel):
    list: List[dict]


@app.get("/api/title_templates")
def get_title_templates():
    return {"list": _tpl_read()}


@app.post("/api/title_templates")
def post_title_templates(req: TplReq):
    if len(req.list) > 200:
        raise HTTPException(400, "Too many templates (200 at most).")
    os.makedirs(_ASSEMBLER_HOME, exist_ok=True)
    tmp = _TPL_FILE + ".part"
    with open(tmp, "w", encoding="utf-8") as f:
        _json.dump(req.list, f, ensure_ascii=False)
    os.replace(tmp, _TPL_FILE)
    return {"list": req.list}


@app.get("/api/styles")
def get_styles():
    # `official` = the shipped defaults (repo styles/); the UI shows these WITHOUT a ★.
    return {"styles": st.list_styles(), "official": _official_names(), "shadowed": st.shadowed_names()}


@app.get("/api/styles/{name}")
def get_style(name: str):
    try:
        return st.load_style(name)
    except FileNotFoundError:
        raise HTTPException(404, "Style not found")


class SaveStyle(BaseModel):
    name: str
    style: dict


@app.post("/api/styles")
def post_style(body: SaveStyle):
    path = st.save_style(body.name, body.style)
    # Durability: always keep a local mirror (~/.assembler/styles) so a wiped shared Drive
    # folder can't lose the team's presets — they re-seed from here on the next launch.
    try:
        mirror = os.path.join(_ASSEMBLER_HOME, "styles")
        if os.path.abspath(mirror) != os.path.abspath(st.STYLES_DIR):
            os.makedirs(mirror, exist_ok=True)
            shutil.copy2(path, os.path.join(mirror, os.path.basename(path)))
    except Exception:
        pass
    return {"saved": os.path.basename(path), "styles": st.list_styles()}


@app.delete("/api/styles/{name}")
def delete_style(name: str):
    st.delete_style(name)
    st.delete_style(name, styles_dir=os.path.join(_ASSEMBLER_HOME, "styles"))  # also drop the local mirror so it doesn't re-seed
    return {"deleted": name, "styles": st.list_styles()}


@app.delete("/api/styles/official/{name}")
def delete_official_style(name: str):
    """Remove a SHIPPED default (repo styles/) — only in the maintainer's git clone (the .app has no
    repo to commit to). The maintainer then Commits + Pushes the removal."""
    if not os.path.isdir(os.path.join(ROOT, ".git")):
        raise HTTPException(403, "Standard presets can only be deleted in the repository (run.command)")
    d = st.OFFICIAL_STYLES_DIR
    ok = bool(d) and st.delete_style(name, styles_dir=d)
    return {"deleted": name if ok else None, "official": _official_names(), "styles": st.list_styles()}


def _trash_custom_style(fname: str) -> int:
    """Move custom copies of a preset (shared folder + local mirror) to ~/.assembler/styles_trash. Nothing is erased."""
    import time as _t
    bin_, n = os.path.join(_ASSEMBLER_HOME, "styles_trash"), 0
    for src in dict.fromkeys(os.path.abspath(x) for x in (st.STYLES_DIR, os.path.join(_ASSEMBLER_HOME, "styles"))):
        p = os.path.join(src, fname)
        if src == os.path.abspath(st.OFFICIAL_STYLES_DIR) or not os.path.exists(p):
            continue
        os.makedirs(bin_, exist_ok=True)
        shutil.move(p, os.path.join(bin_, "%s %d-%d.json" % (fname[:-5], int(_t.time()), n)))
        n += 1
    return n


@app.post("/api/styles/official")
def post_official_style(body: SaveStyle):
    """Save a style into the SHIPPED defaults (repo styles/) so it becomes a permanent base
    preset — it travels with every code update and gets bundled into every repackaged .app.
    Writes into the code's styles/ folder; the maintainer then Commits + Pushes it on GitHub.
    2.26.0: a custom preset with the same name would hide the new standard one → it goes to ~/.assembler/styles_trash."""
    if not os.path.isdir(os.path.join(ROOT, ".git")):
        raise HTTPException(403, "Standard presets can only be changed in the repository (run.command)")
    d = st.OFFICIAL_STYLES_DIR
    os.makedirs(d, exist_ok=True)
    path = st.save_style(body.name, body.style, styles_dir=d)
    moved = _trash_custom_style(os.path.basename(path))
    return {"saved": os.path.basename(path), "dir": d, "moved": moved,
            "official": _official_names(), "styles": st.list_styles()}


class DetectCutsReq(BaseModel):
    file_id: str
    clip: str = "source.mp4"
    threshold: float = 0.3   # lower = more sensitive (catches cuts between similar shots)
    soft: bool = True        # 2.1.46: also dissolves / fades / slide transitions (ffmpeg_utils.detect_transitions)


@app.post("/api/detect_cuts")
def api_detect_cuts(req: DetectCutsReq):
    """Scene-cut timestamps for a session clip, so captions can be clipped at cuts."""
    sdir = _session_dir(req.file_id)
    src = os.path.join(sdir, os.path.basename(req.clip))
    if not os.path.exists(src):
        raise HTTPException(404, f"Clip '{os.path.basename(req.clip)}' not found in session")
    try:
        cuts = ffmpeg_utils.detect_scene_cuts(src, threshold=req.threshold)
        soft = ffmpeg_utils.detect_transitions(src, threshold=req.threshold) if req.soft else []
    except Exception as e:
        raise HTTPException(500, f"Cut detection failed: {e}")
    added = [t for t in soft if all(abs(t - c) > 0.6 for c in cuts)]   # a transition next to a hard cut is the same cut
    merged, collapsed = ffmpeg_utils.collapse_bursts(cuts + added)       # a whip pan = one cut, not ten
    return {"cuts": merged, "soft": [t for t in added if t in merged], "collapsed": collapsed}


class DetectBodyReq(BaseModel):
    file_id: str
    clips: List[str] = []


@app.post("/api/detect_body")
def api_detect_body(req: DetectBodyReq):
    """Hook | Body boundary for every clip of the pack — found by comparing the clips' tails."""
    import time as _t
    sdir = _session_dir(req.file_id)
    clips = []
    for c in req.clips:
        p = os.path.join(sdir, os.path.basename(c))
        if os.path.exists(p):
            clips.append({"id": os.path.basename(c), "path": p})
    if len(clips) < 2:
        return {"items": {}, "note": "comparison needs at least 2 clips"}
    t0 = _t.time()
    res = bodydetect.detect(clips)
    _log_timing("detect_body", _t.time() - t0, f"{len(clips)} clips")
    return {"items": res, "seconds": round(_t.time() - t0, 1)}


# ---------- Jira → session: paste task keys / links / asset names, get the videos ----------


class JiraReq(BaseModel):
    text: str
    file_id: str = ""
    localized: bool = False   # also pull every language version of each task (read-only, from ADAM storage)


@app.get("/api/jira/status")
def api_jira_status(check: bool = False):
    """check=1 → really ask Jira who the token belongs to (the import window shows the answer)."""
    site, email, token = jira.load_creds()
    out = {"configured": jira.configured(), "site": site, "email": email}
    if check and out["configured"]:
        import requests as _rq
        try:
            api, me = jira.connect(site, email, token, _rq)
            out.update(ok=True, name=me.get("displayName") or me.get("emailAddress") or email,
                       gateway=api.startswith("api.atlassian.com"))
        except jira.JiraError as e:
            out.update(ok=False, error=str(e))
        except Exception as e:
            out.update(ok=False, error=f"Jira unavailable: {type(e).__name__}")
    return out


@app.post("/api/jira/import")
def api_jira_import(req: JiraReq):
    """Resolve the pasted tasks and pull each clean master straight into the session.

    The server downloads directly from ADAM into the session folder — the browser never
    carries the file, so 5 x 200 MB arrive in the time of the slowest one, not their sum.
    Each item comes back in the SAME shape an uploaded clip has, so everything downstream
    (transcribe, captions, titles, the board) treats it exactly like a dropped file.
    """
    try:
        res = jira.resolve(req.text)
    except jira.JiraError as e:
        raise HTTPException(400, str(e))
    fid = req.file_id if (_fid_ok(req.file_id) and os.path.isdir(os.path.join(WORK_ROOT, req.file_id))) \
        else uuid.uuid4().hex[:12]
    sdir = os.path.join(WORK_ROOT, fid)
    os.makedirs(os.path.join(sdir, "output"), exist_ok=True)

    from concurrent.futures import ThreadPoolExecutor
    todo = [r for r in res["items"] if r.get("video") and not r.get("candidates")]
    # a pasted localized name / ADAM link: the file is checked in ADAM first (clean _nSub before final)
    picks = [r for r in res["items"] if r.get("candidates")]
    if picks:
        with ThreadPoolExecutor(max_workers=6) as ex:
            got = list(ex.map(jira.pick_localized, picks))
        for c, g in zip(picks, got):
            if g:
                todo.append(g)
            else:
                res["errors"].append({"input": c["asset"], "error": "ADAM has neither _nSub nor a final with this name"})
    for r in res["items"]:
        if not r.get("video") and not r.get("candidates"):
            res["errors"].append({"input": r["key"], "error": r["warn"] or "no video"})
    if req.localized:
        # localized versions: built from the naming rule, CHECKED on ADAM before downloading
        have = {r.get("asset") for r in todo}
        cands = [c for r in todo if not r.get("loc_of") and r.get("key") and r.get("link") for c in jira.localized(r)
                 if c["asset"] not in have]
        with ThreadPoolExecutor(max_workers=6) as ex:
            found = list(ex.map(jira.pick_localized, cands))
        for c, f in zip(cands, found):
            if f:
                todo.append(f)
            else:
                res["errors"].append({"input": f"{c['loc_of']} · {c['lang'].upper()}",
                                      "error": f"ADAM has no {c['asset']}(_nSub).mp4"})

    def pull(rec):
        try:
            rec["clip"] = jira.download(rec["video"], sdir)
            rec["url"] = f"/clip/{fid}/{rec['clip']}"
            return rec, None
        except Exception as e:
            return rec, str(e)

    import time as _t
    t0 = _t.time()
    done = []
    with ThreadPoolExecutor(max_workers=3) as ex:     # 3 at a time: fast, and kind to ADAM
        for rec, err in ex.map(pull, todo):
            if err:
                res["errors"].append({"input": rec["key"], "error": err})
            else:
                done.append(rec)
    _log_timing("jira_import", _t.time() - t0, f"{len(done)} clips")
    return {"file_id": fid, "items": done, "errors": res["errors"],
            "unrecognized": res["unrecognized"]}


# ---------- 🎙 re-voice: a changed word/phrase back into the clip's AUDIO, same voice ----------


class RevoiceReq(BaseModel):
    file_id: str
    clip: str
    spans: List[dict] = []   # [{a, b, lo, hi, text, say, prev_text, next_text}] in clip seconds


@app.post("/api/revoice")
def api_revoice(req: RevoiceReq):
    """Re-voice the changed spans of ONE clip with ONE temporary voice clone (deleted after).

    Writes a NEW file next to the original ("<name>_rvN") and leaves the original untouched,
    so the UI can swap the clip in place and still offer ↩. The length never changes.
    """
    import re as _re, time as _t
    sdir = _session_dir(req.file_id)
    name = os.path.basename(req.clip)
    src = os.path.join(sdir, name)
    if not os.path.exists(src):
        raise HTTPException(404, f"Clip «{name}» not found in session")
    if not os.environ.get("ELEVENLABS_API_KEY"):
        raise HTTPException(400, "No ElevenLabs key — add it in ⚙ Settings.")
    if not req.spans:
        raise HTTPException(400, "Nothing to re-voice")
    stem, ext = os.path.splitext(name)
    stem = _re.sub(r"_rv\d+$", "", stem)            # x_rv1 → x_rv2, never x_rv1_rv1
    k = 1
    while os.path.exists(os.path.join(sdir, f"{stem}_rv{k}{ext}")):
        k += 1
    out_name = f"{stem}_rv{k}{ext}"
    t0 = _t.time()
    try:
        res = revoice.revoice(src, req.spans, os.path.join(sdir, out_name),
                              diarize_cache=os.path.join(sdir, f"_diar_{os.path.splitext(name)[0]}.json"))
    except revoice.RevoiceError as e:
        raise HTTPException(400, str(e))
    secs = _t.time() - t0
    _log_timing("revoice", secs, f"{len(req.spans)} span(s)")
    return {"clip": out_name, "url": f"/clip/{req.file_id}/{out_name}", "spans": res["spans"],
            "voice_deleted": res["voice_deleted"], "voice_id": res.get("voice_id"),
            "note": res.get("note", ""), "seconds": round(secs, 1)}


# ---------- ✂ cut a segment out of the MIDDLE of a clip (video + audio together) ----------


class CutReq(BaseModel):
    file_id: str
    clip: str
    spans: List[List[float]] = []     # [[a, b], ...] clip seconds to REMOVE
    words: List[dict] = []            # current caption words — re-timed for the shorter clip
    orig_words: List[dict] = []       # what the audio said — re-timed the same way
    speech: bool = False              # True = cutting SPEECH (a sentence): land in the pauses


def _cut_edges(src, a, b, words, speech, dur):
    """Where the cut really goes. Speech cuts land in the middle of the pauses around the
    removed words, so the join keeps a natural gap instead of two pauses back to back. A
    timeline cut stays frame-exact — unless an edge falls INSIDE a spoken word, then it moves
    to the silence beside that word: half a word on the seam is never what anyone wants."""
    ws = sorted([w for w in (words or []) if "start" in w and "end" in w], key=lambda w: float(w["start"]))
    inside = lambda t: next((w for w in ws if float(w["start"]) < t < float(w["end"])), None)
    before = [float(w["end"]) for w in ws if float(w["end"]) <= a + 1e-3]
    after = [float(w["start"]) for w in ws if float(w["start"]) >= b - 1e-3]
    prev_end = max(before) if before else None
    next_start = min(after) if after else None
    if speech:
        s = revoice.snap_to_audio(src, {"a": a, "b": b, "lo": prev_end if prev_end is not None else max(0.0, a - 0.4),
                                        "hi": next_start if next_start is not None else min(dur, b + 0.4)}, dur)
        na, nb = float(s["a"]), float(s["b"])
        if prev_end is not None and prev_end < na:
            na = (prev_end + na) / 2.0
        if next_start is not None and next_start > nb:
            nb = (nb + next_start) / 2.0
        return max(0.0, na), min(dur, nb)
    w = inside(a)
    if w:
        a = float(revoice.snap_to_audio(src, {"a": float(w["start"]), "b": float(w["end"]),
                                              "lo": max(0.0, float(w["start"]) - 0.4), "hi": float(w["end"])}, dur)["a"])
    w = inside(b)
    if w:
        b = float(revoice.snap_to_audio(src, {"a": float(w["start"]), "b": float(w["end"]),
                                              "lo": float(w["start"]), "hi": min(dur, float(w["end"]) + 0.4)}, dur)["b"])
    return max(0.0, a), min(dur, b)


@app.post("/api/cut")
def api_cut(req: CutReq):
    """Remove segment(s) from the middle of ONE clip → a NEW file "<name>_cutN" (the original
    stays for ↩). Words are re-timed here with the same frame grid the cut used."""
    import re as _re, time as _t
    sdir = _session_dir(req.file_id)
    name = os.path.basename(req.clip)
    src = os.path.join(sdir, name)
    if not os.path.exists(src):
        raise HTTPException(404, f"Clip «{name}» not found in the session")
    dur = revoice.duration(src)
    spans = []
    for sp in req.spans or []:
        if len(sp) != 2:
            continue
        a, b = sorted((float(sp[0]), float(sp[1])))
        a, b = _cut_edges(src, max(0.0, a), min(dur, b), req.words, req.speech, dur)
        if b - a >= 0.02:
            spans.append([a, b])
    if not spans:
        raise HTTPException(400, "Nothing to cut: the segment is empty.")
    kept = dur - sum(b - a for a, b in compose._merge_spans(spans))
    if kept < 0.3:
        raise HTTPException(400, "This cuts almost the whole clip — use trim for that.")
    p = compose._stream_params(src) or (None,) * 8
    fps = float(p[2] or 30.0)
    stem, ext = os.path.splitext(name)
    stem = _re.sub(r"_cut\d+$", "", stem)
    k = 1
    while os.path.exists(os.path.join(sdir, f"{stem}_cut{k}{ext}")):
        k += 1
    out_name = f"{stem}_cut{k}{ext}"
    t0 = _t.time()
    try:
        _, removed = compose.cut_spans(src, spans, os.path.join(sdir, out_name), fps=fps)
    except Exception as e:
        raise HTTPException(500, f"Cut failed: {e}")
    secs = _t.time() - t0
    _log_timing("cut", secs, f"{len(spans)} span(s), {removed:.2f}s removed")
    r = lambda t: round(round(t * fps) / fps, 4)
    snapped = [[r(a), r(b)] for a, b in compose._merge_spans(spans)]
    return {"clip": out_name, "url": f"/clip/{req.file_id}/{out_name}", "spans": snapped, "dur_before": round(dur, 3),
            "removed": removed, "fps": fps, "seconds": round(secs, 1),
            "words": compose.shift_words_cut(req.words, spans, fps=fps),
            "orig_words": compose.shift_words_cut(req.orig_words, spans, fps=fps)}


# ---------- ⟳ Repeat ×N: a loop played N times (an 8-s animation → 32 s) ----------
class RepeatReq(BaseModel):
    file_id: str
    clip: str
    n: int = 2
    words: List[dict] = []
    orig_words: List[dict] = []


@app.post("/api/repeat")
def api_repeat(req: RepeatReq):
    """The clip N times in a row → a NEW file "<name>_xN" (frame-exact, one encode); words are
    repeated on every loop. The original stays for ↩."""
    import re as _re, time as _t
    sdir = _session_dir(req.file_id)
    name = os.path.basename(req.clip)
    src = os.path.join(sdir, name)
    if not os.path.exists(src):
        raise HTTPException(404, f"Clip «{name}» not found in the session")
    n = max(2, min(20, int(req.n)))
    vdur = ffmpeg_utils.video_stream_duration(src)
    N = ffmpeg_utils.frames_out(vdur)
    T = N / ffmpeg_utils.FPS_OUT
    if T * n > 600:
        raise HTTPException(400, "Too long: over 10 min after retry.")
    stem, ext = os.path.splitext(name)
    stem = _re.sub(r"(_mix_[0-9a-f]{10})+$", "", stem)
    out = f"{stem}_x{n}{ext}"
    k = 1
    while os.path.exists(os.path.join(sdir, out)):
        k += 1
        out = f"{stem}_x{n}_{k}{ext}"
    has_a = music11.has_audio(src)
    fc = (f"[0:v]fps={ffmpeg_utils.FPS_OUT},tpad=stop_mode=clone:stop_duration=0.2,trim=end_frame={N},setpts=PTS-STARTPTS,"
          f"split={n}" + "".join(f"[v{i}]" for i in range(n)) + "; ")
    if has_a:
        fc += (f"[0:a]aformat=sample_rates=44100:channel_layouts=stereo,apad,atrim=0:{T:.6f},asetpts=PTS-STARTPTS,"
               f"asplit={n}" + "".join(f"[a{i}]" for i in range(n)) + "; ")
        fc += "".join(f"[v{i}][a{i}]" for i in range(n)) + f"concat=n={n}:v=1:a=1[ov][oa]"
        maps = ["-map", "[ov]", "-map", "[oa]", "-c:a", "aac", "-b:a", "192k"]
    else:
        fc += "".join(f"[v{i}]" for i in range(n)) + f"concat=n={n}:v=1:a=0[ov]"
        maps = ["-map", "[ov]"]
    t0 = _t.time()
    try:
        ffmpeg_utils.run(["ffmpeg", "-y", "-i", src, "-filter_complex", fc] + maps
                         + ffmpeg_utils.encoder_quality_args("12M") + ["-pix_fmt", "yuv420p", os.path.join(sdir, out)])
    except Exception as e:
        raise HTTPException(500, f"Repeat failed: {e}")
    _log_timing("repeat", _t.time() - t0, f"x{n}")
    rep_w = lambda ws: [dict(w, start=round(float(w["start"]) + i * T, 4), end=round(float(w["end"]) + i * T, 4))
                        for i in range(n) for w in (ws or []) if "start" in w and "end" in w and float(w["start"]) < T]
    return {"clip": out, "url": f"/clip/{req.file_id}/{out}", "n": n, "loop": round(T, 4), "dur_before": round(vdur, 4),
            "words": rep_w(req.words), "orig_words": rep_w(req.orig_words)}


# ---------- ⧉ parts: a zone of a clip becomes its own (sub-)project ----------
class PartReq(BaseModel):
    file_id: str
    clip: str
    a: float
    b: float
    words: List[dict] = []
    orig_words: List[dict] = []


def _words_in(words, a, b):
    out = []
    for w in words or []:
        try:
            s, e = float(w["start"]), float(w["end"])
        except (KeyError, TypeError, ValueError):
            continue
        if e <= a + 1e-3 or s >= b - 1e-3:
            continue
        nw = dict(w)
        nw["start"], nw["end"] = round(max(0.0, s - a), 4), round(min(b, e) - a, 4)
        out.append(nw)
    return out


@app.post("/api/part")
def api_part(req: PartReq):
    """[a, b] of a clip → a NEW clip "<name>_partN" (frame-exact), with its words re-timed."""
    import re as _re, time as _t
    sdir = _session_dir(req.file_id)
    name = os.path.basename(req.clip)
    src = os.path.join(sdir, name)
    if not os.path.exists(src):
        raise HTTPException(404, f"Clip «{name}» not found in the session")
    dur = revoice.duration(src)
    p = compose._stream_params(src) or (None,) * 8
    fps = float(p[2] or 30.0)
    a = round(max(0.0, min(float(req.a), float(req.b))) * fps) / fps
    b = round(min(dur, max(float(req.a), float(req.b))) * fps) / fps
    if b - a < 0.3:
        raise HTTPException(400, "Part is too short: set In and Out further apart.")
    stem, ext = os.path.splitext(name)
    stem = _re.sub(r"(_mix_[0-9a-f]{10}|_part\d+)+$", "", stem)
    k = 1
    while os.path.exists(os.path.join(sdir, f"{stem}_part{k}{ext}")):
        k += 1
    out_name = f"{stem}_part{k}{ext}"
    t0 = _t.time()
    try:
        compose.trim_clip(src, a, b, os.path.join(sdir, out_name))
    except Exception as e:
        raise HTTPException(500, f"Part failed: {e}")
    _log_timing("part", _t.time() - t0, f"{b - a:.2f}s")
    return {"clip": out_name, "url": f"/clip/{req.file_id}/{out_name}", "a": round(a, 4), "b": round(b, 4),
            "n": k, "words": _words_in(req.words, a, b), "orig_words": _words_in(req.orig_words, a, b)}


# ---------- ✨ Seedance 2.5 (WaveSpeed): regenerate a clip / part from a prompt ----------
# Runs in a background thread (a job takes minutes); the UI polls /api/regen/{job}. The result
# is conformed to the source — same size, fps and length — and by default keeps the source audio
# track exactly (voice, timings and captions stay valid).
_REGEN = {}


class RegenReq(BaseModel):
    file_id: str
    clip: str
    prompt: str
    resolution: str = "720p"
    keep_audio: bool = True
    refs: List[str] = []          # reference images already in the session (@Image 1, 2…)


def _conform(gen, src, out, keep_audio):
    p = compose._stream_params(src) or (None,) * 8
    w, h, fps = int(p[0] or 1080), int(p[1] or 1920), float(p[2] or 30.0)
    dur = revoice.duration(src)
    vf = f"scale={w}:{h}:force_original_aspect_ratio=increase,crop={w}:{h},fps={fps:g},setsar=1"
    cmd = ["ffmpeg", "-y", "-i", gen, "-i", src, "-map", "0:v:0"]
    cmd += (["-map", "1:a:0?"] if keep_audio else ["-map", "0:a:0?"])
    cmd += ["-vf", vf, "-t", f"{dur:.3f}"] + ffmpeg_utils.encoder_quality_args("12M")
    cmd += ["-c:a", "aac", "-b:a", "192k", "-ar", "44100", out]
    ffmpeg_utils.run(cmd)
    return out


def _regen_run(job, sdir, src, req):
    import re as _re, requests as _rq, time as _t
    from engine import wavespeed as ws
    J = _REGEN[job]
    try:
        J["state"] = "uploading"
        url = ws.upload(src, _rq)
        refs = []
        for r_ in (req.refs or [])[:30]:
            rp = os.path.join(sdir, os.path.basename(r_))
            if os.path.exists(rp):
                refs.append(ws.upload(rp, _rq))
        J["state"] = "queued"
        pid = ws.submit_edit(url, req.prompt, _rq, resolution=req.resolution, keep_audio=req.keep_audio, refs=refs)
        J["prediction"] = pid
        t0 = _t.time()
        while True:
            _t.sleep(5)
            r = ws.result(pid, _rq)
            J["state"] = r["status"] or "processing"
            if r["status"] == "completed":
                if not r["outputs"]:
                    raise ws.WaveSpeedError("Seedance finished, but returned no video.")
                break
            if r["status"] in ("failed", "cancelled", "timeout", "deleted"):
                raise ws.WaveSpeedError("Seedance: " + (r["error"] or r["status"]))
            if _t.time() - t0 > 40 * 60:
                raise ws.WaveSpeedError("Seedance didn’t finish within 40 min — the result will appear in WaveSpeed history (id " + pid + ").")
        J["state"] = "downloading"
        stem, ext = os.path.splitext(os.path.basename(src))
        stem = _re.sub(r"(_mix_[0-9a-f]{10}|_sd\d+)+$", "", stem)
        raw = os.path.join(sdir, f"_seedance_{pid}.mp4")
        g = _rq.get(r["outputs"][0], timeout=600)
        if g.status_code != 200 or len(g.content) < 1000:
            raise ws.WaveSpeedError(f"Couldn’t download the result (HTTP {g.status_code}).")
        with open(raw, "wb") as f:
            f.write(g.content)
        k = 1
        while os.path.exists(os.path.join(sdir, f"{stem}_sd{k}{ext}")):
            k += 1
        out = f"{stem}_sd{k}{ext}"
        J["state"] = "conforming"
        _conform(raw, src, os.path.join(sdir, out), req.keep_audio)
        J.update(state="done", clip=out, url=f"/clip/{req.file_id}/{out}", seconds=round(_t.time() - J["started"]))
        _log_timing("seedance", _t.time() - J["started"], req.resolution)
    except Exception as e:  # noqa: BLE001
        J.update(state="error", error=str(e))


# ---------- ✨ Seedance on a PIECE of a long clip (dates, a word on the lips) ----------
# The piece [a, b] goes up alone (Turbo: 2–15 s), comes back conformed to the clip's size / fps
# and exact length, and waits; /api/regen/splice then puts every finished piece back into the
# clip in ONE pass (one new file, one ↩ step). The clip's own audio stays — re-voice it first.
class RegenPieceReq(BaseModel):
    file_id: str
    clip: str
    a: float
    b: float
    prompt: str
    model: str = "turbo25"          # turbo25 (Seedance 2.5 Turbo) · flash25 · 2.5 · turbo (2.0 Fast) · magi2 (MAGI-2 ref-to-video) · lipsync
    resolution: str = "1080p"
    refs: List[str] = []
    keep_audio: bool = True         # Seedance: True = the clip's audio stays (lips only) · False = Seedance writes the sound too


def _snap(t, fps):
    return round(float(t) * fps) / fps


def _regen_piece_run(job, sdir, src, req):
    import requests as _rq, time as _t
    from engine import wavespeed as ws
    J = _REGEN[job]
    p = compose._stream_params(src) or (None,) * 8
    w, h, fps = int(p[0] or 1080), int(p[1] or 1920), float(p[2] or 30.0)
    a, b = J["a"], J["b"]
    seg = os.path.join(sdir, f"_piece_{job}.mp4")
    try:
        J["state"] = "uploading"
        ffmpeg_utils.run(["ffmpeg", "-y", "-ss", f"{a:.4f}", "-i", src, "-t", f"{b - a:.4f}",
                          "-c:v", "libx264", "-preset", "veryfast", "-crf", "14", "-pix_fmt", "yuv420p",
                          "-c:a", "aac", "-b:a", "192k", seg])
        url = ws.upload(seg, _rq)
        if req.model == "magi2":       # MAGI-2: a NEW take guided by the piece (no edit endpoint)
            aurl = None
            if req.keep_audio and ffmpeg_utils.has_audio_stream(seg):   # lips / timing should follow OUR audio
                wav = os.path.join(sdir, f"_piece_{job}.wav")
                ffmpeg_utils.run(["ffmpeg", "-y", "-i", seg, "-vn", "-ac", "1", "-ar", "44100", wav])
                aurl = ws.upload(wav, _rq)
            refs = [ws.upload(os.path.join(sdir, os.path.basename(r_)), _rq) for r_ in (req.refs or [])[:10]
                    if os.path.exists(os.path.join(sdir, os.path.basename(r_)))]
            J["state"] = "queued"
            ar = "9:16" if h > w * 1.1 else ("16:9" if w > h * 1.1 else "1:1")
            pid = ws.submit_magi2(url, req.prompt, _rq, b - a, aspect_ratio=ar, audio_url=aurl,
                                  generate_audio=not req.keep_audio, refs=refs)
        elif req.model == "lipsync":     # 👄 the piece + its (re-voiced) audio → lips only
            wav = os.path.join(sdir, f"_piece_{job}.wav")
            ffmpeg_utils.run(["ffmpeg", "-y", "-i", seg, "-vn", "-ac", "1", "-ar", "44100", wav])
            aurl = ws.upload(wav, _rq)
            J["state"] = "queued"
            pid = ws.submit_lipsync(url, aurl, _rq)
        else:
            refs = [ws.upload(os.path.join(sdir, os.path.basename(r_)), _rq) for r_ in (req.refs or [])[:9]
                    if os.path.exists(os.path.join(sdir, os.path.basename(r_)))]
            J["state"] = "queued"
            model = ws.MODELS.get(req.model, ws.MODELS["turbo25"])
            pid = ws.submit_edit(url, req.prompt, _rq, resolution=req.resolution, keep_audio=req.keep_audio, refs=refs, model=model)
        J["prediction"] = pid
        t0 = _t.time()
        while True:
            _t.sleep(4)
            r = ws.result(pid, _rq)
            J["state"] = r["status"] or "processing"
            if r["status"] == "completed":
                if not r["outputs"]:
                    raise ws.WaveSpeedError("Seedance finished, but returned no video.")
                break
            if r["status"] in ("failed", "cancelled", "timeout", "deleted"):
                raise ws.WaveSpeedError("Seedance: " + (r["error"] or r["status"]))
            if _t.time() - t0 > 30 * 60:
                raise ws.WaveSpeedError("Seedance didn’t finish within 30 min (id " + pid + ").")
        J["state"] = "downloading"
        out0 = r["outputs"][0]
        g = _rq.get(out0 if isinstance(out0, str) else out0.get("url", ""), timeout=600)
        if g.status_code != 200 or len(g.content) < 1000:
            raise ws.WaveSpeedError(f"Couldn’t download the result (HTTP {g.status_code}).")
        raw = os.path.join(sdir, f"_piece_{job}_raw.mp4")
        with open(raw, "wb") as f:
            f.write(g.content)
        J["state"] = "conforming"
        name = f"_piece_{job}_ok.mp4"   # picture only, exactly b - a long, the clip's size and fps
        vf = f"scale={w}:{h}:force_original_aspect_ratio=increase,crop={w}:{h},fps={fps:g},setsar=1"
        ffmpeg_utils.run(["ffmpeg", "-y", "-i", raw, "-an", "-vf", vf, "-frames:v", str(max(1, round((b - a) * fps))),
                          "-c:v", "libx264", "-preset", "veryfast", "-crf", "14", "-pix_fmt", "yuv420p",
                          os.path.join(sdir, name)])
        if not req.keep_audio and req.model != "lipsync":   # Seedance wrote the SOUND too → keep it with the piece
            aname = f"_piece_{job}_ok.wav"
            ffmpeg_utils.run(["ffmpeg", "-y", "-i", raw, "-vn", "-ac", "2", "-ar", "44100", "-t", f"{b - a:.4f}",
                              "-af", f"apad=whole_dur={b - a:.4f}", os.path.join(sdir, aname)])
            J["audio"] = aname
        J.update(state="done", piece=name, piece_url=f"/clip/{req.file_id}/{name}",
                 seconds=round(_t.time() - J["started"]))
        _log_timing("seedance-piece", _t.time() - J["started"], req.model + " " + req.resolution)
    except Exception as e:  # noqa: BLE001
        J.update(state="error", error=str(e))


@app.post("/api/regen/piece/start")
def regen_piece_start(req: RegenPieceReq):
    import threading, time as _t, uuid
    from engine import wavespeed as ws
    sdir = _session_dir(req.file_id)
    src = os.path.join(sdir, os.path.basename(req.clip))
    if not os.path.exists(src):
        raise HTTPException(404, "Clip not found in the session")
    if not os.environ.get("WAVESPEED_API_KEY"):
        raise HTTPException(400, "No WaveSpeed key — add it in ⚙ Settings.")
    if not (req.prompt or "").strip() and req.model != "lipsync":
        raise HTTPException(400, "Describe what to change in the frame.")
    fps = float((compose._stream_params(src) or (None, None, 30.0))[2] or 30.0)
    dur = revoice.duration(src)
    a, b = _snap(max(0.0, req.a), fps), _snap(min(dur, req.b), fps)
    if req.model not in ws.MODELS and req.model not in ("lipsync", "magi2"):
        req.model = "turbo25"
    if req.model == "lipsync":
        req.keep_audio = True
    lim = ws.PIECE_MAX.get(req.model, 30.0)
    if b - a < (0.5 if req.model == "lipsync" else 1.0) or b - a > lim + 0.01:
        raise HTTPException(400, f"Piece must be 1–{lim:.0f} s (currently {b - a:.1f} s).")
    if req.model == "2.5":
        res = req.resolution if req.resolution in ws.RATES else "720p"
    else:
        res = req.resolution if req.resolution in ("720p", "1080p") else "1080p"
    cost, billed = ws.estimate_piece(req.model, b - a, res)
    req.resolution = res
    job = uuid.uuid4().hex[:12]
    _REGEN[job] = {"state": "starting", "started": _t.time(), "cost": cost, "billed": billed, "clip": None,
                   "error": "", "a": a, "b": b, "kind": "piece"}
    threading.Thread(target=_regen_piece_run, args=(job, sdir, src, req), daemon=True).start()
    return {"job": job, "cost": cost, "a": a, "b": b}


class SpliceReq(BaseModel):
    file_id: str
    clip: str
    pieces: List[dict]              # [{piece, a, b}] — finished /api/regen/piece results


@app.post("/api/regen/splice")
def regen_splice(req: SpliceReq):
    """Every finished piece back into the clip in one pass: picture swapped frame-exact, the clip's
    audio untouched. → a new clip "<stem>_sdN" (↩ in History goes back to the one before)."""
    import re as _re
    sdir = _session_dir(req.file_id)
    src = os.path.join(sdir, os.path.basename(req.clip))
    if not os.path.exists(src):
        raise HTTPException(404, "Clip not found in the session")
    p = compose._stream_params(src) or (None,) * 8
    fps = float(p[2] or 30.0)
    dur = ffmpeg_utils.video_stream_duration(src) or revoice.duration(src)
    ps, aud = [], {}
    for x in sorted(req.pieces or [], key=lambda x: float(x.get("a", 0))):
        f = os.path.join(sdir, os.path.basename(str(x.get("piece", ""))))
        a, b = _snap(x.get("a", 0), fps), _snap(x.get("b", 0), fps)
        if os.path.exists(f) and b > a and (not ps or a >= ps[-1][2] - 1e-6):
            ps.append((f, a, b))
            af = os.path.join(sdir, os.path.basename(str(x.get("audio") or "")))
            if x.get("audio") and os.path.exists(af):
                aud[len(ps) - 1] = af      # ✨ Seedance wrote this piece's SOUND too
    if not ps:
        raise HTTPException(400, "No ready pieces to insert.")
    inputs = ["-i", src]
    parts, chain, t = [], "", 0.0
    for k, (f, a, b) in enumerate(ps, start=1):
        inputs += ["-i", f]
        if a - t > 0.5 / fps:
            chain += f"[0:v]trim=start={t:.6f}:end={a:.6f},setpts=PTS-STARTPTS[o{k}];"
            parts.append(f"[o{k}]")
        chain += f"[{k}:v]setpts=PTS-STARTPTS,fps={fps:g}[p{k}];"
        parts.append(f"[p{k}]")
        t = b
    if dur - t > 0.5 / fps:
        chain += f"[0:v]trim=start={t:.6f},setpts=PTS-STARTPTS[otail];"
        parts.append("[otail]")
    chain += "".join(parts) + f"concat=n={len(parts)}:v=1:a=0[v]"
    amap = ["-map", "0:a:0?"]
    acodec = ["-c:a", "copy"]
    if aud:                                  # the clip's audio, with the Seedance pieces' own sound in their slots
        ain = len(ps) + 1
        aparts, t = [], 0.0
        for k, (f, a, b) in enumerate(ps):
            if k in aud:
                inputs += ["-i", aud[k]]
                if a - t > 0.001:
                    chain += f";[0:a]aformat=sample_rates=44100:channel_layouts=stereo,atrim=start={t:.6f}:end={a:.6f},asetpts=PTS-STARTPTS[ao{k}]"
                    aparts.append(f"[ao{k}]")
                chain += f";[{ain}:a]aformat=sample_rates=44100:channel_layouts=stereo,atrim=0:{b - a:.6f},asetpts=PTS-STARTPTS[ap{k}]"
                aparts.append(f"[ap{k}]")
                ain += 1
                t = b
        chain += f";[0:a]aformat=sample_rates=44100:channel_layouts=stereo,atrim=start={t:.6f},asetpts=PTS-STARTPTS[aot]"
        aparts.append("[aot]")
        chain += ";" + "".join(aparts) + f"concat=n={len(aparts)}:v=0:a=1[a]"
        amap, acodec = ["-map", "[a]"], ["-c:a", "aac", "-b:a", "192k", "-ar", "44100"]
    stem, ext = os.path.splitext(os.path.basename(src))
    stem = _re.sub(r"(_mix_[0-9a-f]{10}|_sd\d+)+$", "", stem)
    k = 1
    while os.path.exists(os.path.join(sdir, f"{stem}_sd{k}{ext}")):
        k += 1
    out = f"{stem}_sd{k}{ext}"
    cmd = ["ffmpeg", "-y"] + inputs + ["-filter_complex", chain, "-map", "[v]"] + amap + [
           "-frames:v", str(max(1, round(dur * fps)))]
    cmd += ffmpeg_utils.encoder_quality_args("12M") + acodec + [os.path.join(sdir, out)]
    ffmpeg_utils.run(cmd)
    return {"clip": out, "url": f"/clip/{req.file_id}/{out}", "pieces": len(ps)}


@app.post("/api/regen/start")
def regen_start(req: RegenReq):
    import threading, time as _t, uuid
    from engine import wavespeed as ws
    sdir = _session_dir(req.file_id)
    src = os.path.join(sdir, os.path.basename(req.clip))
    if not os.path.exists(src):
        raise HTTPException(404, "Clip not found in the session")
    if not os.environ.get("WAVESPEED_API_KEY"):
        raise HTTPException(400, "No WaveSpeed key — add it in ⚙ Settings.")
    if req.resolution not in ws.RATES:
        raise HTTPException(400, "resolution: 480p / 720p / 1080p")
    dur = revoice.duration(src)
    if dur > 30.05:
        raise HTTPException(400, f"Clip is {dur:.1f} s, but Seedance accepts up to 30 s — make a ⧉ New part from the piece you need.")
    if not (req.prompt or "").strip():
        raise HTTPException(400, "Describe what to change in the frame.")
    cost, billed = ws.estimate(dur, req.resolution)
    job = uuid.uuid4().hex[:12]
    _REGEN[job] = {"state": "starting", "started": _t.time(), "cost": cost, "billed": billed, "clip": None, "error": ""}
    threading.Thread(target=_regen_run, args=(job, sdir, src, req), daemon=True).start()
    return {"job": job, "cost": cost, "billed": billed}


# ---------- 🔊 Auto SFX for a zone: the picture of that piece → synced foley (WaveSpeed) ----------
class FoleyReq(BaseModel):
    file_id: str
    clip: str
    zone: List[float]
    prompt: str = ""


def _foley_run(job, sdir, src, req):
    import requests as _rq, time as _t
    from engine import wavespeed as ws
    J = _REGEN[job]
    a, b = float(req.zone[0]), float(req.zone[1])
    seg = os.path.join(sdir, f"_foley_{job}.mp4")
    try:
        J["state"] = "uploading"
        music11.video_segment(src, seg, a, b)
        url = ws.upload(seg, _rq)
        J["state"] = "queued"
        prompt = (req.prompt or "").strip()
        prompt = (prompt + ". " if prompt else "") + "Realistic foley and sound effects synced to the action, no music, no speech."
        pid = ws.submit_foley(url, prompt, _rq)
        J["prediction"] = pid
        t0 = _t.time()
        while True:
            _t.sleep(3)
            r = ws.result(pid, _rq)
            J["state"] = r["status"] or "processing"
            if r["status"] == "completed" and r["outputs"]:
                break
            if r["status"] in ("failed", "cancelled", "timeout", "deleted"):
                raise ws.WaveSpeedError("Foley: " + (r["error"] or r["status"]))
            if _t.time() - t0 > 15 * 60:
                raise ws.WaveSpeedError("Foley didn’t finish within 15 min.")
        J["state"] = "downloading"
        out0 = r["outputs"][0]
        g = _rq.get(out0 if isinstance(out0, str) else out0.get("url", ""), timeout=300)
        if g.status_code != 200 or len(g.content) < 500:
            raise ws.WaveSpeedError(f"Couldn’t download the sound (HTTP {g.status_code}).")
        raw = os.path.join(sdir, f"_foley_{job}_raw")
        with open(raw, "wb") as f:
            f.write(g.content)
        k = 1
        while os.path.exists(os.path.join(sdir, f"sfx_auto_{k}.mp3")):
            k += 1
        name = f"sfx_auto_{k}.mp3"
        ffmpeg_utils.run(["ffmpeg", "-y", "-i", raw, "-vn", "-ac", "2", "-ar", "44100", "-t", f"{b - a:.3f}",
                          "-b:a", "192k", os.path.join(sdir, name)])
        for pth in (raw, seg):
            try:
                os.remove(pth)
            except OSError:
                pass
        J.update(state="done", name=name, url=f"/clip/{req.file_id}/{name}", at=round(a, 3),
                 length=round(music11.duration(os.path.join(sdir, name)), 2), seconds=round(_t.time() - J["started"]))
    except Exception as e:  # noqa: BLE001
        J.update(state="error", error=str(e))
        try:
            os.remove(seg)
        except OSError:
            pass


@app.post("/api/sfx/foley/start")
def foley_start(req: FoleyReq):
    import threading, time as _t, uuid
    sdir = _session_dir(req.file_id)
    src = os.path.join(sdir, os.path.basename(req.clip))
    if not os.path.exists(src):
        raise HTTPException(404, "Clip not found in the session")
    if not os.environ.get("WAVESPEED_API_KEY"):
        raise HTTPException(400, "No WaveSpeed key — add it in ⚙ Settings.")
    if not req.zone or len(req.zone) != 2 or float(req.zone[1]) - float(req.zone[0]) < 0.5:
        raise HTTPException(400, "Select a piece of at least 0.5 s — drag along the SFX track.")
    if float(req.zone[1]) - float(req.zone[0]) > 30.5:
        raise HTTPException(400, "Up to 30 s at a time — select a shorter piece.")
    job = uuid.uuid4().hex[:12]
    _REGEN[job] = {"state": "starting", "started": _t.time(), "kind": "foley", "error": ""}
    threading.Thread(target=_foley_run, args=(job, sdir, src, req), daemon=True).start()
    return {"job": job}


@app.get("/api/regen/{job}")
def regen_status(job: str):
    import time as _t
    J = _REGEN.get(job)
    if not J:
        raise HTTPException(404, "Unknown job (the app was restarted?)")
    return dict(J, elapsed=round(_t.time() - J["started"]))


# ---------- ♪ Hook music (ElevenLabs): ONE bed under the hook instead of one per shot ----------


class HookMusicGenReq(BaseModel):
    file_id: str
    preset: str = "drama"
    prompt: str = ""          # empty → the preset's template
    hooks: List[dict] = []    # [{clip, trim:[in,out]|None}] — ONE track per hook, scored to ITS picture
    from_video: bool = True   # False = text-only (Compose) at the hook's trimmed length
    add_sfx: bool = False     # Video-to-Music also returns SFX synced to the picture (separate track)


@app.get("/api/hookmusic/presets")
def hookmusic_presets():
    return {"presets": [{"id": k, "prompt": v} for k, v in music11.PRESETS.items()]}


@app.post("/api/hookmusic/generate")
def hookmusic_generate(req: HookMusicGenReq):
    """Music FOR each hook: the hook's own trimmed picture goes to ElevenLabs Video-to-Music, the
    template steers the style. So the bed follows that hook's cuts, pace and emotion — and a
    6-minute master with a trimmed-off body gets music for the part that is kept, not 6 minutes."""
    import requests as _rq, time as _t
    from concurrent.futures import ThreadPoolExecutor
    sdir = _session_dir(req.file_id)
    prompt = (req.prompt or "").strip() or music11.PRESETS.get(req.preset) or music11.PRESETS["drama"]
    tags = music11.PRESET_TAGS.get(req.preset, [])
    if req.preset in ("drama", "action", "epic", "sadness", "suspense"):
        prompt = prompt.rstrip(". ") + "." + music11.NOT_PLAYFUL
    if not req.hooks:
        raise HTTPException(400, "No hooks for music")

    def one(hk):
        name = os.path.basename(hk.get("clip") or "")
        src = os.path.join(sdir, name)
        if not os.path.exists(src):
            return {"clip": name, "error": "clip not found in session"}
        tr = hk.get("trim") or None
        dur = music11.duration(src)
        s, e = (float(tr[0]), float(tr[1])) if tr and len(tr) == 2 else (0.0, dur)
        s, e = max(0.0, min(s, dur)), min(e, dur)        # the zone may be "to the end" (1e9) — clamp to the clip
        stem = os.path.splitext(name)[0]
        k = 1
        while os.path.exists(os.path.join(sdir, f"hookmusic_{stem}_{k}.mp3")):
            k += 1
        out = os.path.join(sdir, f"hookmusic_{stem}_{k}.mp3")
        note, fx = "", None
        try:
            if req.from_video:
                seg = os.path.join(sdir, f"_v2m_{stem}.mp4")
                music11.video_segment(src, seg, s, e)
                try:
                    if req.add_sfx:
                        mp3, fx = music11.video_to_music(seg, prompt, tags, _rq, sfx=True)
                        if fx is None:
                            note = "SFX didn’t come as a separate track — music only"
                    else:
                        mp3 = music11.video_to_music(seg, prompt, tags, _rq)
                finally:
                    try:
                        os.remove(seg)
                    except OSError:
                        pass
            else:
                mp3 = music11.compose(prompt, (e - s) + 0.5, _rq)
        except music11.MusicError as ex:
            if req.from_video and "Video to Music" in str(ex):     # plan without it → still a track
                mp3 = music11.compose(prompt, (e - s) + 0.5, _rq)
                note = "Video to Music unavailable — generated from the prompt" + (" (no SFX)" if req.add_sfx else "")
            else:
                return {"clip": name, "error": str(ex)}
        with open(out, "wb") as f:
            f.write(mp3)
        item = {"clip": name, "name": os.path.basename(out), "url": f"/clip/{req.file_id}/{os.path.basename(out)}",
                "length": round(music11.duration(out), 2), "span": [round(s, 3), round(e, 3)], "note": note}
        if fx:
            fxp = out[:-4] + "_sfx.mp3"
            with open(fxp, "wb") as f:
                f.write(fx)
            item.update(sfx=os.path.basename(fxp), sfx_url=f"/clip/{req.file_id}/{os.path.basename(fxp)}")
        return item

    t0 = _t.time()
    with ThreadPoolExecutor(max_workers=3) as ex:
        items = list(ex.map(one, req.hooks))
    secs = _t.time() - t0
    _log_timing("hookmusic_generate", secs, f"{req.preset} × {len(items)}")
    if all(it.get("error") for it in items):
        raise HTTPException(400, items[0]["error"])
    return {"items": items, "prompt": prompt, "seconds": round(secs, 1)}


# ---------- 📁 projects: the pack survives a closed tab / a restart ----------
class ProjectSaveReq(BaseModel):
    file_id: str
    name: str = ""
    state: dict = {}


def _dir_size(p):
    t = 0
    for root, _, fs in os.walk(p):
        for f in fs:
            try:
                t += os.path.getsize(os.path.join(root, f))
            except OSError:
                pass
    return t


@app.post("/api/project/save")
def project_save(req: ProjectSaveReq):
    import time as _t, json as _json
    sdir = _session_dir(req.file_id)
    doc = {"name": (req.name or "").strip()[:120] or "Untitled", "saved_at": _t.time(),
           "version": app_version(), "state": req.state}
    tmp = os.path.join(sdir, "project.json.part")
    with open(tmp, "w", encoding="utf-8") as f:
        _json.dump(doc, f, ensure_ascii=False)
    os.replace(tmp, os.path.join(sdir, "project.json"))      # never a half-written project
    return {"ok": True, "saved_at": doc["saved_at"]}


class ProjectRenameReq(BaseModel):
    file_id: str
    name: str


@app.post("/api/project/rename")
def project_rename(req: ProjectRenameReq):
    """✎ 2.2.36 · a project's name in Projects (the same clip opened several times got the same name)."""
    import json as _json
    sdir = _session_dir(req.file_id)
    pj = os.path.join(sdir, "project.json")
    if not os.path.exists(pj):
        raise HTTPException(404, "Project not found")
    with open(pj, encoding="utf-8") as f:
        doc = _json.load(f)
    doc["name"] = (req.name or "").strip()[:120] or doc.get("name") or "Untitled"
    tmp = pj + ".part"
    with open(tmp, "w", encoding="utf-8") as f:
        _json.dump(doc, f, ensure_ascii=False)
    os.replace(tmp, pj)
    return {"ok": True, "name": doc["name"]}


@app.get("/api/projects")
def projects_list(trash: int = 0):
    """Saved projects, newest first. ?trash=1 → the deleted ones still in the trash (restorable)."""
    import json as _json
    out = []
    for d in os.listdir(WORK_ROOT):
        pj = os.path.join(WORK_ROOT, d, "project.json")
        if (d.startswith(TRASH_PREFIX) != bool(trash)) or not os.path.exists(pj):
            continue
        try:
            with open(pj, encoding="utf-8") as f:
                doc = _json.load(f)
        except Exception:
            continue
        st_ = doc.get("state") or {}
        out.append({"file_id": d[len(TRASH_PREFIX):] if trash else d, "name": doc.get("name"), "saved_at": doc.get("saved_at"),
                    "deleted_at": os.path.getmtime(os.path.join(WORK_ROOT, d)) if trash else None,
                    "clips": len(st_.get("pack") or []) or (1 if st_.get("variants") else 0),
                    "mb": round(_dir_size(os.path.join(WORK_ROOT, d)) / 1e6, 1)})
    out.sort(key=lambda x: -(x.get("saved_at") or 0))
    return {"projects": out}


@app.get("/api/project/{fid}")
def project_open(fid: str):
    import json as _json
    sdir = _session_dir(fid)
    pj = os.path.join(sdir, "project.json")
    if not os.path.exists(pj):
        raise HTTPException(404, "No saved project in this session")
    with open(pj, encoding="utf-8") as f:
        return _json.load(f)


class ProjectDeleteReq(BaseModel):
    file_id: str


@app.post("/api/project/delete")
def project_delete(req: ProjectDeleteReq):
    """Not deleted on the spot: moved to a trash folder that is cleared after TRASH_DAYS."""
    sdir = _session_dir(req.file_id)
    dst = os.path.join(WORK_ROOT, TRASH_PREFIX + req.file_id)
    QUEUE.cancel(file_id=req.file_id)   # its renders would write into a folder that is gone
    QUEUE.clear(req.file_id)
    os.replace(sdir, dst)
    try:
        os.utime(dst, None)          # the 14 days count from the deletion, not from the last save
    except OSError:
        pass
    return {"ok": True}


# ---------- 📦 project package: one flat .zip that brings a project back anywhere ----------
# project.assembler.json (the saved project) + every file it refers to (the clean clips, music, SFX,
# re-voiced / regenerated pieces) + the exported videos WITH captions. PNG frames, caches and the
# diarization scratch are not needed — Assembler makes them again. Flat: no folders inside.
PKG_SKIP_EXT = (".png", ".part", ".raw", ".in.mp3")


def _pkg_files(sdir, state):
    names = set(os.listdir(sdir))
    od = os.path.join(sdir, "output")
    onames = set(os.listdir(od)) if os.path.isdir(od) else set()   # 🔗 a merged hook lives in output/
    found = set()

    def walk(v):
        if isinstance(v, dict):
            for x in v.values():
                walk(x)
        elif isinstance(v, list):
            for x in v:
                walk(x)
        elif isinstance(v, str):
            b = os.path.basename(v)
            if (b in names and os.path.isfile(os.path.join(sdir, b))) or (b in onames and os.path.isfile(os.path.join(od, b))):
                found.add(b)
    walk(state)
    return sorted(f for f in found if not f.lower().endswith(PKG_SKIP_EXT) and not f.startswith(("_diar_", "words_")))


@app.get("/api/project_package")
def project_package(file_id: str, with_outputs: int = 0, lib: int = 0, langs: str = ""):
    """📦 One flat .assembler.zip: the project + its clean clips (+ renders if asked). lib=1 (2.1.36,
    Assemble → 📦): also the LIBRARY bodies / packshots the board uses — only the languages in `langs`
    (+ EN) — under library/…, so another Assembler gets the whole creative even without the shared Drive."""
    import json as _json, zipfile, re as _re
    sdir = _session_dir(file_id)
    pj = os.path.join(sdir, "project.json")
    if not os.path.exists(pj):
        raise HTTPException(404, "Save the project first (Save project)")
    with open(pj, encoding="utf-8") as f:
        doc = _json.load(f)
    files = _pkg_files(sdir, doc.get("state") or {})
    outs = []
    od = os.path.join(sdir, "output")
    if with_outputs and os.path.isdir(od):
        outs = sorted(f for f in os.listdir(od) if f.lower().endswith((".mp4", ".mov", ".srt")))
    name = _re.sub(r"[^\w.\- ]+", "_", (doc.get("name") or file_id)).strip() or file_id
    zp = os.path.join(sdir, f"{name}.assembler.zip")
    with zipfile.ZipFile(zp, "w", compression=zipfile.ZIP_STORED) as z:   # videos don't compress — store = fast
        doc2 = dict(doc, package={"files": files, "outputs": outs, "from": file_id})
        z.writestr("project.assembler.json", _json.dumps(doc2, ensure_ascii=False))
        for f in files:
            src = os.path.join(sdir, f)
            z.write(src if os.path.exists(src) else os.path.join(sdir, "output", f), f)
        for f in outs:
            if f not in files:
                z.write(os.path.join(od, f), f)
        if lib:
            stt = doc.get("state") or {}
            bases = {b for b in (stt.get("bodyParts") or []) if isinstance(b, str) and b and not b.startswith("session:")}
            if stt.get("packAsset"):
                bases.add(stt["packAsset"])
            want = {x.strip().lower() for x in (langs or "").split(",") if x.strip()} | {"en"}
            groups = {}
            for it in library.list_items():
                if it.get("type") not in ("body", "packshot"):
                    continue
                base = _re.sub(r"_([a-z]{2})$", "", it.get("name", ""), flags=_re.I)
                if base in bases:
                    groups.setdefault(base, []).append(it)
            libs = []
            for base, its in groups.items():
                pick = [i for i in its if (i.get("lang") or "").lower() in want] or its[:1]   # unknown-language single files still go
                for it in pick:
                    src = os.path.join(library.LIBRARY_DIR, it["file"])
                    if os.path.exists(src):
                        arc = "library/" + ("packshots/" if it.get("type") == "packshot" else "bodies/") + os.path.basename(it["file"])
                        if arc not in libs:
                            z.write(src, arc)
                            libs.append(arc)
            z.writestr("library.json", _json.dumps({"files": libs}, ensure_ascii=False))
    from starlette.background import BackgroundTask
    return FileResponse(zp, filename=os.path.basename(zp), media_type="application/zip",
                        background=BackgroundTask(lambda: os.path.exists(zp) and os.remove(zp)))


@app.post("/api/project_import")
async def project_import(file: UploadFile = File(...)):
    """📦 a package (.zip) → a new session with the same project — open it from Projects."""
    import json as _json, zipfile, io, uuid as _u, tempfile as _tf
    tmpz = _tf.NamedTemporaryFile(prefix="pkg_", suffix=".zip", delete=False)   # packages with bodies can be GBs: stream to disk
    with tmpz:
        shutil.copyfileobj(file.file, tmpz, 8 << 20)
    try:
        z = zipfile.ZipFile(tmpz.name)
    except zipfile.BadZipFile:
        os.remove(tmpz.name)
        raise HTTPException(400, "This isn’t an Assembler package (.zip)")
    if "project.assembler.json" not in z.namelist():
        raise HTTPException(400, "No project.assembler.json in the package")
    doc = _json.loads(z.read("project.assembler.json").decode("utf-8"))
    fid = _u.uuid4().hex[:12]
    sdir = os.path.join(WORK_ROOT, fid)
    os.makedirs(os.path.join(sdir, "output"), exist_ok=True)
    outs = set((doc.get("package") or {}).get("outputs") or [])
    lib_added, lib_kept = [], []
    for n in z.namelist():
        # library/bodies/x.mp4 · library/packshots/x.mp4 → this Mac’s library, only when it isn’t there yet
        if n.startswith("library/") and n.count("/") == 2 and n.split("/")[1] in ("bodies", "packshots"):
            fn = os.path.basename(n)
            if not fn or fn.startswith(".") or not fn.lower().endswith((".mp4", ".mov", ".m4v")):
                continue
            dst = os.path.join(library.LIBRARY_DIR, n.split("/")[1], fn)
            if os.path.exists(dst):
                lib_kept.append(fn)
                continue
            os.makedirs(os.path.dirname(dst), exist_ok=True)
            with z.open(n) as src, open(dst, "wb") as out:
                shutil.copyfileobj(src, out, 8 << 20)
            lib_added.append(fn)
            continue
        b = os.path.basename(n)
        if not b or b in ("project.assembler.json", "library.json") or b != n:      # flat only — nothing outside the folder
            continue
        dst = os.path.join(sdir, "output", b) if b in outs and b not in set((doc.get("package") or {}).get("files") or []) else os.path.join(sdir, b)
        with z.open(n) as src, open(dst, "wb") as f:
            shutil.copyfileobj(src, f, 8 << 20)
    z.close()
    try:
        os.remove(tmpz.name)
    except OSError:
        pass
    doc.pop("package", None)
    import time as _t
    doc["saved_at"] = _t.time()
    with open(os.path.join(sdir, "project.json"), "w", encoding="utf-8") as f:
        _json.dump(doc, f, ensure_ascii=False)
    return {"ok": True, "file_id": fid, "name": doc.get("name"), "library_added": lib_added, "library_kept": lib_kept}


@app.post("/api/project/restore")
def project_restore(req: ProjectDeleteReq):
    """↩ A deleted project back from the trash (within TRASH_DAYS)."""
    if not _fid_ok(req.file_id):
        raise HTTPException(400, "Bad session id")
    src = os.path.join(WORK_ROOT, TRASH_PREFIX + req.file_id)
    dst = os.path.join(WORK_ROOT, req.file_id)
    if not os.path.isdir(src):
        raise HTTPException(404, "This project is no longer in the trash")
    if os.path.exists(dst):
        raise HTTPException(409, "A project with this id already exists")
    os.replace(src, dst)
    return {"ok": True}


# ---------- SFX only: add effects to a hook whose music is already right ----------
class SfxGenReq(BaseModel):
    file_id: str
    prompt: str
    duration: Optional[float] = None
    loop: bool = False


@app.post("/api/sfx/generate")
def sfx_generate(req: SfxGenReq):
    import requests as _rq
    sdir = _session_dir(req.file_id)
    try:
        mp3 = music11.sound_effect(req.prompt, _rq, duration=req.duration, loop=req.loop)
    except music11.MusicError as e:
        raise HTTPException(400, str(e))
    k = 1
    while os.path.exists(os.path.join(sdir, f"sfx_{k}.mp3")):
        k += 1
    name = f"sfx_{k}.mp3"
    with open(os.path.join(sdir, name), "wb") as f:
        f.write(mp3)
    return {"name": name, "url": f"/clip/{req.file_id}/{name}", "length": round(music11.duration(os.path.join(sdir, name)), 2)}


class AudioMixReq(BaseModel):
    file_id: str
    base: str                              # the clip BEFORE any audio layer (voice + picture)
    zone: Optional[List[float]] = None     # where the music goes (trim In … body)
    base_volume: float = 1.0
    music: Optional[dict] = None           # {name, volume, duck, strip, offset, sfx, sfx_volume}
    sfx: List[dict] = []                   # [{name, at, volume}]
    isolate: bool = False                  # 🎙 the clip's own music out, its voice only (no new music needed)


@app.post("/api/audio/mix")
def audio_mix(req: AudioMixReq):
    """Audio lanes → the playback clip. Rebuilt from base + layers on every lane change (mute,
    volume, move, delete), so the timeline is the truth and nothing is baked until Export.
    Same inputs → same file name → instant."""
    import hashlib, json as _json, requests as _rq, time as _t
    sdir = _session_dir(req.file_id)
    name = os.path.basename(req.base)
    src = os.path.join(sdir, name)
    if not os.path.exists(src):
        raise HTTPException(404, f"Clip «{name}» not found in the session")
    J = lambda n: os.path.join(sdir, os.path.basename(n or ""))
    m = req.music if (req.music and req.music.get("name") and os.path.exists(J(req.music["name"]))) else None
    fx = [{"path": J(it.get("name")), "at": float(it.get("at", 0)), "volume": float(it.get("volume", 0.9))}
          for it in (req.sfx or []) if it.get("name") and os.path.exists(J(it.get("name")))]
    zone = req.zone if (req.zone and len(req.zone) == 2) else None
    key = _json.dumps([name, zone, round(req.base_volume, 3), m, [[os.path.basename(f["path"]), round(f["at"], 3), round(f["volume"], 3)] for f in fx]]
                      + ([["isolate"]] if req.isolate else []), sort_keys=True, default=str)
    stem, ext = os.path.splitext(name)
    out = f"{stem}_mix_{hashlib.sha1(key.encode()).hexdigest()[:10]}{ext}"
    if os.path.exists(os.path.join(sdir, out)):
        return {"clip": out, "url": f"/clip/{req.file_id}/{out}", "cached": True}
    t0 = _t.time()
    try:
        voice = None
        if req.isolate and music11.has_audio(src):              # the whole clip, voice only
            voice = os.path.join(sdir, f"_voice_{stem}.wav")
            if not os.path.exists(voice):
                music11.isolate_voice(src, voice, _rq, start=0.0, end=None)
        elif m and m.get("strip") and music11.has_audio(src):
            tag = f"_{zone[0]:.2f}_{zone[1]:.2f}" if zone else ""
            voice = os.path.join(sdir, f"_voice_{stem}{tag}.wav")   # isolation is paid once per clip + zone
            whole = os.path.join(sdir, f"_voice_{stem}.wav")          # 🎙 the whole clip already isolated → reuse it (same clock)
            if not os.path.exists(voice) and os.path.exists(whole):
                voice = whole
            if not os.path.exists(voice):
                music11.isolate_voice(src, voice, _rq, start=(float(zone[0]) if zone else 0.0),
                                      end=(float(zone[1]) if zone else None))
        music = None
        if m:
            music = {"path": J(m["name"]), "volume": float(m.get("volume", 0.35)), "duck": bool(m.get("duck", True)),
                     "offset": float(m.get("offset", 0) or 0),
                     # ♪ moved on the timeline: its own start (never before the zone)
                     "start": max(float(zone[0]) if zone else 0.0, float(m["start"])) if m.get("start") is not None else (float(zone[0]) if zone else 0.0),
                     "end": float(zone[1]) if zone else None,
                     "sfx_path": J(m["sfx"]) if m.get("sfx") and os.path.exists(J(m["sfx"])) else None,
                     "sfx_volume": float(m.get("sfx_volume", 0.8))}
        music11.mix_layers(src, os.path.join(sdir, out), base_volume=req.base_volume, voice_path=voice,
                           music=music, sfx=fx)
    except music11.MusicError as e:
        raise HTTPException(400, str(e))
    _log_timing("audio_mix", _t.time() - t0, name)
    return {"clip": out, "url": f"/clip/{req.file_id}/{out}", "seconds": round(_t.time() - t0, 1)}


@app.post("/api/audio/stems")
def audio_stems(req: AudioMixReq):
    """⬇ Stems for After Effects: voice · music · sfx as separate WAVs, each the full clip length
    and aligned to 0 — lay them on the comp and add your own sound design on top."""
    import zipfile, requests as _rq
    sdir = _session_dir(req.file_id)
    name = os.path.basename(req.base)
    src = os.path.join(sdir, name)
    if not os.path.exists(src):
        raise HTTPException(404, "Clip not found in the session")
    J = lambda n: os.path.join(sdir, os.path.basename(n or ""))
    stem, _ = os.path.splitext(name)
    zone = req.zone if (req.zone and len(req.zone) == 2) else None
    m = req.music if (req.music and req.music.get("name") and os.path.exists(J(req.music["name"]))) else None
    fx = [{"path": J(it.get("name")), "at": float(it.get("at", 0)), "volume": float(it.get("volume", 0.9))}
          for it in (req.sfx or []) if it.get("name") and os.path.exists(J(it.get("name")))]
    out_zip = os.path.join(sdir, f"{stem}_stems.zip")
    tmp = []
    try:
        voice = None
        if m and m.get("strip") and music11.has_audio(src):
            tag = f"_{zone[0]:.2f}_{zone[1]:.2f}" if zone else ""
            voice = os.path.join(sdir, f"_voice_{stem}{tag}.wav")
            whole = os.path.join(sdir, f"_voice_{stem}.wav")          # 🎙 the whole clip already isolated → reuse it (same clock)
            if not os.path.exists(voice) and os.path.exists(whole):
                voice = whole
            if not os.path.exists(voice):
                music11.isolate_voice(src, voice, _rq, start=(float(zone[0]) if zone else 0.0),
                                      end=(float(zone[1]) if zone else None))
        files = []
        v = os.path.join(sdir, f"_stem_{stem}_voice.wav")
        music11.mix_layers(src, v, base_volume=req.base_volume, voice_path=voice)
        files.append((v, "voice.wav" if voice else "clip_audio.wav"))
        if m:
            mu = os.path.join(sdir, f"_stem_{stem}_music.wav")
            music11.mix_layers(src, mu, base_volume=0.0, music={
                "path": J(m["name"]), "volume": float(m.get("volume", 0.35)), "duck": False,
                "offset": float(m.get("offset", 0) or 0), "start": float(zone[0]) if zone else 0.0,
                "end": float(zone[1]) if zone else None})
            files.append((mu, "music.wav"))
        if fx:
            sf = os.path.join(sdir, f"_stem_{stem}_sfx.wav")
            music11.mix_layers(src, sf, base_volume=0.0, sfx=fx)
            files.append((sf, "sfx.wav"))
        with zipfile.ZipFile(out_zip, "w", zipfile.ZIP_DEFLATED) as z:
            for pth, arc in files:
                z.write(pth, f"{stem}_{arc}")
                tmp.append(pth)
    except music11.MusicError as e:
        raise HTTPException(400, str(e))
    finally:
        for pth in tmp:
            try:
                os.remove(pth)
            except OSError:
                pass
    return {"url": f"/clip/{req.file_id}/{os.path.basename(out_zip)}", "files": len(tmp)}


class VoicesReq(BaseModel):
    file_id: str
    clip: str


@app.post("/api/voices")
def api_voices(req: VoicesReq):
    """🗣 Who speaks when: ElevenLabs Scribe diarization (cached per clip, the same file re-voice
    uses) → speaker runs + a pitch-based ♀ / ♂ guess per speaker."""
    import requests as _rq
    sdir = _session_dir(req.file_id)
    name = os.path.basename(req.clip)
    src = os.path.join(sdir, name)
    if not os.path.exists(src):
        raise HTTPException(404, "Clip not found in the session")
    try:
        dw = revoice.diarize(src, _rq, cache_path=os.path.join(sdir, f"_diar_{os.path.splitext(name)[0]}.json"))
    except revoice.RevoiceError as e:
        raise HTTPException(400, str(e))
    spans = revoice.speaker_spans(dw)
    speakers = []
    for sp in sorted({x[2] for x in spans}, key=lambda k: next(i for i, x in enumerate(spans) if x[2] == k)):
        rs = [(a, b) for a, b, k in spans if k == sp]
        hz = revoice.voice_pitch(src, rs)
        speakers.append({"id": sp, "seconds": round(sum(b - a for a, b in rs), 2), "hz": hz,
                         "guess": (None if hz is None else ("male" if hz < 160 else "female" if hz > 185 else None))})
    return {"spans": spans, "speakers": speakers}


class ExtractMusicReq(BaseModel):
    file_id: str
    clip: str
    zone: Optional[List[float]] = None
    separate: bool = True          # False = only the audio as it is (FFmpeg, free)


@app.post("/api/audio/extract_music")
def audio_extract_music(req: ExtractMusicReq):
    """⬇ Music from ANY clip in the session (without the voice): ElevenLabs Stem Separation.
    Also returns the voice stem and the clip audio as it is. Cached per clip + zone."""
    import requests as _rq, time as _t
    sdir = _session_dir(req.file_id)
    name = os.path.basename(req.clip)
    src = os.path.join(sdir, name)
    if not os.path.exists(src):
        raise HTTPException(404, "Clip not found in the session")
    if not music11.has_audio(src):
        raise HTTPException(400, "This clip has no audio.")
    stem, _ = os.path.splitext(name)
    z = req.zone if (req.zone and len(req.zone) == 2) else None
    tag = f"_{z[0]:.2f}_{z[1]:.2f}" if z else ""
    inst_n, voc_n, raw_n = f"{stem}{tag}_music.mp3", f"{stem}{tag}_voice.mp3", f"{stem}{tag}_audio.mp3"
    P = lambda n: os.path.join(sdir, n)
    U = lambda n: f"/clip/{req.file_id}/{n}"
    if not os.path.exists(P(raw_n)):
        cmd = ["ffmpeg", "-y"] + (["-ss", f"{float(z[0]):.3f}", "-t", f"{float(z[1]) - float(z[0]):.3f}"] if z else []) \
            + ["-i", src, "-vn", "-ac", "2", "-ar", "44100", "-b:a", "192k", P(raw_n)]
        ffmpeg_utils.run(cmd)
    if not req.separate:
        return {"audio": U(raw_n), "name": stem + tag}
    if not os.path.exists(P(inst_n)):
        t0 = _t.time()
        try:
            inst, voc = music11.separate_music(P(raw_n), _rq)
        except music11.MusicError as e:
            raise HTTPException(400, str(e))
        open(P(inst_n), "wb").write(inst)
        if voc:
            open(P(voc_n), "wb").write(voc)
        _log_timing("stem_separation", _t.time() - t0, name)
    return {"music": U(inst_n), "voice": U(voc_n) if os.path.exists(P(voc_n)) else None, "audio": U(raw_n),
            "name": stem + tag}


_PEAKS = {}


@app.get("/api/waveform")
def waveform(file_id: str, clip: str, n: int = 800):
    sdir = _session_dir(file_id)
    p = os.path.join(sdir, os.path.basename(clip))
    if not os.path.exists(p):
        raise HTTPException(404, "not found")
    k = (p, os.path.getmtime(p), n)
    if k not in _PEAKS:
        _PEAKS[k] = music11.peaks(p, max(50, min(4000, n)))
    return {"peaks": _PEAKS[k]}


# ---------- ⇄ setup export / import: move Assembler to a new Mac with one file ----------
# What a designer would otherwise lose: keys + library path (config.json), custom style presets,
# custom caption rules. NOT the cache, models or sessions (they rebuild / re-download / are big).
_SETUP_ENTRIES = ("config.json", "caption_rules.json", "styles/")


def _rules_file():
    return os.environ.get("CS_CAPTION_RULES") or os.path.join(ROOT, "caption_rules.json")


@app.get("/api/setup/export")
def setup_export():
    import io, zipfile, json as _json, time as _t
    buf = io.BytesIO()
    with zipfile.ZipFile(buf, "w", zipfile.ZIP_DEFLATED) as z:
        if os.path.exists(_PCFG):
            z.write(_PCFG, "config.json")
        rf = _rules_file()
        if os.path.exists(rf):
            z.write(rf, "caption_rules.json")
        sd = _custom_styles_dir()
        n = 0
        if os.path.isdir(sd):
            for f in sorted(os.listdir(sd)):
                if f.endswith(".json"):
                    z.write(os.path.join(sd, f), "styles/" + f)
                    n += 1
        z.writestr("manifest.json", _json.dumps({"app": "Assembler", "version": app_version(),
                                                 "created": _t.strftime("%Y-%m-%d %H:%M"), "styles": n,
                                                 "library_dir": os.environ.get("CS_LIBRARY_DIR", "")},
                                                ensure_ascii=False, indent=2))
    fn = "Assembler_setup_" + __import__("time").strftime("%Y%m%d") + ".zip"
    return Response(buf.getvalue(), media_type="application/zip",
                    headers={"Content-Disposition": f'attachment; filename="{fn}"'})


@app.post("/api/setup/import")
async def setup_import(file: UploadFile = File(...)):
    """Restore a setup zip. Every file it replaces is kept first as <name>.before_import."""
    import io, zipfile, json as _json
    data = await file.read()
    try:
        z = zipfile.ZipFile(io.BytesIO(data))
    except zipfile.BadZipFile:
        raise HTTPException(400, "This isn’t an Assembler settings zip file")
    names = z.namelist()
    if "manifest.json" not in names:
        raise HTTPException(400, "No manifest.json in the zip — this isn’t an Assembler settings export")
    done = []

    def put(dst, blob):
        os.makedirs(os.path.dirname(dst), exist_ok=True)
        if os.path.exists(dst):
            shutil.copy2(dst, dst + ".before_import")
        with open(dst, "wb") as f:
            f.write(blob)

    for n in names:
        if n.endswith("/") or ".." in n or n.startswith("/"):
            continue
        if n == "config.json":
            try:
                _json.loads(z.read(n))
            except Exception:
                raise HTTPException(400, "config.json in the zip is corrupted")
            put(_PCFG, z.read(n)); done.append("keys and settings")
        elif n == "caption_rules.json":
            put(_rules_file(), z.read(n)); done.append("caption rules")
        elif n.startswith("styles/") and n.endswith(".json") and "/" not in n[len("styles/"):]:
            put(os.path.join(_custom_styles_dir(), n[len("styles/"):]), z.read(n))
            if "style presets" not in done:
                done.append("style presets")
    return {"ok": True, "restored": done, "restart": "config.json" in names}


class LipsyncReq(BaseModel):
    file_id: str
    clip: str = "source.mp4"
    provider: str = "synclab"


@app.post("/api/lipsync")
def api_lipsync(req: LipsyncReq):
    """Fix the lips on a clip WITHOUT translating it — the clip's own audio drives the mouth.

    For AI-generated footage that looks great but whose lipsync is off. No new voice, no new
    language: same audio, same length, just a corrected mouth. The result lands in the session
    as lipsync_<name>.mp4 and can then be captioned / localized like any other clip.
    """
    import time as _t
    sdir = _session_dir(req.file_id)
    clip = os.path.basename(req.clip)
    src = os.path.join(sdir, clip)
    if not os.path.exists(src):
        raise HTTPException(404, f"Clip '{clip}' missing in session")
    if req.provider != "synclab":
        # HeyGen's endpoint we integrate is video TRANSLATION — it would replace the voice,
        # which is the opposite of what this feature is for.
        raise HTTPException(400, "Lipsync-only is available via Sync Lab (HeyGen's endpoint "
                                 "re-voices the clip). Pick Sync Lab as the provider.")
    t0 = _t.time()
    try:
        fixed = synclab.lipsync_clip(src, api_key=os.environ.get("SYNCLAB_API_KEY"),
                                     work_dir=os.path.join(sdir, "_ls"))
    except Exception as e:
        raise HTTPException(500, f"{e}")
    stem = os.path.splitext(clip)[0]
    name = f"lipsync_{stem}.mp4"
    dst = os.path.join(sdir, name)
    shutil.copyfile(fixed, dst)
    el = _t.time() - t0
    _log_timing("lipsync", el, f"clip={clip} provider={req.provider}")
    try:
        dur = ffmpeg_utils.get_video_duration(dst)
    except Exception:
        dur = 0
    return {"name": name, "clip": name, "url": f"/clip/{req.file_id}/{name}",
            "seconds": round(el, 1), "duration": round(float(dur or 0), 3)}


@app.get("/api/caption_rules")
def get_caption_rules():
    """Shared auto-caption rules (keep_together / glue / no_line_end / widow control)."""
    r = dict(subtitles.load_rules())
    r["phrase_wrap"] = subtitles._pw_cfg(r)   # ¶ 2.23.0: the browser wraps with the engine's costs
    r["phrase_wrap"]["_phrasal_pairs"] = {lg: sorted(" ".join(x) for x in subtitles._pw_phrasal(r["phrase_wrap"], lg))
                                          for lg in (r["phrase_wrap"].get("phrasal") or {})}   # 2.23.4: every verb form, once
    return r


@app.post("/api/caption_rules")
def post_caption_rules(body: dict):
    """Save the shared caption rules. Body is the full rules object."""
    if not isinstance(body, dict):
        raise HTTPException(400, "Rules must be an object")
    path = subtitles._rules_path()
    tmp = path + ".tmp"
    with open(tmp, "w", encoding="utf-8") as f:
        _json.dump(body, f, ensure_ascii=False, indent=2)
    os.replace(tmp, path)
    return {"saved": True, "rules": subtitles.load_rules()}


@app.post("/api/transcribe")
async def api_transcribe(
    file: UploadFile = File(...),
    engine: str = Form("scribe"),
    model_size: str = Form("small"),
    language: str = Form(""),
):
    if PROFILE == "sub":
        engine = "scribe"          # Sub_: Scribe only
    fid = uuid.uuid4().hex[:12]
    sdir = os.path.join(WORK_ROOT, fid)
    os.makedirs(sdir, exist_ok=True)
    src = os.path.join(sdir, "source.mp4")
    with open(src, "wb") as out:
        shutil.copyfileobj(file.file, out)

    try:
        w, h = ffmpeg_utils.get_video_size(src)
        dur = ffmpeg_utils.get_video_duration(src)
        result = transcribe.transcribe(
            src, engine=engine,
            model_size=model_size,
            language=language or None,
            api_key=os.environ.get("ELEVENLABS_API_KEY"),
        )
    except Exception as e:  # surface a clean message to the UI
        raise HTTPException(500, f"Transcription failed: {e}")

    has_voices = _save_diar(sdir, "source.mp4", result["words"])
    result["words"] = _clean_transcript(result["words"], result.get("language"))

    import json
    with open(os.path.join(sdir, "words.json"), "w", encoding="utf-8") as wf:
        json.dump(result["words"], wf)

    return {
        "file_id": fid,
        "width": w, "height": h, "duration": dur,
        "language": result["language"],
        "words": result["words"],
        "voices": has_voices,
    }


def _clean_transcript(words, lang=None):
    """Caption-ready clean-up of raw ASR words (numbers -> digits, unit/word swaps).

    Applied to BOTH engines right after transcription, so Whisper and Scribe give the same
    caption-ready text and the transcript box shows exactly what will be burned in.
    """
    try:
        return textrules.clean_words(words or [], lang or "en", subtitles.load_rules())
    except Exception as e:
        print(f"[textrules] skipped ({type(e).__name__}: {e})", flush=True)
        return words


class MrtechReq(BaseModel):
    style: dict
    name: str = ""
    clean: bool = False             # True = ONLY their 13 keys (works in their renderer as is)


@app.post("/api/styles/mrtech")
def api_style_mrtech(req: MrtechReq):
    """A caption preset in MRTech's flat caption JSON (+ the extras their format doesn't have yet)."""
    from engine import mrtech
    return mrtech.to_mrtech(req.style, req.name, clean=req.clean)


class TextCleanReq(BaseModel):
    words: List[dict] = []
    orig_words: List[dict] = []
    lang: str = "en"


class SongTextReq(BaseModel):
    words: List[dict] = []
    text: str = ""


@app.post("/api/text/song")
def api_text_song(req: SongTextReq):
    """🎵 Lyrics: the Suno text fixes misheard words (timings stay) and its lines become blocks."""
    from engine import lyrics as LY
    words, fixes, n = LY.apply_song_text(req.words or [], req.text or "")
    return {"words": words, "fixes": fixes, "blocks": n}


class CapFixReq(BaseModel):
    words: List[dict]
    style: dict = {}
    lang: str = "en"
    cuts: Optional[List[float]] = None


@app.post("/api/captions/improve")
def api_captions_improve(req: CapFixReq):
    """✨ 2.24.0: an LLM (WaveSpeed Any LLM, ~$0.01 a block of ~220 words) re-checks the caption / line breaks."""
    import requests as _rq
    from engine import wavespeed, capfix
    if not os.environ.get("WAVESPEED_API_KEY"):
        raise HTTPException(400, "No WaveSpeed key (LLM) — Settings → API keys.")
    style = st.normalize(req.style or {})
    ws = [dict(w, _i=k) for k, w in enumerate(req.words or [])]
    wm = style.get("wrap_mode", "chars")
    if wm == "one":
        raise HTTPException(400, "One word at a time: there are no line breaks to improve.")
    chars = style.get("max_chars_per_line", 15)
    lines = style.get("max_lines", 1 if style.get("force_single_line") else 2)
    evs = subtitles.build_events(ws, style.get("words_per_line", 3) if wm == "words" else chars, "none",
                                 wrap_mode=wm, pause_gap=style.get("sentence_pause", 0.5), max_lines=lines,
                                 lang=(req.lang or "en")[:2], cuts=req.cuts, punctuation=True)
    new, stats = capfix.improve(req.words or [], evs, req.lang or "en",
                                lambda pr, sy: wavespeed.llm(pr, _rq, system=sy, max_tokens=4000, timeout=90),
                                chars=chars, lines=lines)
    stats["cost"] = round(0.01 * stats["requests"], 2)
    return {"words": new, **stats}


class CapTransReq(BaseModel):
    lines: List[str] = []
    langs: List[str] = []


@app.post("/api/text/translate")
def api_text_translate(req: CapTransReq):
    """🌐 Caption lines (one per caption / Kinetic block) → the same lines in each language."""
    import requests as _rq
    from engine import wavespeed, captrans
    if not os.environ.get("WAVESPEED_API_KEY"):
        raise HTTPException(400, "No WaveSpeed key (LLM) — Settings → API keys.")
    lines = [str(x or "") for x in (req.lines or [])][:200]
    out = {}
    for lang in [str(l).lower() for l in (req.langs or [])][:10]:
        try:
            out[lang] = captrans.translate(lines, lang, lambda pr, sy: wavespeed.llm(pr, _rq, system=sy, max_tokens=2500, timeout=90))
        except Exception as e:  # noqa: BLE001
            raise HTTPException(502, f"{lang}: {e}")
    return {"langs": out}


@app.post("/api/text/clean")
def api_text_clean(req: TextCleanReq):
    """The after-transcribe clean-up (numbers → digits, unit swaps) for a transcript made before it."""
    w2 = _clean_transcript(req.words, req.lang)
    o2 = _clean_transcript(req.orig_words, req.lang) if req.orig_words else []
    changed = sum(1 for a in w2 if a not in req.words)
    return {"words": w2, "orig_words": o2, "changed": changed}


class TranscribeClipReq(BaseModel):
    file_id: str
    clip: str = "source.mp4"
    engine: str = "scribe"
    model_size: str = "small"
    language: str = ""
    script: str = ""     # voice-over text from the Jira task, when the clip came from Jira
    trim: Optional[List[float]] = None   # transcribe only the kept part (+1 s each side), not a 6-min master


TX_MARGIN = 1.0


def _save_diar(sdir, clip_name, words):
    """Scribe already said who speaks when (diarize in the transcribe call) → the same cache file
    🗣 Voices and re-voice read, so detecting voices afterwards costs nothing. → True if saved."""
    import json as _json
    dw = [{"start": float(w["start"]), "end": float(w["end"]), "speaker": w["speaker"]}
          for w in (words or []) if w.get("speaker") and "start" in w and "end" in w]
    if not dw:
        return False
    with open(os.path.join(sdir, f"_diar_{os.path.splitext(os.path.basename(clip_name))[0]}.json"), "w") as f:
        _json.dump(dw, f)
    return True


@app.post("/api/transcribe_clip")
def api_transcribe_clip(req: TranscribeClipReq):
    """Transcribe a clip that is ALREADY in the session (uploaded via /api/upload_clip).
    Lets the EDIT batch flow upload each hook once, then caption them all in one session."""
    sdir = _session_dir(req.file_id)
    clip = os.path.basename(req.clip)
    src = os.path.join(sdir, clip)
    if not os.path.exists(src):
        raise HTTPException(404, f"Clip '{clip}' not found in session")
    dur = ffmpeg_utils.get_video_duration(src)
    cover = [0.0, dur]
    audio_src, off = src, 0.0
    tr = req.trim if (req.trim and len(req.trim) == 2) else None
    if tr and (float(tr[0]) > TX_MARGIN or float(tr[1]) < dur - TX_MARGIN):
        # only the trim zone (+ a margin so a word on the edge isn't cut): a 6-min master with a
        # trimmed-off body no longer spends minutes of Whisper / Scribe credits on the tail
        cover = [max(0.0, float(tr[0]) - TX_MARGIN), min(dur, float(tr[1]) + TX_MARGIN)]
        audio_src = os.path.join(sdir, f"_tx_{os.path.splitext(clip)[0]}.wav")
        ffmpeg_utils.run(["ffmpeg", "-y", "-ss", f"{cover[0]:.3f}", "-t", f"{cover[1] - cover[0]:.3f}", "-i", src,
                          "-vn", "-ac", "1", "-ar", "16000", audio_src])
        off = cover[0]
    if PROFILE == "sub":
        req.engine = "scribe"
    try:
        result = transcribe.transcribe(
            audio_src, engine=req.engine, model_size=req.model_size,
            language=req.language or None,
            api_key=os.environ.get("ELEVENLABS_API_KEY"),
        )
    except Exception as e:
        raise HTTPException(500, f"Transcription failed: {e}")
    finally:
        if audio_src != src:
            try:
                os.remove(audio_src)
            except OSError:
                pass
    if off:
        for w in result["words"]:
            w["start"] = round(float(w["start"]) + off, 3)
            w["end"] = round(float(w["end"]) + off, 3)
    has_voices = _save_diar(sdir, clip, result["words"])
    words, fixes = result["words"], []
    if req.script:
        # The recogniser knows WHEN, the task text knows WHAT. Fix only one-for-one
        # mishearings and keep every timing; a localized clip or a re-dubbed line is
        # left untouched by the alignment's own guards.
        words, fixes = jira.align_to_script(words, req.script)
    return {"language": result["language"],
            "words": _clean_transcript(words, result.get("language")),
            "script_fixes": fixes, "cover": [round(cover[0], 3), round(cover[1], 3)], "voices": has_voices}


class PreviewFrameReq(BaseModel):
    style: dict
    words: Optional[List[dict]] = None
    time: float = 0.0
    demo: bool = False   # ◐ 2.37.0: the picture of a Difference preset
    format: str = "9:16"
    dur: float = 0.0   # clip duration, so the last caption "holds" like in the real render
    cap_in: Optional[float] = None    # captions only shown within [cap_in, cap_out]
    cap_out: Optional[float] = None
    lang: str = "en"                  # language for auto-caption stopword rules
    cuts: Optional[List[float]] = None  # scene-cut times → captions don't cross a cut
    titles: Optional[list] = None      # static text overlays, so 'exact' shows them like the render
    regions: Optional[List[dict]] = None  # per-phrase / voice / Body styles — 'exact' = render
    card: Optional[dict] = None        # ▭ card on a background (16:9 / 1:1 from a vertical clip)
    src_w: Optional[int] = None        # the clip's own size — the card geometry needs it
    src_h: Optional[int] = None


def _card_resolve(card, sdir=None):
    """▭ The client's card settings → engine settings: the background file named by the client is
    looked up in this session (an upload) or the Library (an id). Never a path from the request."""
    if not card or not card.get("on"):
        return None
    c = compose.card_cfg(card)
    bg = dict(c["bg"])
    nm = (card.get("bg") or {}).get("name") or ""
    bg["path"] = None
    if nm:
        for base in ([sdir, os.path.join(sdir, "output")] if sdir else []):
            cand = os.path.join(base, os.path.basename(nm))
            if os.path.exists(cand):
                bg["path"] = cand
                break
        if not bg["path"]:
            lp = library.item_path(nm)
            if lp and os.path.exists(lp):
                bg["path"] = lp
    c["bg"] = bg
    if card.get("parts") is not None:   # 2.16: the bodies and packshots have their own look
        c["parts"] = _card_resolve(card["parts"], sdir) or {"on": False}
    return c


@app.get("/api/font_metrics")
def api_font_metrics(font: str = "", size: int = 80):
    """Real Pillow metrics for the live Canvas to match the engine's line layout."""
    f = subtitles.load_font(st.resolve_font(font), max(1, int(size)))
    ascent, descent = f.getmetrics()
    return {"ascent": ascent, "descent": descent, "space": f.getlength(" ")}


@app.post("/api/preview_frame")
def api_preview_frame(req: PreviewFrameReq):
    """Render the EXACT subtitle overlay (Pillow — the real engine) for one moment,
    so the on-screen preview matches the final render pixel-for-pixel."""
    TW, TH = ffmpeg_utils.DIMS.get(req.format, (1080, 1920))
    style = st.normalize(req.style)
    scale = 1.0   # NO per-format scaling — font px absolute, same caption in every format
    # caption window: nothing shown outside [cap_in, cap_out]
    if (req.cap_in is not None and req.time < req.cap_in) or (req.cap_out is not None and req.time >= req.cap_out):
        return Response(status_code=204)
    if req.regions:
        regions = [{"start": float(r.get("start", 0)), "end": r.get("end"),
                    "style": st.normalize(r.get("style") or req.style)} for r in req.regions]
    else:
        regions = [{"start": 0, "end": None, "style": style}]
    if req.card and req.card.get("on") and req.src_w and req.src_h:
        _cc = compose.card_cfg(req.card)
        regions = [dict(r, style=compose.card_style(r["style"], req.format, req.src_w, req.src_h, _cc)) for r in regions]
    tagged = compose.build_timeline(req.words or [], regions, lang=(req.lang or "en"), cuts=req.cuts, fmt=req.format)
    events = [e for e, _ in tagged]
    ev_style = {id(e): s for e, s in tagged}
    # By default do NOT extend the last caption to the clip end — build_events already gives it a
    # readable tail (and trims at a scene cut); extending unconditionally made 'exact' hang the
    # last caption over trailing footage / the packshot. The style switch opts back in.
    if events and req.dur and style.get("hold_last"):
        # +0.2s of slack: the browser's duration can be a hair short of the real file length,
        # so without it the caption could blink off on the very last frames of the preview.
        events[-1]["end"] = max(float(events[-1]["end"]), float(req.dur) + 0.2)
    ev = next((e for e in events if req.time >= e["start"] and req.time < e["end"]), None)
    # titles visible at this moment — 'exact' must show them too, otherwise the preview looks
    # emptier than the render (which does burn them in)
    act_titles = [t for t in (req.titles or [])
                  if t and str(t.get("text", "")).strip()
                  and (t.get("in") is None or req.time >= float(t["in"]))
                  and (t.get("out") is None or req.time <= float(t["out"]))]
    if ev is None and not act_titles:
        return Response(status_code=204)  # nothing on screen at this moment
    import tempfile
    from PIL import Image as _Img
    tmp = tempfile.mktemp(suffix=".png")
    font = st.resolve_font(style.get("font_name"))
    if ev is not None:
        es = ev_style.get(id(ev)) or style   # the style of THIS caption's region
        _bl = blend.mode(es, ev)   # ◐ 2.37.0 Difference: there is no video here, so white letters (a preset's picture: light / dark halves)
        ev, es = blend.prep(ev, es)
        subtitles.render_subtitle_png(ev, tmp, TW, TH, st.resolve_font(es.get("font_name")), es, scale, fx_t=req.time)   # ✦ word effects at this frame
        if _bl:
            with _Img.open(tmp) as _im:
                _im.load()
            blend.flat(_im, demo=req.demo).save(tmp)
    else:
        _Img.new("RGBA", (TW, TH), (0, 0, 0, 0)).save(tmp)
    if act_titles:                                   # composite each title over the caption layer
        base = _Img.open(tmp).convert("RGBA")
        for _i, t in enumerate(act_titles):
            tp = tempfile.mktemp(suffix=".png")
            subtitles.render_headline_png(t["text"], tp, TW, TH, st.resolve_font(t.get("font_name")), t)
            layer = _Img.open(tp).convert("RGBA")
            _m = t.get("motion") or {}
            if _m.get("in") or _m.get("out"):   # 🎬 2.19: a moving title at this very moment, as the render draws it
                parts = subtitles.title_parts(t["text"], TW, TH, st.resolve_font(t.get("font_name")), t)
                S = subtitles.title_motion(t, req.time, float(req.dur or 1e9), len(parts), TH)
                if S:
                    base.alpha_composite(subtitles.title_frame(parts, S, TW, TH))
                continue
            # same alpha fade the render applies, so 'exact' agrees during the fade too
            fade = float(t.get("fade", 0) or 0)
            if fade > 0.01:
                lo = float(t["in"]) if t.get("in") is not None else 0.0
                hi = float(t["out"]) if t.get("out") is not None else (float(req.dur) or 1e9)
                d = min(fade, max(0.05, (hi - lo) / 2.0))
                a = 1.0
                if req.time < lo + d:
                    a = max(0.0, (req.time - lo) / d)
                elif hi < 1e8 and req.time > hi - d:
                    a = max(0.0, (hi - req.time) / d)
                if a < 1.0:
                    alpha = layer.getchannel("A").point(lambda v, _a=a: int(v * _a))
                    layer.putalpha(alpha)
            base.alpha_composite(layer)
            os.remove(tp)
        base.save(tmp)
    with open(tmp, "rb") as f:
        data = f.read()
    os.remove(tmp)
    return Response(content=data, media_type="image/png")


class LayoutReq(BaseModel):
    words: list = []                              # word dicts (with optional brk="soft")
    regions: Optional[list] = None                # [{"start","end","style"}]; else single base_style region
    base_style: Optional[dict] = None
    cuts: Optional[List[float]] = None
    lang: str = "en"
    duration: float = 0.0                         # clip length — needed for "hold last caption to end"
    fmt: Optional[str] = None                     # 9:16 / 1:1 / 16:9 — kinetic blocks use the whole frame width


@app.post("/api/layout")
def api_layout(req: LayoutReq):
    """SINGLE SOURCE OF TRUTH for caption layout. The browser preview calls this to get the
    exact same event/line chunking the final render uses (build_timeline → build_events), so
    what you see == what you get. The preview only DRAWS these events; it no longer computes
    its own chunking. Styling stays client-side (colors/stroke/shadow/animation)."""
    base = st.normalize(req.base_style or {})
    if req.regions:
        regions = [{"start": float(r.get("start", 0)), "end": r.get("end"),
                    "style": st.normalize(r.get("style") or (req.base_style or {}))} for r in req.regions]
    else:
        regions = [{"start": 0, "end": None, "style": base}]
    tagged = compose.build_timeline(req.words or [], regions, lang=(req.lang or "en"), cuts=req.cuts, fmt=req.fmt)
    # mirror the render's "hold last caption to end" so the preview shows the same thing
    if tagged and req.duration and base.get("hold_last"):
        tagged[-1][0]["end"] = max(float(tagged[-1][0]["end"]), float(req.duration) + 0.2)
    events = []
    for e, _s in tagged:
        events.append({
            "start": e["start"], "end": e["end"],
            "active": e.get("active_word_index", 0), "manual": bool(e.get("manual", False)),
            "lines": [[{"text": w.get("text", ""), "start": w.get("start", 0), "end": w.get("end", 0),
                        "accent": (w.get("accent") or False), "paint": w.get("paint") or None,
                        **({"otext": w["otext"]} if w.get("otext") else {}),   # 2.21: the word as typed (accent case Aa)
                        **{k_: w[k_] for k_ in ("fx", "fx2", "fxa", "fxs", "fxf", "fxo", "fxc") if w.get(k_) is not None}}   # ✦ word effect (+ 2.22.7 marker colour)
                       for w in line] for line in e.get("lines", [])],
            **({"lyric": e["lyric"]} if e.get("lyric") else {}),
            **({"side": e["side"]} if e.get("side") else {}),
            **({"soft": True} if e.get("soft_out") else {}),   # ✂ 2.36.0
            **({"chat": e["chat"]} if e.get("chat") else {}),   # 💬 2.34.0
            **({"title": e["title"]} if e.get("title") else {}),
            **({"cap_end": e["cap_end"]} if e.get("cap_end") else {}),   # ◯ 2.32.0
            **({"afit": e["afit"]} if e.get("afit") else {}),     # 2.24.4: this caption's word-animation length
            **({"fonts": e["fonts"]} if e.get("fonts") else {}),   # 🔤 2.22.14: fonts swapped for the letters of the text (= the render)   # ▤ 2.20: a caption marked as a title
        })
    return {"events": events}


class SrtReq(LayoutReq):
    trim: Optional[List[float]] = None      # same [in,out] the render applies, so timings match
    cap_in: Optional[float] = None
    cap_out: Optional[float] = None
    match_case: bool = False                # True = write it in the style's case (as on screen)


@app.post("/api/srt")
def api_srt(req: SrtReq):
    """An .srt built from the SAME layout the render burns in.

    It goes through build_timeline (one layout engine) and applies the same trim / caption
    window, so the file's chunking, line breaks and timings match the picture exactly.
    """
    if not req.words:
        raise HTTPException(400, "No words — transcribe first.")
    base = st.normalize(req.base_style or {})
    words = req.words
    trim = req.trim if (req.trim and len(req.trim) == 2) else None
    if req.regions:
        regions = [{"start": float(r.get("start", 0)), "end": r.get("end"),
                    "style": st.normalize(r.get("style") or (req.base_style or {}))} for r in req.regions]
    else:
        regions = [{"start": 0, "end": None, "style": base}]
    cuts = req.cuts
    tagged = compose.build_timeline(words or [], regions, lang=(req.lang or "en"), cuts=cuts)
    tagged = compose.clip_caption_window(tagged, req.cap_in, req.cap_out)
    if trim:   # the same layout the render burns: full clip first, then onto the trim
        tagged = compose.trim_tagged(tagged, float(trim[0]), float(trim[1]))
    if tagged and req.duration and base.get("hold_last"):
        tagged[-1][0]["end"] = max(float(tagged[-1][0]["end"]), float(req.duration))
    # match_case=True → exactly as on screen (usually ALL CAPS); default → the transcript's
    # natural case, which is what platforms and translators actually want in a .srt
    srt = subtitles.to_srt(tagged,
                           case=(base.get("text_case") if req.match_case else None),
                           orig_words=(None if req.match_case else words))
    return {"srt": srt, "cues": srt.count("-->")}


class RenderReq(BaseModel):
    file_id: str
    regions: list                  # [{"start","end","style"}]
    words: Optional[List[dict]] = None  # edited word timecodes; falls back to stored transcription
    formats: list = ["9:16"]
    smart_trim: bool = False
    use_body: bool = False          # use body files placed in the session dir / project root
    clip: str = "source.mp4"        # which clip in the session to caption (e.g. dub_es.mp4)
    trim: Optional[list] = None     # [start, end] seconds — same trim the Compose board applies
    cuts: Optional[List[float]] = None  # scene cuts → captions clipped at cuts
    headline: Optional[dict] = None     # static TEXT overlay {text,size,color,y,in,out,...} — localizable per language
    suffix: str = ""                    # 🌐 a caption language («es») → its own output file, never over the EN one
    card: Optional[dict] = None         # ▭ card on a background (a vertical clip in 16:9 / 1:1)
    alpha: bool = False                 # 🎞 captions only on a transparent frame + the sound → ProRes 4444 .mov


@app.post("/api/render")
def api_render(req: RenderReq):
    sdir = _session_dir(req.file_id)
    clip = os.path.basename(req.clip)  # prevent path traversal
    src = os.path.join(sdir, clip)
    if not os.path.exists(src):
        raise HTTPException(404, f"Clip '{clip}' not found in session")
    out_dir = os.path.join(sdir, "output")
    stem = os.path.splitext(clip)[0]
    out_prefix = "caption" if stem == "source" else stem  # e.g. dub_es -> 9x16_dub_es.mp4
    _sfx = re.sub(r"[^A-Za-z0-9_-]+", "", req.suffix or "")[:12]
    if _sfx:
        out_prefix = f"{out_prefix}_{_sfx}"   # each language its own file (they used to overwrite each other)

    # locate body clips (optional): per-format body_<fmt>.mp4 then body.mp4
    bodies, default_body = {}, None
    if req.use_body:
        for fmt in req.formats:
            tag = {"16:9": "16x9", "1:1": "1x1", "9:16": "9x16"}[fmt]
            for base in (sdir, ROOT):
                p = os.path.join(base, f"body_{tag}.mp4")
                if os.path.exists(p):
                    bodies[fmt] = p
                    break
        for base in (sdir, ROOT):
            p = os.path.join(base, "body.mp4")
            if os.path.exists(p):
                default_body = p
                break

    # real words for the timeline: prefer edited words from the request, else stored
    words = req.words
    if words is None:
        words_path = os.path.join(sdir, "words.json")
        if os.path.exists(words_path):
            import json
            words = json.load(open(words_path))

    # apply trim (cut clip + re-base caption timecodes) — identical to the Compose board
    if req.trim and len(req.trim) == 2:
        import tempfile
        tdir = tempfile.mkdtemp(prefix="cs_rtrim_", dir=sdir)
        trimmed = os.path.join(tdir, "trimmed.mp4")
        compose.trim_clip(src, req.trim[0], req.trim[1], trimmed)
        src = trimmed   # words / regions / cuts / titles stay in clip time — render() moves the layout

    import time as _t
    _t0 = _t.time()
    try:
        outputs = compose.render(
            src, words or [], req.regions, req.formats, out_dir,
            bodies=bodies, default_body=default_body, smart_trim=req.smart_trim,
            out_prefix=out_prefix, cuts=req.cuts, headline=req.headline,
            trim=((float(req.trim[0]), float(req.trim[1])) if (req.trim and len(req.trim) == 2) else None),
            card=_card_resolve(req.card, sdir), alpha=bool(req.alpha),
        )
    except Exception as e:
        raise HTTPException(500, f"Render failed: {e}")
    try:   # durable timing record (see ~/.assembler/timings.csv)
        _dur = ffmpeg_utils.get_video_duration(src) or 0
        _rt = (_t.time() - _t0) / _dur if _dur else 0
        _log_timing("render", _t.time() - _t0,
                    f"clip={clip} fmts={'+'.join(req.formats)} vid_s={_dur:.1f} realtime_x={_rt:.2f} words={len(words or [])}")
    except Exception:
        pass

    return {"outputs": [
        {"format": req.formats[i], "url": f"/download/{req.file_id}/{os.path.basename(p)}",
         "name": os.path.basename(p)}
        for i, p in enumerate(outputs)
    ]}


@app.get("/api/stats")
def api_stats():
    """Aggregate of ~/.assembler/timings.csv — today / last 7 days / all time.

    Per operation: how many times it ran and how long it took (total + median), plus the
    assembly cache hit rate and an estimate of the encoding time the cache avoided.
    """
    import csv as _csv
    import datetime as _dt
    import re as _re
    p = os.path.join(_ASSEMBLER_HOME, "timings.csv")
    empty = {"today": {}, "week": {}, "all": {}, "rows": 0, "file": p}
    if not os.path.exists(p):
        return empty
    now = _dt.datetime.now()
    today0 = now.replace(hour=0, minute=0, second=0, microsecond=0)
    week0 = now - _dt.timedelta(days=7)
    buckets = {"today": {}, "week": {}, "all": {}}
    joined_seconds = 0.0
    fast = reenc = 0
    bake_rt = []          # measured encode cost (seconds of compute per second of video)
    rows = 0
    try:
        with open(p, newline="", encoding="utf-8") as fh:
            for r in _csv.DictReader(fh):
                try:
                    when = _dt.datetime.fromisoformat(r.get("timestamp", ""))
                except Exception:
                    continue
                op = (r.get("op") or "?").strip()
                try:
                    secs = float(r.get("seconds") or 0)
                except Exception:
                    continue
                rows += 1
                notes = r.get("notes") or ""
                kv = dict(_re.findall(r"([a-z_]+)=([^\s]+)", notes))
                if op == "batch":
                    fast += int(float(kv.get("fast_joins", 0) or 0)) if "fast_joins" in kv else 0
                    reenc += int(float(kv.get("reencoded_joins", 0) or 0)) if "reencoded_joins" in kv else 0
                    try:
                        joined_seconds += float(kv.get("out_s_total", 0) or 0)
                    except Exception:
                        pass
                if op == "render":
                    try:
                        rt = float(kv.get("realtime_x", 0) or 0)
                        if rt > 0:
                            bake_rt.append(rt)
                    except Exception:
                        pass
                for name, since in (("today", today0), ("week", week0), ("all", None)):
                    if since is None or when >= since:
                        b = buckets[name].setdefault(op, {"count": 0, "total": 0.0, "samples": []})
                        b["count"] += 1
                        b["total"] += secs
                        b["samples"].append(secs)
    except Exception:
        return empty

    def finish(b):
        out = {}
        for op, v in b.items():
            s = sorted(v["samples"])
            out[op] = {"count": v["count"], "total_seconds": round(v["total"], 1),
                       "median_seconds": round(s[len(s) // 2], 2) if s else 0}
        return out

    med_rt = sorted(bake_rt)[len(bake_rt) // 2] if bake_rt else 0
    total_joins = fast + reenc
    return {"today": finish(buckets["today"]), "week": finish(buckets["week"]),
            "all": finish(buckets["all"]), "rows": rows, "file": p,
            "cache": {"fast_joins": fast, "reencoded_joins": reenc,
                      "hit_rate_pct": round(100.0 * fast / total_joins, 1) if total_joins else None,
                      # estimate: those joined seconds would have been re-encoded at this machine's
                      # own measured encode speed (median realtime factor from real renders)
                      "encoding_avoided_seconds": round(joined_seconds * med_rt, 1) if med_rt else None,
                      "encode_realtime_factor": round(med_rt, 3) if med_rt else None}}


@app.get("/api/cache")
def api_cache_info():
    """Size of the normalized-clip cache (what makes repeat assembles fast)."""
    d = compose._cache_dir()
    n = tot = 0
    for f in os.listdir(d) if os.path.isdir(d) else []:
        p = os.path.join(d, f)
        if os.path.isfile(p):
            n += 1
            tot += os.path.getsize(p)
    return {"dir": d, "files": n, "mb": round(tot / 1e6, 1)}


@app.post("/api/cache/clear")
def api_cache_clear():
    """Wipe the cache. Safe: clips are simply normalized again on the next assemble."""
    d = compose._cache_dir()
    freed = n = 0
    for f in os.listdir(d) if os.path.isdir(d) else []:
        p = os.path.join(d, f)
        try:
            if os.path.isfile(p):
                sz = os.path.getsize(p)
                os.remove(p)
                freed += sz
                n += 1
        except Exception:
            pass
    _log_timing("cache_clear", 0, f"removed={n} freed_mb={round(freed/1e6,1)}")
    return {"removed": n, "freed_mb": round(freed / 1e6, 1), "dir": d}


@app.get("/api/clip_info")
def api_clip_info(file_id: str, clip: str = "source.mp4"):
    """Real stream params of a session clip — the UI needs the TRUE fps to snap the trim
    handles to whole frames (a 24 fps source on a 30 fps grid is off by up to a frame)."""
    sdir = _session_dir(file_id)
    src = os.path.join(sdir, os.path.basename(clip))
    if not os.path.exists(src):
        raise HTTPException(404, f"Clip '{clip}' not found in session")
    p = compose._stream_params(src) or (None,) * 8
    try:
        dur = ffmpeg_utils.get_video_duration(src) or 0.0
    except Exception:
        dur = 0.0
    return {"width": p[0], "height": p[1], "fps": p[2] or 30.0, "vcodec": p[3],
            "acodec": p[5], "sample_rate": p[6], "channels": p[7],
            "duration": round(float(dur), 3)}


class NormalizeReq(BaseModel):
    file_id: str
    clip: str = "source.mp4"
    format: str = "9:16"
    trim: Optional[List[float]] = None    # [in, out] seconds — cut FIRST, then conform


@app.post("/api/normalize")
def api_normalize(req: NormalizeReq):
    """Prepare a 'wild' clip for assembly — no captions, just conform it to the project's
    render parameters (size / 30fps / h264 yuv420p / aac 44.1k stereo).

    Why: clips straight out of Kling / Freepik / Higgsfield can be 720p, 24fps, odd audio.
    Normalizing once means the board can join them with STREAM COPY (fast, no quality loss)
    instead of re-encoding everything. Cached, so re-running is instant.
    """
    import time as _t
    sdir = _session_dir(req.file_id)
    src = os.path.join(sdir, os.path.basename(req.clip))
    if not os.path.exists(src):
        raise HTTPException(404, f"Clip '{req.clip}' not found in session")
    out_dir = os.path.join(sdir, "output")
    os.makedirs(out_dir, exist_ok=True)
    t0 = _t.time()
    stem = os.path.splitext(os.path.basename(src))[0]
    cut = None
    # Trim FIRST when asked, so "Normalize" delivers the actual body part you cut on the bar
    # (before this, trim was only applied during the final assemble, and a trimmed body could
    # not be handed over as a ready clip / library item). The cut file gets a deterministic
    # name so normalize_clip's content cache still works on repeat runs.
    if req.trim and len(req.trim) == 2:
        t_in, t_out = float(req.trim[0]), float(req.trim[1])
        if t_out - t_in > 0.05:
            cut = os.path.join(out_dir, f"{stem}_cut_{int(t_in * 1000)}_{int(t_out * 1000)}.mp4")
            if not (os.path.exists(cut) and os.path.getsize(cut) > 1000):
                try:
                    compose.trim_clip(src, t_in, t_out, cut)
                except Exception as e:
                    raise HTTPException(500, f"Trim failed: {e}")
            stem = f"{stem}_cut"
    try:
        norm = compose.normalize_clip(cut or src, req.format)
    except Exception as e:
        raise HTTPException(500, f"Normalize failed: {e}")
    name = f"{stem}_norm.mp4"
    dst = os.path.join(out_dir, name)
    if os.path.abspath(norm) != os.path.abspath(dst):
        shutil.copyfile(norm, dst)
    el = _t.time() - t0
    already = (os.path.abspath(norm) == os.path.abspath(cut or src))   # already matched the target
    _log_timing("normalize", el,
                f"clip={os.path.basename(src)} fmt={req.format} already_ok={already} trimmed={bool(cut)}")
    return {"name": name, "url": f"/download/{req.file_id}/{name}",
            "seconds": round(el, 2), "already_conformed": already,
            "size_mb": round(os.path.getsize(dst) / 1e6, 2) if os.path.exists(dst) else 0}


class BenchReq(BaseModel):
    file_id: str
    clip: str = "source.mp4"
    repeat: int = 2
    concurrency: int = 1     # 1 = sequential; >1 renders that many copies at once


@app.post("/api/benchmark")
def api_benchmark(req: BenchReq):
    """Measure this machine's render speed on a REAL clip from the session.

    Returns the two numbers used to size render capacity:
      realtime_factor  — render seconds per second of video (lower = faster)
      clips_per_min    — throughput at the requested concurrency
    Also appends to ~/.assembler/timings.csv so results accumulate per machine.
    """
    import time as _t
    import concurrent.futures as _cf
    sdir = _session_dir(req.file_id)
    src = os.path.join(sdir, os.path.basename(req.clip))
    if not os.path.exists(src):
        raise HTTPException(404, f"Clip '{req.clip}' not found in session")
    dur = ffmpeg_utils.get_video_duration(src) or 0
    if dur <= 0:
        raise HTTPException(400, "Could not read clip duration")
    # A realistic, machine-independent caption load derived from the clip length.
    n_words = max(1, int(dur * 2.2))
    slot = dur / n_words
    sample = ["THIS", "IS", "YOUR", "BODY", "AFTER", "REGULAR", "WALKING", "AND", "IT", "WORKS"]
    words = [{"word": sample[i % len(sample)], "start": round(i * slot, 3),
              "end": round((i + 1) * slot, 3)} for i in range(n_words)]
    style = st.normalize({"font_size": 90, "max_chars_per_line": 16, "max_lines": 2,
                          "stroke_on": True, "stroke_outer": {"width": 8, "color": [0, 0, 0, 255]},
                          "karaoke": {"enabled": True}})

    def one():
        work = tempfile.mkdtemp(prefix="cs_bench_", dir=WORK_ROOT)
        out = os.path.join(work, "b.mp4")
        t0 = _t.time()
        compose.caption_clip(src, words, style, "9:16", out, work)
        el = _t.time() - t0
        try:
            shutil.rmtree(work, ignore_errors=True)
        except Exception:
            pass
        return el

    reps = max(1, min(5, int(req.repeat)))
    conc = max(1, min(8, int(req.concurrency)))
    if QUEUE.active():
        raise HTTPException(409, "Renders are running: measure when the queue is empty")
    t_all = _t.time()
    times = []
    if conc == 1:
        for _ in range(reps):
            times.append(one())
    else:
        with _cf.ThreadPoolExecutor(max_workers=conc) as ex:   # ffmpeg runs as a subprocess
            times = list(ex.map(lambda _i: one(), range(reps * conc)))
    wall = _t.time() - t_all
    times.sort()
    med = times[len(times) // 2]
    jobs = len(times)
    res = {"clip": os.path.basename(src), "video_seconds": round(dur, 2),
           "runs": jobs, "concurrency": conc,
           "median_render_seconds": round(med, 2),
           "realtime_factor": round(med / dur, 3),
           "wall_seconds": round(wall, 2),
           "clips_per_min": round(jobs / (wall / 60), 1),
           "encoder": ffmpeg_utils.video_encoder(),
           "cores": os.cpu_count(), "machine": machine_id()}
    _log_timing("benchmark", wall,
                f"clip={res['clip']} vid_s={res['video_seconds']} runs={jobs} conc={conc} "
                f"median_s={res['median_render_seconds']} realtime_x={res['realtime_factor']} "
                f"clips_per_min={res['clips_per_min']} cores={res['cores']}")
    return res


class DubReq(BaseModel):
    file_id: str
    target_langs: List[str]
    source_lang: str = "en"
    transcribe_engine: str = "scribe"
    model_size: str = "small"
    provider: str = "elevenlabs"  # elevenlabs (voice dub) | heygen (lip-sync)
    clip: str = "source.mp4"      # which session clip to localize (a pack hook, e.g. 1_hook.mp4)


@app.post("/api/dub")
def api_dub(req: DubReq):
    """Stage 1: dub the chosen clip into each language and re-transcribe it.

    Returns clean (caption-free) dubbed clips + editable transcripts. Captioning is
    done afterwards via /api/render with clip="dub_<...>_<lang>.mp4" and the (edited) words.
    """
    sdir = _session_dir(req.file_id)
    clip = os.path.basename(req.clip)
    src = os.path.join(sdir, clip)
    if not os.path.exists(src):
        raise HTTPException(404, f"Clip '{clip}' missing in session")
    # unique output prefix per source clip so multiple hooks' dubs never collide
    stem = os.path.splitext(clip)[0]
    prefix = "" if clip == "source.mp4" else (stem + "_")
    try:
        results, errors = localize.dub_and_transcribe(
            src, req.target_langs, sdir,
            source_lang=req.source_lang, api_key=os.environ.get("ELEVENLABS_API_KEY"),
            transcribe_engine=req.transcribe_engine, model_size=req.model_size,
            provider=req.provider,
            provider_key=({"heygen": os.environ.get("HEYGEN_API_KEY"),
                           "synclab": os.environ.get("SYNCLAB_API_KEY")}
                          .get(req.provider) or os.environ.get("ELEVENLABS_API_KEY")),
            name_prefix=prefix,
        )
    except Exception as e:
        raise HTTPException(500, f"Dub failed: {e}")

    import json
    for r in results:
        with open(os.path.join(sdir, f"words_{r['lang']}.json"), "w", encoding="utf-8") as wf:
            json.dump(r["words"], wf)
        r["url"] = f"/clip/{req.file_id}/{r['clip']}"  # download the caption-free clip
    return {"results": results, "errors": errors}


# ----- Library (reusable body parts) -----


@app.get("/api/library")
def api_library(format: str = "", lang: str = ""):
    ok = library.dir_ok()
    return {"items": library.list_items(fmt=format or None, lang=lang or None),
            "dir": library.LIBRARY_DIR, "dir_ok": ok}


class AddLibraryReq(BaseModel):
    file_id: str
    name: str
    lang: str = ""
    format: str = "9:16"
    output_name: str  # a file in the session's output/ dir (a rendered clip)
    kind: str = "body"  # body | packshot


@app.post("/api/library/add")
def api_library_add(req: AddLibraryReq):
    sdir = _session_dir(req.file_id)
    src = os.path.join(sdir, "output", os.path.basename(req.output_name))
    if not os.path.exists(src):
        raise HTTPException(404, "Rendered clip not found in session")
    item = library.add_item(src, req.name, req.lang, req.format, kind=req.kind)
    return {"item": item, "items": library.list_items()}


@app.post("/api/library/upload")
async def api_library_upload(file: UploadFile = File(...), name: str = Form(...),
                             lang: str = Form(""), format: str = Form("9:16"),
                             kind: str = Form("body")):
    ext = os.path.splitext(file.filename or "")[1].lower() or ".mp4"
    tmp = os.path.join(WORK_ROOT, f"_up_{uuid.uuid4().hex[:8]}{ext}")
    with open(tmp, "wb") as out:
        shutil.copyfileobj(file.file, out)
    try:
        item = library.add_item(tmp, name, lang, format, kind=kind)
    finally:
        if os.path.exists(tmp):
            os.remove(tmp)
    return {"item": item, "items": library.list_items()}


@app.post("/api/library/delete")
def api_library_delete(body: dict):
    return {"deleted": library.delete_item(body.get("id", "")), "items": library.list_items()}


@app.get("/library/{name}")
def library_file(name: str):
    p = os.path.join(library.LIBRARY_DIR, os.path.basename(name))
    if not os.path.exists(p):
        raise HTTPException(404, "Library file not found")
    return FileResponse(p, media_type="video/mp4", filename=name)


# ----- Assemble (hook render + library body) -----


def _dictate(wav):
    """Best available path: Scribe hears it (good Ukrainian) → WaveSpeed LLM writes clean English.
    Falls back step by step to local Whisper translate (offline, weaker)."""
    import requests as _rq
    from engine import wavespeed
    src = None
    if os.environ.get("ELEVENLABS_API_KEY"):
        try:
            src = transcribe.scribe_text(wav)
        except Exception as e:  # noqa: BLE001
            print(f"[dictate] Scribe failed, falling back to Whisper: {e}", flush=True)
    if src and src["text"]:
        if src["language"] == "en" and len(src["text"]) < 400:
            return {"text": src["text"], "language": "en", "original": src["text"], "via": "scribe"}
        if os.environ.get("WAVESPEED_API_KEY"):
            try:
                en = wavespeed.llm(src["text"], _rq, system=transcribe.DICTATE_SYSTEM)
                if en:
                    return {"text": en, "language": src["language"], "original": src["text"], "via": "scribe+llm"}
            except Exception as e:  # noqa: BLE001
                print(f"[dictate] LLM failed, falling back to Whisper translate: {e}", flush=True)
    if not transcribe.whisper_available():
        if src and src["text"]:   # no offline fallback any more → give the heard text as is
            return {"text": src["text"], "language": src["language"], "original": src["text"], "via": "scribe"}
        raise HTTPException(400, "Dictation needs an ElevenLabs key (Scribe) — add it in ⚙ Settings.")
    r = transcribe.dictate_english(wav)
    r["via"] = "whisper"
    if src and src["text"]:
        r["original"] = src["text"]
    return r


@app.post("/api/dictate")
async def dictate(file: UploadFile = File(...)):
    """🎙 A recorded voice note (any language) → English prompt text (Scribe + LLM; Whisper only if installed)."""
    import time as _t
    d = tempfile.mkdtemp(prefix="dictate_")
    raw = os.path.join(d, "in" + (os.path.splitext(file.filename or "")[1] or ".webm"))
    wav = os.path.join(d, "in.wav")
    try:
        with open(raw, "wb") as out:
            shutil.copyfileobj(file.file, out)
        ffmpeg_utils.run(["ffmpeg", "-y", "-i", raw, "-vn", "-ac", "1", "-ar", "16000", wav])
        t0 = _t.time()
        r = _dictate(wav)
        _log_timing("dictate", _t.time() - t0, r.get("language", "") + " " + r.get("via", ""))
        if not r["text"]:
            raise HTTPException(400, "Didn’t catch any words — try again, closer to the microphone.")
        return r
    except HTTPException:
        raise
    except Exception as e:  # noqa: BLE001
        raise HTTPException(500, f"Dictation failed: {e}")
    finally:
        shutil.rmtree(d, ignore_errors=True)


@app.post("/api/audio_as_video")
async def audio_as_video(file: UploadFile = File(...)):
    """🎵 A music / voice file (WAV, MP3, M4A…) → a 9:16 black-frame MP4 with that sound, so it opens
    like any clip (transcribe, captions, export). Before, an audio file in the video slot squashed the UI."""
    import subprocess as _sp, tempfile
    from fastapi.responses import FileResponse
    from starlette.background import BackgroundTask
    tmp = tempfile.mkdtemp(prefix="asm_audio_")
    name = os.path.basename(file.filename or "audio.wav")
    src = os.path.join(tmp, "in" + (os.path.splitext(name)[1].lower() or ".wav"))
    with open(src, "wb") as out:
        shutil.copyfileobj(file.file, out)
    dst = os.path.join(tmp, os.path.splitext(name)[0] + ".mp4")
    r = _sp.run(["ffmpeg", "-nostdin", "-v", "error", "-y", "-f", "lavfi", "-i", "color=c=black:s=1080x1920:r=30",
                 "-i", src, "-map", "0:v:0", "-map", "1:a:0", "-shortest", "-c:v", "libx264", "-preset", "ultrafast",
                 "-tune", "stillimage", "-pix_fmt", "yuv420p", "-c:a", "aac", "-b:a", "192k", "-ar", "48000",
                 "-movflags", "+faststart", dst], capture_output=True, text=True, timeout=600)
    if r.returncode != 0 or not os.path.exists(dst):
        shutil.rmtree(tmp, ignore_errors=True)
        raise HTTPException(400, "Couldn’t read this audio file: " + (r.stderr or "")[-200:])
    return FileResponse(dst, media_type="video/mp4", filename=os.path.basename(dst),
                        background=BackgroundTask(shutil.rmtree, tmp, ignore_errors=True))


class ClipAsVideoReq(BaseModel):
    file_id: str
    clip: str


@app.post("/api/clip_as_video")
def clip_as_video(req: ClipAsVideoReq):
    """🎵 2.2.31 · a clip in the session that is only sound (a WAV / MP3 from an older project, before
    2.2.26 wrapped them) → a black 9:16 MP4 with that sound next to it, so it opens, takes captions and
    renders like any clip. The original file stays."""
    import subprocess as _sp
    sdir = _session_dir(req.file_id)
    src = os.path.join(sdir, os.path.basename(req.clip or ""))
    if not req.clip or not os.path.exists(src):
        raise HTTPException(404, "Clip not found")
    stem = os.path.splitext(os.path.basename(src))[0]
    name = stem + ".mp4"
    if os.path.abspath(os.path.join(sdir, name)) == os.path.abspath(src):
        name = stem + "_video.mp4"
    dst = os.path.join(sdir, name)
    if not os.path.exists(dst):
        r = _sp.run(["ffmpeg", "-nostdin", "-v", "error", "-y", "-f", "lavfi", "-i", "color=c=black:s=1080x1920:r=30",
                     "-i", src, "-map", "0:v:0", "-map", "1:a:0", "-shortest", "-c:v", "libx264", "-preset", "ultrafast",
                     "-tune", "stillimage", "-pix_fmt", "yuv420p", "-c:a", "aac", "-b:a", "192k", "-ar", "48000",
                     "-movflags", "+faststart", dst], capture_output=True, text=True, timeout=600)
        if r.returncode != 0 or not os.path.exists(dst):
            raise HTTPException(400, "Couldn’t read the sound of this clip: " + (r.stderr or "")[-200:])
    return {"clip": name, "url": f"/clip/{req.file_id}/{name}"}


@app.post("/api/upload_clip")
async def upload_clip(file: UploadFile = File(...), file_id: str = Form("")):
    """Upload a ready clip (e.g. an external hook) into a session for the batch board.
    Creates a session on the fly if none is given, so batch works without transcribing."""
    if not _fid_ok(file_id) or not os.path.isdir(os.path.join(WORK_ROOT, file_id)):
        file_id = uuid.uuid4().hex[:12]
    sdir = os.path.join(WORK_ROOT, file_id)
    os.makedirs(os.path.join(sdir, "output"), exist_ok=True)
    name = os.path.basename(file.filename or "clip.mp4")
    with open(os.path.join(sdir, name), "wb") as out:
        shutil.copyfileobj(file.file, out)
    return {"file_id": file_id, "name": name}


# ----- ☰ Rows · Inbox folder (2.2.1): new videos in a folder you choose show up on the board ----
_VID_EXT = (".mp4", ".mov", ".m4v")


@app.get("/api/inbox")
def inbox_list(dir: str = "", limit: int = 40):
    """Video files in the inbox folder (newest first) — where generations land (Downloads, a Higgsfield
    or WaveSpeed export folder…). Read-only listing; nothing is moved or deleted."""
    d = os.path.expanduser(dir or "")
    if not d or not os.path.isdir(d):
        raise HTTPException(404, "Inbox folder not found")
    items = []
    with os.scandir(d) as it:
        for e in it:
            if e.is_file() and e.name.lower().endswith(_VID_EXT) and not e.name.startswith("."):
                try:
                    stt = e.stat()
                except OSError:
                    continue
                items.append({"name": e.name, "path": e.path, "mtime": int(stt.st_mtime), "mb": round(stt.st_size / 1e6, 1)})
    items.sort(key=lambda x: -x["mtime"])
    return {"dir": d, "items": items[:max(1, min(200, limit))]}


class InboxImportReq(BaseModel):
    file_id: str = ""
    path: str


@app.post("/api/inbox/import")
def inbox_import(req: InboxImportReq):
    """Copy one inbox video into the session (the original stays where it is) → a new hook / row."""
    p = os.path.expanduser(req.path or "")
    if not p.lower().endswith(_VID_EXT) or not os.path.isfile(p):
        raise HTTPException(404, "Video not found")
    fid = req.file_id
    if not _fid_ok(fid) or not os.path.isdir(os.path.join(WORK_ROOT, fid)):
        fid = uuid.uuid4().hex[:12]
    sdir = os.path.join(WORK_ROOT, fid)
    os.makedirs(os.path.join(sdir, "output"), exist_ok=True)
    name = os.path.basename(p)
    dst = os.path.join(sdir, name)
    if os.path.exists(dst) and os.path.getsize(dst) != os.path.getsize(p):
        stem, ext = os.path.splitext(name)
        k = 2
        while os.path.exists(os.path.join(sdir, f"{stem}_{k}{ext}")):
            k += 1
        name = f"{stem}_{k}{ext}"
        dst = os.path.join(sdir, name)
    if not os.path.exists(dst):
        shutil.copyfile(p, dst)
    return {"file_id": fid, "name": name}


@app.get("/api/download_locs/{file_id}")
def download_locs(file_id: str):
    """Backup zip of every localized (caption-free) clip + its transcript in the session,
    so a session crash never means re-paying HeyGen/ElevenLabs to regenerate them."""
    sdir = _session_dir(file_id)
    import glob as _glob, zipfile as _zip
    clips = sorted(_glob.glob(os.path.join(sdir, "dub_*.mp4")))
    if not clips:
        raise HTTPException(404, "No localized clips in this session yet")
    zpath = os.path.join(sdir, "assembler_localized.zip")
    with _zip.ZipFile(zpath, "w", _zip.ZIP_STORED) as z:
        for f in clips:
            z.write(f, os.path.basename(f))
        for j in sorted(_glob.glob(os.path.join(sdir, "words_*.json"))):   # transcripts too (cheap, enables full restore)
            z.write(j, os.path.basename(j))
    return FileResponse(zpath, filename="assembler_localized.zip", media_type="application/zip")


class PosterReq(BaseModel):
    file_id: str
    shots: List[dict]   # [{"file": "batch_x.mp4", "t": 1.2}]  t = seconds (e.g. when the first caption appears)


def _render_poster(out_dir, fname, t):
    """One poster frame: PNG in ORIGINAL resolution; if >1 MB shrink the palette, never the size."""
    import subprocess
    f = os.path.join(out_dir, os.path.basename(fname))
    if not os.path.exists(f):
        return None
    png = os.path.join(out_dir, os.path.splitext(os.path.basename(f))[0] + ".png")
    subprocess.run([ffmpeg_utils.FFMPEG, "-y", "-ss", f"{max(0.1, float(t))}", "-i", f,
                    "-frames:v", "1", "-compression_level", "100", png],
                   stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
    if os.path.exists(png) and os.path.getsize(png) > 1_000_000:
        try:
            from PIL import Image
            im = Image.open(png).convert("RGB")
            for colors in (256, 128, 64, 32):
                im.quantize(colors=colors, method=Image.FASTOCTREE).save(png, optimize=True)
                if os.path.getsize(png) <= 1_000_000:
                    break
        except Exception:
            pass
    return png if os.path.exists(png) else None


def _safe_name(name, fallback="creative"):
    n = "".join(ch for ch in (name or "") if ch.isalnum() or ch in " _-.").strip()
    return n or fallback


class PosterOneReq(BaseModel):
    file_id: str
    file: str
    t: float = 1.0
    name: Optional[str] = None   # custom export filename (without extension)


@app.post("/api/poster_one")
def poster_one(req: PosterOneReq):
    """A single poster PNG (original resolution) — no zip, for one preview."""
    sdir = _session_dir(req.file_id)
    png = _render_poster(os.path.join(sdir, "output"), req.file, req.t)
    if not png:
        raise HTTPException(404, "Clip not found (render first)")
    dl = _safe_name(req.name, os.path.splitext(os.path.basename(png))[0]) + ".png"
    return FileResponse(png, filename=dl, media_type="image/png")


@app.post("/api/export_all")
def export_all(req: PosterReq):
    """One archive: final videos + auto-generated PNG posters (in /videos and /posters),
    named with the user's creative names (video and poster share the same name)."""
    sdir = _session_dir(req.file_id)
    out = os.path.join(sdir, "output")
    import glob as _glob, zipfile as _zip
    zpath = os.path.join(sdir, "assembler_export.zip")
    n = 0
    used = set()
    with _zip.ZipFile(zpath, "w", _zip.ZIP_STORED) as z:
        shots = req.shots or []
        if shots:
            for s in shots:
                vf = os.path.join(out, os.path.basename(s.get("file", "")))
                if not os.path.exists(vf):
                    continue
                nm = _safe_name(s.get("name"), os.path.splitext(os.path.basename(vf))[0])
                base = nm
                k = 2
                while nm in used:           # avoid duplicate names colliding in the zip
                    nm = f"{base}_{k}"; k += 1
                used.add(nm)
                z.write(vf, f"videos/{nm}.mp4"); n += 1
                p = _render_poster(out, s.get("file", ""), s.get("t", 1.0))
                if p:
                    z.write(p, f"posters/{nm}.png")
                # the .srt the UI generated for this creative (same layout engine as the
                # burned-in captions) rides along in /subtitles with the SAME name
                if s.get("srt"):
                    z.writestr(f"subtitles/{nm}.srt", str(s["srt"]))
        else:  # no naming info — just zip whatever finals exist
            for v in (sorted(_glob.glob(os.path.join(out, "batch_*.mp4"))) or sorted(_glob.glob(os.path.join(out, "*.mp4")))):
                z.write(v, "videos/" + os.path.basename(v)); n += 1
    if not n:
        raise HTTPException(404, "No finished videos yet")
    return FileResponse(zpath, filename="assembler_export.zip", media_type="application/zip")


@app.get("/api/session_outputs/{fid}")
def session_outputs(fid: str):
    """List rendered clips already in this session (to pull localized hooks onto the board)."""
    sdir = _session_dir(fid)
    od = os.path.join(sdir, "output")
    files = [f for f in os.listdir(od) if f.endswith(".mp4")] if os.path.isdir(od) else []
    files = [f for f in files if not f.startswith(("batch_", "assembled_"))]
    return {"outputs": sorted(files)}


class BatchReq(BaseModel):
    file_id: str
    recipes: List[dict]  # [{"name","format","segments":[{"type":"library|session","ref":"..."}]}]
    music: Optional[dict] = None  # {"name"(session file),"volume"0-1,"start"sec,"duck"bool}
    card: Optional[dict] = None   # ▭ card on a background for every vertical piece (16:9 / 1:1)


def _creative_file(name):
    """The file a creative renders into: output/batch_<name>.mp4."""
    safe = "".join(c for c in name if c.isalnum() or c in (" ", "_", "-")).strip().replace(" ", "_") or "creative"
    return f"batch_{safe}.mp4"


def _assemble_creative(sdir, r, req_music, card, outp):
    """One recipe → one finished video at `outp`. Used by the render queue (a job = a creative) and by
    /api/batch_assemble (🔗 Merge hooks). Returns the length of the video in seconds."""
    import time as _t
    _s0 = _t.time()
    out_dir = os.path.join(sdir, "output")
    os.makedirs(out_dir, exist_ok=True)

    def resolve(seg):
        t, ref = seg.get("type"), os.path.basename(seg.get("ref", ""))
        if t == "library":
            return library.item_path(seg.get("ref", ""))
        for base in (out_dir, sdir):  # session render dir, then session root (dub_xx.mp4)
            p = os.path.join(base, ref)
            if os.path.exists(p):
                return p
        return None

    def resolve_overlays(ovs):
        out = []
        for o in (ovs or []):
            nm = os.path.basename(o.get("name", ""))
            for base in (sdir, out_dir):
                cand = os.path.join(base, nm)
                if nm and os.path.exists(cand):
                    out.append({"path": cand, "x": o.get("x", 0), "y": o.get("y", 0),
                                "w": o.get("w", 240), "angle": o.get("angle", 0),
                                "in": o.get("in"), "out": o.get("out")})
                    break
        return out

    # optional music bed (a track uploaded into the session)
    def _resolve_track_name(raw):
        for base in (sdir, out_dir):  # a track uploaded into this session
            cand = os.path.join(base, os.path.basename(raw))
            if os.path.exists(cand):
                return cand
        lp = library.item_path(raw)  # or a saved track from the music library (raw == id)
        return lp if (lp and os.path.exists(lp)) else None

    music = None
    if req_music and req_music.get("tracks"):  # multi-track timeline
        tr = []
        for t in req_music["tracks"]:
            mp = _resolve_track_name(t.get("name", ""))
            if mp:
                tr.append({"path": mp, "startSeg": int(t.get("startSeg", 0)),
                           "in": float(t.get("in", 0)), "out": float(t.get("out", 1e6)),
                           "volume": float(t.get("volume", 0.25)), "duck": bool(t.get("duck", True))})
        if tr:
            music = {"tracks": tr}
    elif req_music and req_music.get("name"):  # legacy single track
        mp = _resolve_track_name(req_music["name"])
        if mp:
            music = {"path": mp, "volume": float(req_music.get("volume", 0.25)),
                     "start": float(req_music.get("start", 0.0)),
                     "duck": bool(req_music.get("duck", True))}

    segs = []
    for s in r.get("segments", []):
        p = resolve(s)
        if p is None:
            raise RuntimeError(f"segment file not found in this session: '{os.path.basename(s.get('ref',''))}' "
                               f"(type={s.get('type')}). The clip may belong to a different/older session.")
        # non-destructive: a segment may carry caption-data baked at assemble time
        segs.append({"clip": p, "part": s.get("type") == "library", "words": s.get("words"), "style": s.get("style"),
                     "regions": s.get("regions"),   # #10 per-phrase style overrides (optional)
                     "headline": s.get("headline"),  # static localizable text overlay
                     "trim": s.get("trim"), "fade_in": s.get("fade_in"),
                     "cap_in": s.get("cap_in"), "cap_out": s.get("cap_out"),
                     "cuts": s.get("cuts"),
                     "speed": s.get("speed"),     # ☰ Rows editor: faster / slower piece
                     "overlays": resolve_overlays(s.get("overlays"))})
    if not segs:
        raise RuntimeError("recipe has no segments")
    rmusic = music
    if r.get("music") and r["music"].get("tracks"):   # 2.2.1 · ☰ Rows: this creative's own track(s)
        tr = []
        for t in r["music"]["tracks"]:
            mp = _resolve_track_name(t.get("name", ""))
            if mp:
                tr.append({"path": mp, "startSeg": int(t.get("startSeg", 0)),
                           **({"at": float(t["at"])} if t.get("at") is not None else {}),
                           "in": float(t.get("in", 0)), "out": float(t.get("out", 1e6)),
                           "volume": float(t.get("volume", 0.25)), "duck": bool(t.get("duck", True)),
                           "fade_in": float(t.get("fade_in") or 0), "fade_out": float(t.get("fade_out") or 0)})
        rmusic = {"tracks": tr} if tr else music
    fmt = r.get("format", "9:16")
    compose.assemble_recipe(segs, fmt, outp, music=rmusic, card=_card_resolve(card, sdir))
    _od = 0.0
    try:
        _od = ffmpeg_utils.get_video_duration(outp) or 0
        _log_timing("assemble", _t.time() - _s0,
                    f"creative={_creative_file(r.get('name', 'creative'))[6:-4]} segs={len(segs)} out_s={_od:.1f} "
                    f"realtime_x={((_t.time() - _s0) / _od if _od else 0):.2f} fmt={fmt}")
    except Exception:
        pass
    return _od


@app.post("/api/batch_assemble")
def api_batch_assemble(req: BatchReq):
    """Assemble many creatives at once. Each recipe = an ordered list of segments
    (each pulled from the library or the current session)."""
    import time as _tb
    _batch_t0 = _tb.time()
    try:
        compose.reset_concat_stats()   # so the response can report whether the fast join ran
    except Exception:
        pass
    sdir = _session_dir(req.file_id)
    out_dir = os.path.join(sdir, "output")
    os.makedirs(out_dir, exist_ok=True)

    results, errors = [], {}
    for r in req.recipes:
        name = r.get("name", "creative")
        try:
            outp = os.path.join(out_dir, _creative_file(name))
            _assemble_creative(sdir, r, req.music, req.card, outp)
            results.append({"name": name, "url": f"/download/{req.file_id}/{os.path.basename(outp)}",
                            "file": os.path.basename(outp)})
        except Exception as e:
            errors[name] = str(e)
    # BATCH TIMING — this is the number that matters for capacity: the real production job
    # (N hooks with captions + a long body → N finished creatives). Note the body is
    # re-encoded once per creative, so a long body dominates the cost.
    try:
        import time as _t2
        _wall = _t2.time() - _batch_t0
        _tot_out = 0.0
        for _r in results:
            try:
                _tot_out += ffmpeg_utils.get_video_duration(os.path.join(out_dir, _r["file"])) or 0
            except Exception:
                pass
        _n = max(1, len(results))
        _stats = {"creatives": len(results), "wall_seconds": round(_wall, 2),
                  "seconds_per_creative": round(_wall / _n, 2),
                  "output_seconds_total": round(_tot_out, 1),
                  "realtime_factor": round(_wall / _tot_out, 3) if _tot_out else None,
                  "creatives_per_min": round(_n / (_wall / 60), 1) if _wall > 0 else None,
                  "encoder": ffmpeg_utils.video_encoder(), "cores": os.cpu_count()}
        try:   # did the fast (stream-copy) join actually run, or did we fall back?
            _cs = getattr(compose, "CONCAT_STATS", {})
            _stats["fast_joins"] = _cs.get("copy", 0)
            _stats["reencoded_joins"] = _cs.get("reencode", 0)
            _stats["fallback_reason"] = _cs.get("why", "")
            # per-operation breakdown: where the time actually went this run
            _ot = dict(getattr(compose, "OP_TIMES", {}))
            _stats["ops"] = {k: (round(v, 2) if isinstance(v, float) else v) for k, v in _ot.items()}
            _stats["other_seconds"] = round(max(0.0, _wall - sum(
                float(_ot.get(k, 0) or 0) for k in ("captions_bake", "normalize", "join_copy", "join_reencode", "packshot_fade"))), 2)
        except Exception:
            pass
        _log_timing("batch", _wall,
                    f"creatives={_stats['creatives']} per_creative_s={_stats['seconds_per_creative']} "
                    f"out_s_total={_stats['output_seconds_total']} realtime_x={_stats['realtime_factor']} "
                    f"per_min={_stats['creatives_per_min']} cores={_stats['cores']}")
        return {"results": results, "errors": errors, "stats": _stats}
    except Exception:
        return {"results": results, "errors": errors}


# ---------- ☰ render queue (2.6.0): every creative is its own job ----------
# engine/render_queue.py does the queueing; here: what a job renders, the settings, the endpoints.
_QUEUE_CFG = os.path.join(_ASSEMBLER_HOME, "render_queue.json")
_RENDER_TMP = ".rendering"        # output/.rendering/<job>.mp4 until the job is done


def _queue_render(job):
    sdir = _session_dir(job.file_id)
    tdir = os.path.join(sdir, "output", _RENDER_TMP)
    os.makedirs(tdir, exist_ok=True)
    tmp = os.path.join(tdir, f"{job.id}.mp4")
    try:
        secs = _assemble_creative(sdir, job.payload["recipe"], job.payload["music"], job.payload["card"], tmp)
    except BaseException:           # a cancel too: no half-made files left behind
        if os.path.exists(tmp):
            os.remove(tmp)
        raise
    return tmp, os.path.join(sdir, "output", _creative_file(job.name)), secs


def _queue_at_once():
    try:
        import json as _json
        with open(_QUEUE_CFG, encoding="utf-8") as f:
            return int(_json.load(f).get("at_once") or 2)
    except Exception:  # noqa: BLE001  (no file yet)
        return 2


def _queue_run_done(s):
    _log_timing("queue", s["wall_seconds"],
                f"creatives={s['creatives']} at_once={s['at_once']} per_creative_s={s['seconds_per_creative']} "
                f"out_s_total={s['output_seconds_total']} realtime_x={s['realtime_factor']} "
                f"per_min={s['creatives_per_min']} cores={os.cpu_count()}")


QUEUE = RenderQueue(_queue_render, at_once=_queue_at_once(), on_run=_queue_run_done)


class QueueAddReq(BaseModel):
    file_id: str
    items: List[dict]             # [{"recipe": {name, format, segments, music?}, "sig": "…"}]
    music: Optional[dict] = None  # the shared music bed, as in BatchReq
    card: Optional[dict] = None


class QueueIdsReq(BaseModel):
    ids: Optional[List[str]] = None
    file_id: Optional[str] = None


class QueueCfgReq(BaseModel):
    at_once: int


@app.get("/api/queue")
def queue_get():
    snap = QUEUE.snapshot()
    snap.update(encoder=ffmpeg_utils.video_encoder(), cores=os.cpu_count())
    return snap


@app.post("/api/queue/add")
def queue_add(req: QueueAddReq):
    _session_dir(req.file_id)
    items = [{"name": it["recipe"].get("name") or "creative", "sig": it.get("sig"),
              "payload": {"recipe": it["recipe"], "music": req.music, "card": req.card}}
             for it in req.items if it.get("recipe")]
    if not items:
        raise HTTPException(400, "Nothing to render")
    QUEUE.add(req.file_id, items)
    return queue_get()


@app.post("/api/queue/cancel")
def queue_cancel(req: QueueIdsReq):
    QUEUE.cancel(ids=req.ids, file_id=req.file_id)
    return queue_get()


@app.post("/api/queue/clear")
def queue_clear(req: QueueIdsReq):
    if req.file_id:
        QUEUE.clear(req.file_id, ids=req.ids)
    return queue_get()


@app.post("/api/queue/config")
def queue_config(req: QueueCfgReq):
    import json as _json
    n = QUEUE.set_at_once(req.at_once)
    try:
        os.makedirs(_ASSEMBLER_HOME, exist_ok=True)
        with open(_QUEUE_CFG, "w", encoding="utf-8") as f:
            _json.dump({"at_once": n}, f)
    except OSError:
        pass
    return queue_get()


@app.get("/download/{fid}/{name}")
def download(fid: str, name: str, save_as: str = ""):
    sdir = _session_dir(fid)
    path = os.path.join(sdir, "output", os.path.basename(name))
    if not os.path.exists(path):
        raise HTTPException(404, "File not found")
    nice = os.path.basename(save_as) if save_as else name     # the delivery name (_nSub removed, _EN_ → _ES_…)
    return FileResponse(path, media_type=("video/quicktime" if path.lower().endswith(".mov") else "video/mp4"), filename=nice)


@app.get("/api/reveal")
def api_reveal(file_id: str, name: str):
    """📂 Show an exported file in Finder (macOS) — when the browser blocked the download."""
    import subprocess as _sp, sys as _sys
    sdir = _session_dir(file_id)
    path = os.path.join(sdir, "output", os.path.basename(name))
    if not os.path.exists(path):
        raise HTTPException(404, "File not found")
    if _sys.platform == "darwin":
        _sp.Popen(["open", "-R", path])
    return {"ok": True, "path": path}


@app.get("/clip/{fid}/{name}")
def clip(fid: str, name: str):
    """Serve a session clip (a caption-free dubbed video, or an uploaded music track)."""
    sdir = _session_dir(fid)
    path = os.path.join(sdir, os.path.basename(name))
    if not os.path.exists(path):   # a 🔗 merged hook (and other board results) live in output/
        path = os.path.join(sdir, "output", os.path.basename(name))
    if not os.path.exists(path):
        raise HTTPException(404, "Clip not found")
    import mimetypes
    mt = mimetypes.guess_type(path)[0] or "video/mp4"
    return FileResponse(path, media_type=mt, filename=name)


@app.get("/library_audio/{item_id:path}")
def library_audio(item_id: str):
    """Serve a library music track (for the waveform + preview)."""
    p = library.item_path(item_id)
    if not p or not os.path.exists(p):
        raise HTTPException(404, "Track not found")
    import mimetypes
    return FileResponse(p, media_type=mimetypes.guess_type(p)[0] or "audio/mpeg")


@app.get("/library_video/{item_id:path}")
def library_video(item_id: str):
    """Serve a library body / packshot by id (any subfolder) — the ☰ Rows editor plays it."""
    p = library.item_path(item_id)
    if not p or not os.path.exists(p):
        raise HTTPException(404, "Library item not found")
    return FileResponse(p, media_type="video/mp4")


_JOIN_CACHE = {}


@app.get("/api/library/join_state")
def library_join_state(fmt: str = "9:16"):
    """⚡ per library body / packshot: ready (our specs) · cached (normalized before) · first."""
    out = {}
    for it in library.list_items():
        if it.get("type") not in ("body", "packshot"):
            continue
        p = os.path.join(library.LIBRARY_DIR, it["file"])
        try:
            stt = os.stat(p)
        except OSError:
            continue
        k = (p, stt.st_size, int(stt.st_mtime), fmt)
        if k not in _JOIN_CACHE:                       # ffprobe once per file version
            _JOIN_CACHE[k] = compose._is_concat_ready(p, fmt)
        out[it["id"]] = compose.join_state(p, fmt, ready=_JOIN_CACHE[k])   # cached/first: one stat
    return {"fmt": fmt, "state": out}


@app.get("/library_thumb/{item_id:path}")
def library_thumb(item_id: str):
    """A small JPEG poster frame for a library body/packshot (cached next to the file)."""
    p = library.item_path(item_id)
    if not p or not os.path.exists(p):
        raise HTTPException(404, "Library item not found")
    cache = p + ".thumb.jpg"
    if (not os.path.exists(cache)) or os.path.getmtime(cache) < os.path.getmtime(p):
        import subprocess
        subprocess.run(["ffmpeg", "-y", "-ss", "0.5", "-i", p, "-frames:v", "1",
                        "-vf", "scale=160:-2", cache],
                       stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL, timeout=30)
    if not os.path.exists(cache):
        raise HTTPException(500, "Could not make thumbnail")
    return FileResponse(cache, media_type="image/jpeg")


@app.get("/session_thumb/{file_id}/{name}")
def session_thumb(file_id: str, name: str, at: float = 0.5, t: Optional[float] = None, w: int = 240):
    """A frame from the MIDDLE of a session clip (2.1.35) — the Assemble board shows it so you can
    see at a glance whether a dropped-in hook already has captions burned in. Cached per clip.
    at = a share of the clip (0–1); t = an exact second (2.7.1, «Change rows»), w = the width."""
    sdir = _session_dir(file_id)
    nm = os.path.basename(name)
    p = next((c for c in (os.path.join(sdir, "output", nm), os.path.join(sdir, nm)) if os.path.exists(c)), None)
    if not p:
        raise HTTPException(404, "Clip not found in the session")
    at = min(0.95, max(0.0, float(at)))
    tdir = os.path.join(sdir, "thumbs")
    os.makedirs(tdir, exist_ok=True)
    w = min(720, max(120, int(w)))
    cache = os.path.join(tdir, f"{nm}.{int(at * 100)}{'' if w == 240 else f'w{w}'}.jpg" if t is None else f"{nm}.t{int(max(0.0, t) * 10)}w{w}.jpg")
    if (not os.path.exists(cache)) or os.path.getmtime(cache) < os.path.getmtime(p):
        import subprocess
        try:
            dur = float(ffmpeg_utils.get_video_duration(p) or 0)
        except Exception:  # noqa: BLE001
            dur = 0
        subprocess.run(["ffmpeg", "-y", "-ss", f"{max(0.0, dur * at) if t is None else max(0.0, min(float(t), dur - 0.1 if dur else float(t))):.2f}", "-i", p, "-frames:v", "1",
                        "-vf", f"scale={w}:-2", cache],
                       stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL, timeout=30)
    if not os.path.exists(cache):
        raise HTTPException(500, "Could not make thumbnail")
    return FileResponse(cache, media_type="image/jpeg")


# Serve font files so the browser preview can use the EXACT same font as the render.
if os.path.isdir(st.FONTS_DIR):
    app.mount("/fonts", StaticFiles(directory=st.FONTS_DIR), name="fonts")

# The app code: web/js/NN_*.js joined in file-name order into one script — the same semantics as the
# old single <script> in index.html (one scope, hoisted functions), while the source stays in modules.
def _app_js():
    jd = os.path.join(WEB_DIR, "js")
    parts = []
    for fn in sorted(os.listdir(jd)) if os.path.isdir(jd) else []:
        if fn.endswith(".js"):
            with open(os.path.join(jd, fn), encoding="utf-8") as f:
                parts.append(f"// ======== web/js/{fn} ========\n" + f.read())
    return "\n".join(parts)


@app.get("/app.js", include_in_schema=False)
def app_js():
    from fastapi.responses import Response
    return Response(_app_js(), media_type="application/javascript; charset=utf-8",
                    headers={"Cache-Control": "no-store, must-revalidate"})


# The app shell: in the Sub_ profile it is marked before any script runs.
@app.get("/", include_in_schema=False)
@app.get("/index.html", include_in_schema=False)
def index_page():
    from fastapi.responses import HTMLResponse
    return HTMLResponse(_index_html(), headers={"Cache-Control": "no-store, must-revalidate"})


# Serve the web app last so /api and /fonts routes win.
if os.path.isdir(WEB_DIR):
    app.mount("/", StaticFiles(directory=WEB_DIR, html=True), name="web")


def main():
    import webbrowser
    import threading
    import uvicorn

    if not os.environ.get("CS_SWAPPED") and _swap_update():   # it was ready but Assembler was killed, not quit: start as the new version
        import sys as _sys
        os.environ["CS_SWAPPED"] = "1"
        try:
            os.execv(_sys.executable, list(getattr(_sys, "orig_argv", None) or ([_sys.executable] + _sys.argv)))
        except OSError:
            pass
    host, port = "127.0.0.1", int(os.environ.get("CS_PORT", "8765"))
    from engine import portguard   # 2.37.1: a hung copy held the port and nothing could start
    _pg = portguard.check(port)
    if _pg == "open":
        _v = portguard.version(port)
        print(f"\n  Assembler{' ' + _v if _v else ''} is already running: opening it.")
        if _v and _v != app_version():
            print(f"  ! That is another copy. This one is {app_version()}: press Quit there, then start this one again.")
        print()
        webbrowser.open(f"http://{host}:{port}")
        return
    if _pg == "busy":
        print(f"\n  Port {port} is taken by another program, Assembler can't start. Restart the Mac or close that program.\n")
        return
    portguard.note_hangs()
    portguard.more_files()

    def _self_restart():
        import sys as _sys
        _TAB_STATE["restarting"] = True
        os.environ["CS_NO_BROWSER"] = "1"
        try:
            os.execv(_sys.executable, list(getattr(_sys, "orig_argv", None) or ([_sys.executable] + _sys.argv)))
        except Exception:  # noqa: BLE001
            os._exit(3)
    _w = float(os.environ.get("CS_WATCH_EVERY", "30"))
    threading.Thread(target=portguard.watch, args=(port, lambda: (QUEUE.active() > 0, _INFLIGHT["n"]), _self_restart, _w, _w * 3, _w * 10), daemon=True).start()
    if not os.environ.pop("CS_NO_BROWSER", None):   # a ↻ Restart keeps the tab you are in
        threading.Timer(1.2, lambda: webbrowser.open(f"http://{host}:{port}")).start()
    print(f"\n  Captions Studio -> http://{host}:{port}  (encoder: {ffmpeg_utils.video_encoder()})\n")
    threading.Thread(target=_update_loop, daemon=True).start()
    threading.Thread(target=_tab_watchdog, daemon=True).start()   # close the last tab → quit
    # log_config=None: don't let uvicorn run its dictConfig (fails in a frozen .app
    # with "Unable to configure formatter 'default'"). loop/http forced to pure-Python
    # implementations so the bundle needs no uvloop/httptools C extensions.
    uvicorn.run(app, host=host, port=port, loop="asyncio", http="h11",
                log_config=None, log_level="warning")


if __name__ == "__main__":
    main()
