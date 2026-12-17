"""ADAM (MarTech) — READ-ONLY bridge: search hooks / bodies / assets and download their video.

The same REST endpoints the BodyUp After Effects panel uses (`/integrations/producer-scripts/...`),
with the user's OWN ADAM key in `X-Api-Key` (MarTech's PM pointed us at BodyUp's access; same team).

Rules this module keeps:
  * GET only. Nothing here uploads, edits or deletes anything in ADAM.
  * The key comes from ~/.assembler/config.json / env ADAM_API_KEY — never from code, never logged,
    never sent anywhere but the ADAM host.
  * Downloads only from URLs ADAM itself returned in a search (the server keeps them by id), so the
    endpoint can't be used to fetch arbitrary URLs.
"""
import os
import re

BASES = {"prod": "https://adam-api.asqq.io", "stage": "https://adam-api-stage.asqq.io"}
KINDS = {"hook": "/integrations/producer-scripts/hooks",
         "body": "/integrations/producer-scripts/bodies",
         "creative": "/integrations/producer-scripts/creatives",
         "asset": "/integrations/producer-scripts/assets"}
TIMEOUT = 25

LANG_RE = re.compile(r"(?:^|[_\-. ])(EN|ES|FR|DE|IT|PT|PL|TR|JA|KO|ZH|NL|SV|UK|AR|HI|ID|RU|CS|RO|HU|EL|DA|FI|NO|HE|TH|VI|MS|BR|MX)(?=[_\-. ]|$)")
SIZE_RE = re.compile(r"(?<!\d)(9x16|16x9|1x1|4x5|5x4|4x3|2x3)(?!\d)", re.I)


class AdamError(RuntimeError):
    pass


def key():
    return (os.environ.get("ADAM_API_KEY") or "").strip()


def env():
    e = (os.environ.get("ADAM_ENV") or "prod").strip().lower()
    return e if e in BASES else "prod"


def base():
    return BASES[env()]


def _headers():
    k = key()
    if not k:
        raise AdamError("ADAM key not set — ⚙ Settings → ADAM.")
    return {"X-Api-Key": k, "Content-Type": "application/json"}


def _abs(u):
    if isinstance(u, str) and u.startswith("/"):
        return base() + u
    return u if isinstance(u, str) else None


def parse_name(name):
    """Language / size / subtitles from Welltech's file naming (e.g. Hook_123_ES_9x16_nSub.mp4)."""
    stem = os.path.splitext(os.path.basename(name or ""))[0]
    m = LANG_RE.search(stem.upper())
    lang = m.group(1).lower() if m else ""
    if lang in ("br", "mx"):        # PT-BR / ES-MX naming
        lang = {"br": "pt", "mx": "es"}[lang]
    s = SIZE_RE.search(stem)
    size = s.group(1).lower() if s else ""
    sub = "nsub" if re.search(r"n[_-]?sub", stem, re.I) else ("sub" if re.search(r"(?:^|[_\-])sub(?:[_\-]|$)", stem, re.I) else "")
    base_name = stem
    if m:
        base_name = (stem[:m.start(1)] + stem[m.end(1):]).replace("__", "_").strip("_-. ")
    return {"lang": lang, "size": size, "sub": sub, "base": base_name or stem}


def _item(raw, kind):
    """One ADAM record → {id, name, kind, thumb, media, lang, size, sub, base} (same fields BodyUp reads)."""
    rid = raw.get("id") or raw.get("creative_id") or raw.get("body_id") or raw.get("hook_id")
    name = raw.get("file_name") or raw.get("name") or "Unnamed"
    thumb = raw.get("thumbnail")
    files = raw.get("download_files_link") if isinstance(raw.get("download_files_link"), list) else []
    if not thumb:
        for f in files:
            u = (f or {}).get("url") or ""
            if u.lower().split("?")[0].endswith((".jpg", ".jpeg", ".png", ".webp")):
                thumb = u
                break
    if not thumb and isinstance(raw.get("previews"), dict):
        thumb = raw["previews"].get("avif_link")
    media = raw.get("media_link") or raw.get("media_url")
    if not media:
        for f in files:
            u = (f or {}).get("download_url") or (f or {}).get("url") or ""
            if u.lower().split("?")[0].endswith((".mp4", ".mov", ".m4v", ".webm")):
                media = u
                break
    if media and "." not in os.path.basename(name):
        name = name + ".mp4"
    out = {"id": str(rid) if rid is not None else "", "name": name, "kind": kind,
           "thumb": _abs(thumb), "media": _abs(media)}
    out.update(parse_name(name))
    return out


def search(kind, q, requests, limit=50, offset=0):
    """GET one page of hooks / bodies / creatives / assets matching q. Returns (items, total)."""
    path = KINDS.get(kind)
    if not path:
        raise AdamError(f"unknown kind '{kind}'")
    r = requests.get(base() + path, params={"q": q or "", "limit": int(limit), "offset": int(offset)},
                     headers=_headers(), timeout=TIMEOUT)
    if r.status_code in (401, 403):
        raise AdamError("ADAM rejected the key (401/403) — check it in ⚙ Settings, and that it is for " + env() + ".")
    if r.status_code >= 300:
        raise AdamError(f"ADAM search failed ({r.status_code}).")
    d = r.json()
    rows = d if isinstance(d, list) else (d.get("data") or d.get("items") or [])
    total = len(rows) if isinstance(d, list) else int(d.get("count") or d.get("total") or (offset + len(rows)))
    return [_item(x, kind) for x in rows if isinstance(x, dict)], total


def check(requests):
    """Key check for ⚙ Settings (one tiny GET, like BodyUp's own token check)."""
    r = requests.get(base() + KINDS["hook"], params={"limit": 1}, headers=_headers(), timeout=TIMEOUT)
    return r.status_code < 300


def _host(u):
    m = re.match(r"https?://([^/]+)", u or "")
    return m.group(1).lower() if m else ""


def download(url, dest, requests):
    """Stream a video ADAM returned. The ADAM key goes ONLY to the ADAM host (signed storage URLs
    don't need it, and it must not leak to a storage provider)."""
    if not (url or "").startswith("https://"):
        raise AdamError("not an https URL")
    hdr = _headers() if _host(url) == _host(base()) else {}
    with requests.get(url, headers=hdr, stream=True, timeout=120) as r:
        if r.status_code >= 300:
            raise AdamError(f"download failed ({r.status_code})")
        tmp = dest + ".part"
        with open(tmp, "wb") as f:
            for chunk in r.iter_content(1 << 20):
                if chunk:
                    f.write(chunk)
        os.replace(tmp, dest)
    return dest


def fetch_thumb(url, requests):
    hdr = _headers() if _host(url) == _host(base()) else {}
    r = requests.get(url, headers=hdr, timeout=TIMEOUT)
    if r.status_code >= 300:
        raise AdamError(f"thumb {r.status_code}")
    return r.content, r.headers.get("Content-Type", "image/jpeg")
