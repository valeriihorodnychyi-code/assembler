"""Sub_ profile (CS_PROFILE=sub): captions only — everything else refused by the server; the full
Assembler (default) is untouched."""
import os, sys, tempfile
sys.path.insert(0, os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
os.environ.setdefault("CS_WORK_ROOT", tempfile.mkdtemp(prefix="sub_sessions_"))
from fastapi.testclient import TestClient  # noqa: E402
import server.app as A  # noqa: E402

C = TestClient(A.app)
BLOCKED = [("post", "/api/jira/import"), ("post", "/api/regen/start"), ("post", "/api/revoice"),
           ("post", "/api/hookmusic/generate"), ("post", "/api/batch_assemble"), ("get", "/api/library"),
           ("get", "/api/drive_roots"), ("post", "/api/audio/mix"), ("post", "/api/dub")]


def test_full_profile_is_untouched():
    A.PROFILE = "full"
    assert C.get("/api/info").json()["profile"] == "full"
    assert C.get("/api/library").status_code == 200
    html = C.get("/").text
    assert "window.CS_PROFILE='sub'" not in html and "<body>" in html


def test_sub_profile_refuses_everything_but_captions():
    A.PROFILE = "sub"
    try:
        assert C.get("/api/info").json()["profile"] == "sub"
        assert C.get("/api/styles").status_code == 200
        assert C.post("/api/layout", json={"words": [], "base_style": {}}).status_code == 200
        for m, u in BLOCKED:
            assert getattr(C, m)(u, **({"json": {}} if m == "post" else {})).status_code == 404, u
        html = C.get("/").text
        assert "window.CS_PROFILE='sub'" in html and "<body class='sub'>" in html
    finally:
        A.PROFILE = "full"


if __name__ == "__main__":
    n = 0
    for k, f in list(globals().items()):
        if k.startswith("test_"):
            f(); n += 1; print("✓", k)
    print(f"{n}/{n} passed")
