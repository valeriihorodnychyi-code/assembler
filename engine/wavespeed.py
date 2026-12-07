"""WaveSpeed AI (Seedance 2.5 video-edit for ⧉ parts). The key lives ONLY in
~/.assembler/config.json (wavespeed_api_key) / env WAVESPEED_API_KEY — never in the repo."""
import os

API = "https://api.wavespeed.ai/api/v3"


class WaveSpeedError(Exception):
    pass


def _key(api_key=None):
    k = (api_key or os.environ.get("WAVESPEED_API_KEY") or "").strip()
    if not k:
        raise WaveSpeedError("No WaveSpeed key — add it in ⚙ Settings.")
    return k


def balance(requests, api_key=None):
    """→ USD balance (float). Also the key check: 401 = wrong key."""
    h = {"Authorization": f"Bearer {_key(api_key)}"}
    last = None
    for path in ("/balance", "/account/balance"):
        r = requests.get(API + path, headers=h, timeout=20)
        if r.status_code in (401, 403):
            raise WaveSpeedError("WaveSpeed doesn’t accept the key (401) — make sure it was copied in full.")
        if r.status_code == 200:
            d = r.json() or {}
            v = (d.get("data") or {}).get("balance", d.get("balance"))
            try:
                return float(v)
            except (TypeError, ValueError):
                return None
        last = r.status_code
    raise WaveSpeedError(f"WaveSpeed: couldn’t read the balance (HTTP {last}).")


# ---------------------------------------------------------------- Seedance 2.5 video-edit
# The clip goes up to WaveSpeed storage (kept there 7 days), Seedance rewrites what the prompt
# names and keeps motion / composition; output length and aspect follow the input (4–30 s:
# shorter is padded to 4 s, longer cut at 30 s). Priced on input + output seconds.
MODEL = os.environ.get("CS_SEEDANCE_MODEL", "bytedance/seedance-2.5/video-edit")
RATES = {"480p": 0.11, "720p": 0.22, "1080p": 0.55}
# Seedance 2.0 Fast · Video-Edit Turbo: the cheap, fast tier — for SMALL fixes in a piece (a date,
# a word on the lips). 2.5 stays for whole-scene changes and as the fallback when Turbo can't.
# Input 2–15 s, output ≥ 4 s; 720p / 1080p only. Per second of input + output (1080p output costs more).
TURBO_MODEL = os.environ.get("CS_SEEDANCE_TURBO", "bytedance/seedance-2.0-fast/video-edit-turbo")
TURBO_RATES = {"720p": (0.0675, 0.0675), "1080p": (0.0675, 0.0855)}   # (input, output) $/s
MODELS = {"2.5": MODEL, "turbo": TURBO_MODEL,
          "turbo25": os.environ.get("CS_SEEDANCE_TURBO25", "bytedance/seedance-2.5/video-edit-turbo"),
          "flash25": os.environ.get("CS_SEEDANCE_FLASH25", "bytedance/seedance-2.5-flash/video-edit-turbo")}
# 2.5 Turbo: full 2.5 quality, faster / cheaper than 2.5 · 2.5 Flash Turbo: made at 480p and upscaled
# (cheapest 2.5). Both: billed per input second (rounded up, 4–30 s), $/s by resolution.
PIECE_RATES = {"turbo25": {"720p": 0.216, "1080p": 0.234}, "flash25": {"720p": 0.153, "1080p": 0.171}}
PIECE_MAX = {"turbo": 15.0, "turbo25": 30.0, "flash25": 30.0, "2.5": 30.0, "lipsync": 60.0, "magi2": 30.0}
# MAGI-2 (Sand AI) has no video-EDIT endpoint on WaveSpeed — only reference-to-video: it makes a NEW
# clip, guided by the piece as a reference video (+ its audio). Cheap ($0.08/s by duration, 4–30 s),
# 1080p with sound — but it re-imagines the shot, so it fits reframes / new takes better than tiny fixes.
MAGI2_MODEL = os.environ.get("CS_MAGI2_MODEL", "sand-ai/magi-2/reference-to-video")
MAGI2_RATE = 0.08


def submit_magi2(video_url, prompt, requests, duration, aspect_ratio="9:16", audio_url=None, generate_audio=True,
                 refs=None, api_key=None):
    """→ prediction id. MAGI-2 reference-to-video with the piece as the reference."""
    import math
    body = {"prompt": (prompt or "").strip(), "videos": [video_url], "aspect_ratio": aspect_ratio,
            "duration": int(max(4, min(30, math.ceil(float(duration) - 1e-6)))), "generate_audio": bool(generate_audio)}
    if audio_url:
        body["audios"] = [audio_url]
    if refs:
        body["images"] = list(refs)[:10]
    if not body["prompt"]:
        raise WaveSpeedError("Describe what to change in the frame.")
    r = requests.post(f"{API}/{MAGI2_MODEL}", headers={"Authorization": f"Bearer {_key(api_key)}",
                                                      "Content-Type": "application/json"}, json=body, timeout=60)
    if r.status_code != 200:
        raise WaveSpeedError(_err(r, "magi-2"))
    pid = _j(r).get("id")
    if not pid:
        raise WaveSpeedError("WaveSpeed returned no task id.")
    return pid


# 👄 lip-sync only (after an ElevenLabs re-voice): the mouth is re-animated to the new audio,
# every other pixel stays — no Seedance re-paint. Sync Lipsync-2-Pro, $0.084 / s (rounded up).
LIPSYNC_MODEL = os.environ.get("CS_LIPSYNC_MODEL", "sync/lipsync-2-pro")
LIPSYNC_RATE = 0.084


def submit_lipsync(video_url, audio_url, requests, api_key=None, model=None):
    """→ prediction id. The piece's video + the NEW audio → the same piece with matching lips."""
    r = requests.post(f"{API}/{model or LIPSYNC_MODEL}", headers={"Authorization": f"Bearer {_key(api_key)}",
                                                                 "Content-Type": "application/json"},
                      json={"video": video_url, "audio": audio_url, "sync_mode": "cut_off"}, timeout=60)
    if r.status_code != 200:
        raise WaveSpeedError(_err(r, "lipsync"))
    pid = _j(r).get("id")
    if not pid:
        raise WaveSpeedError("WaveSpeed returned no task id.")
    return pid


def estimate_piece(model, duration_s, resolution="1080p"):
    """→ (usd, billed_seconds) for one Seedance run on a piece, any of MODELS."""
    import math
    if model == "lipsync":
        sec = max(1, math.ceil(float(duration_s or 0) - 1e-6))
        return round(sec * LIPSYNC_RATE, 2), float(sec)
    if model == "magi2":
        sec = max(4, min(30, math.ceil(float(duration_s or 0) - 1e-6)))
        return round(sec * MAGI2_RATE, 2), float(sec)
    if model == "turbo":
        return estimate_turbo(duration_s, resolution)
    if model == "2.5":
        return estimate(duration_s, resolution)
    r = PIECE_RATES.get(model, PIECE_RATES["turbo25"])
    sec = max(4, min(30, math.ceil(float(duration_s or 0) - 1e-6)))
    return round(sec * r.get(resolution, r["1080p"]), 2), float(sec)


def estimate_turbo(duration_s, resolution="720p"):
    """→ (usd, billed_seconds) for one Turbo run on a piece of `duration_s`."""
    d_in = max(2.0, min(15.0, float(duration_s or 0)))
    d_out = max(4.0, min(15.0, float(duration_s or 0)))
    ri, ro = TURBO_RATES.get(resolution, TURBO_RATES["720p"])
    return round(d_in * ri + d_out * ro, 2), round(d_in + d_out, 1)


def estimate(duration_s, resolution="720p"):
    """→ (usd, billed_seconds). Input is billed within 4–30 s; output = input length."""
    d = max(4.0, min(30.0, float(duration_s or 0)))
    rate = RATES.get(resolution, RATES["720p"])
    return round(2 * d * rate, 2), round(2 * d, 1)


def _j(r):
    try:
        d = r.json()
    except Exception:
        d = {}
    return d.get("data", d) if isinstance(d, dict) else {}


def _err(r, what):
    if r.status_code in (401, 403):
        return "WaveSpeed doesn’t accept the key (401)."
    if r.status_code == 402:
        return "WaveSpeed: insufficient balance."
    if r.status_code == 429:
        return "WaveSpeed: rate limit reached — try again in a minute."
    try:
        msg = (r.json() or {}).get("message") or r.text[:200]
    except Exception:
        msg = r.text[:200]
    return f"WaveSpeed {what}: HTTP {r.status_code} · {msg}"


def upload(path, requests, api_key=None):
    """Local file → WaveSpeed download_url (direct upload; legacy binary as a fallback)."""
    import mimetypes
    h = {"Authorization": f"Bearer {_key(api_key)}"}
    name = os.path.basename(path)
    size = os.path.getsize(path)
    ct = mimetypes.guess_type(name)[0] or "video/mp4"
    r = requests.post(API + "/media/uploads", headers=h, json={"filename": name, "size": size, "content_type": ct}, timeout=30)
    if r.status_code == 200:
        t = _j(r)
        up = t.get("upload") or {}
        with open(path, "rb") as f:
            p = requests.put(up["url"], headers=up.get("headers") or {}, data=f, timeout=600)
        if not (200 <= p.status_code < 300):
            raise WaveSpeedError(f"WaveSpeed upload: PUT HTTP {p.status_code}")
        return t["download_url"]
    if r.status_code in (401, 403, 402, 413, 429):
        raise WaveSpeedError(_err(r, "upload"))
    with open(path, "rb") as f:   # older accounts / API: one multipart request
        r = requests.post(API + "/media/upload/binary", headers=h, files={"file": (name, f, ct)}, timeout=600)
    if r.status_code != 200:
        raise WaveSpeedError(_err(r, "upload"))
    return _j(r)["download_url"]


def submit_edit(video_url, prompt, requests, resolution="720p", keep_audio=True, api_key=None, model=None, refs=None):
    """→ prediction id. refs = reference image URLs (@Image 1, @Image 2… in the prompt, ≤ 30)."""
    body = {"prompt": (prompt or "").strip(), "video": video_url, "resolution": resolution,
            "generate_audio": not keep_audio}
    if refs:
        body["reference_images"] = list(refs)[:30]
    if not body["prompt"]:
        raise WaveSpeedError("Describe what to change in the frame.")
    r = requests.post(f"{API}/{model or MODEL}", headers={"Authorization": f"Bearer {_key(api_key)}",
                                                          "Content-Type": "application/json"}, json=body, timeout=60)
    if r.status_code != 200:
        raise WaveSpeedError(_err(r, "submit"))
    pid = _j(r).get("id")
    if not pid:
        raise WaveSpeedError("WaveSpeed returned no task id.")
    return pid


def result(pid, requests, api_key=None):
    """→ {"status", "outputs", "error"} — status: created / processing / completed / failed…"""
    r = requests.get(f"{API}/predictions/{pid}/result", headers={"Authorization": f"Bearer {_key(api_key)}"}, timeout=30)
    if r.status_code != 200:
        raise WaveSpeedError(_err(r, "result"))
    d = _j(r)
    return {"status": d.get("status") or "", "outputs": d.get("outputs") or [], "error": d.get("error") or "",
            "id": d.get("id") or pid}


# ---------------------------------------------------------------- text LLM (translate / polish)
# WaveSpeed "Any LLM": one endpoint, many models, $0.01 a request, the SAME key as Seedance —
# so the dictation can translate properly without a separate Gemini / OpenAI key.
LLM_ENDPOINT = "wavespeed-ai/any-llm"
LLM_MODEL = os.environ.get("CS_LLM_MODEL", "google/gemini-2.5-flash")


def llm(prompt, requests, system=None, model=None, temperature=0.2, max_tokens=800, api_key=None,
        timeout=45, sleep=None):
    """→ the model's text. Submits and polls (the endpoint is async, usually ~1–3 s)."""
    import time as _t
    sleep = sleep or _t.sleep
    body = {"prompt": prompt, "temperature": temperature, "max_tokens": max_tokens, "model": model or LLM_MODEL}
    if system:
        body["system_prompt"] = system
    hdr = {"Authorization": f"Bearer {_key(api_key)}", "Content-Type": "application/json"}
    r = requests.post(f"{API}/{LLM_ENDPOINT}", headers=hdr, json=body, timeout=30)
    if r.status_code != 200:
        raise WaveSpeedError(_err(r, "llm"))
    d = _j(r)
    t_end = _t.time() + timeout
    while (d.get("status") or "") not in ("completed", "failed", "cancelled", "timeout"):
        if _t.time() > t_end:
            raise WaveSpeedError("WaveSpeed LLM: timed out — try again.")
        sleep(0.7)
        d = result(d.get("id"), requests, api_key=api_key)
    if d.get("status") != "completed":
        raise WaveSpeedError("WaveSpeed LLM: " + (d.get("error") or d.get("status") or "failed"))
    out = (d.get("outputs") or [""])[0]
    if isinstance(out, dict):
        out = out.get("text") or out.get("content") or out.get("output") or ""
    return str(out or "").strip()


# ---------------------------------------------------------------- video → foley (auto SFX)
# HunyuanVideo-Foley: watches a piece of video and writes the matching sounds (door, steps, cloth,
# curtains…) synced to the picture, optionally steered by a short prompt. ~$0.05 a run.
FOLEY_MODEL = os.environ.get("CS_FOLEY_MODEL", "wavespeed-ai/hunyuan-video-foley")
FOLEY_PRICE = 0.05


def submit_foley(video_url, prompt, requests, api_key=None, seed=-1, model=None):
    body = {"video": video_url, "seed": int(seed)}
    if (prompt or "").strip():
        body["prompt"] = prompt.strip()
    r = requests.post(f"{API}/{model or FOLEY_MODEL}", headers={"Authorization": f"Bearer {_key(api_key)}",
                                                                "Content-Type": "application/json"}, json=body, timeout=60)
    if r.status_code != 200:
        raise WaveSpeedError(_err(r, "foley"))
    pid = _j(r).get("id")
    if not pid:
        raise WaveSpeedError("WaveSpeed returned no task id.")
    return pid
