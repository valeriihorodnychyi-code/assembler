"""ADAM read-only bridge — no network: a fake `requests` answers like ADAM's producer-scripts API."""
import os
import sys
import tempfile

sys.path.insert(0, os.path.join(os.path.dirname(__file__), ".."))
from engine import adam  # noqa: E402


class _Resp:
    def __init__(self, status=200, js=None, body=b"", ctype="image/jpeg"):
        self.status_code, self._js, self.content, self.headers = status, js, body, {"Content-Type": ctype}

    def json(self):
        return self._js

    def iter_content(self, n):
        yield self.content

    def __enter__(self):
        return self

    def __exit__(self, *a):
        return False


class FakeRequests:
    def __init__(self):
        self.calls = []

    def get(self, url, params=None, headers=None, stream=False, timeout=None):
        self.calls.append({"url": url, "params": params, "headers": dict(headers or {})})
        if "/integrations/producer-scripts/" in url:
            return _Resp(js={"count": 2, "data": [
                {"id": 11, "file_name": "Body_120_ES_9x16_nSub", "media_link": "/media/11.mp4", "thumbnail": "/thumbs/11.jpg"},
                {"id": 12, "name": "Body_120_EN_9x16_nSub.mp4",
                 "download_files_link": [{"url": "https://storage.example.com/12.png"}, {"download_url": "https://storage.example.com/12.mp4"}]}]})
        return _Resp(body=b"VIDEO")


def setup_module(_):
    os.environ["ADAM_API_KEY"] = "test-key"
    os.environ["ADAM_ENV"] = "stage"


def test_parse_name():
    p = adam.parse_name("Hook_77_FR_1x1_Sub.mp4")
    assert p["lang"] == "fr" and p["size"] == "1x1" and p["sub"] == "sub" and p["base"] == "Hook_77_1x1_Sub"
    assert adam.parse_name("Body_3_PT-BR_9x16_nSub.mp4")["lang"] in ("pt", "")
    assert adam.parse_name("Body_120_ES_9x16_nSub")["sub"] == "nsub"


def test_search_get_only_with_key_and_parsing():
    fr = FakeRequests()
    items, total = adam.search("body", "120", fr)
    assert total == 2 and len(items) == 2
    c = fr.calls[0]
    assert c["url"] == "https://adam-api-stage.asqq.io/integrations/producer-scripts/bodies"
    assert c["headers"]["X-Api-Key"] == "test-key" and c["params"]["q"] == "120"
    a, b = items
    assert a["media"] == "https://adam-api-stage.asqq.io/media/11.mp4" and a["lang"] == "es" and a["name"].endswith(".mp4")
    assert b["media"] == "https://storage.example.com/12.mp4" and b["thumb"].endswith("12.png") and b["lang"] == "en"


def test_key_only_goes_to_adam_host():
    fr = FakeRequests()
    d = tempfile.mkdtemp()
    adam.download("https://storage.example.com/12.mp4", os.path.join(d, "a.mp4"), fr)
    assert "X-Api-Key" not in fr.calls[-1]["headers"]
    adam.download("https://adam-api-stage.asqq.io/media/11.mp4", os.path.join(d, "b.mp4"), fr)
    assert fr.calls[-1]["headers"].get("X-Api-Key") == "test-key"
    assert open(os.path.join(d, "b.mp4"), "rb").read() == b"VIDEO"


def test_no_key_no_request():
    os.environ.pop("ADAM_API_KEY", None)
    fr = FakeRequests()
    try:
        adam.search("hook", "x", fr)
        assert False, "should raise"
    except adam.AdamError:
        pass
    assert not fr.calls
    os.environ["ADAM_API_KEY"] = "test-key"


def test_module_has_no_write_verbs():
    src = open(adam.__file__, encoding="utf-8").read()
    for verb in ("requests.post", "requests.put", "requests.patch", "requests.delete", ".post(", ".put(", ".patch(", ".delete("):
        assert verb not in src, verb
