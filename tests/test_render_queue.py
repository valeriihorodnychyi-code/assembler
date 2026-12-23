"""☰ Render queue (2.6.0): order, cancel, a new version of the same row, errors, and «parallel = one by one».

Run from the repo root:   python3 -m pytest -q tests/test_render_queue.py
"""
import os, subprocess, sys, tempfile, threading, time

TMP = tempfile.mkdtemp(prefix="queue_")
os.environ["CS_CACHE_DIR"] = os.path.join(TMP, "cache")
os.environ.setdefault("CS_WORK_ROOT", tempfile.mkdtemp(prefix="queue_sessions_"))
sys.path.insert(0, os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
from engine import compose as C, ffmpeg_utils as ff  # noqa: E402
from engine.render_queue import RenderQueue  # noqa: E402


def _clip(path, dur, src="testsrc2", freq=440):
    subprocess.run(["ffmpeg", "-v", "error", "-y", "-f", "lavfi", "-i", f"{src}=s=540x960:r=30:d={dur}", "-f", "lavfi",
                    "-i", f"sine=f={freq}:d={dur}", "-shortest", "-pix_fmt", "yuv420p", "-c:v", "libx264", "-preset", "ultrafast",
                    "-c:a", "aac", path], check=True)
    return path


def _wait(f, t=60):
    t0 = time.time()
    while not f():
        assert time.time() - t0 < t, "timed out"
        time.sleep(0.02)


class Fake:
    """A render that waits until it is let go; writes its payload into the file."""

    def __init__(self):
        self.gate, self.log = threading.Event(), []

    def __call__(self, job):
        self.log.append(job.payload)
        what = job.payload
        while not self.gate.wait(0.01):
            ff.check_cancelled()
        if what == "bad":
            raise RuntimeError("ffmpeg failed (code 1):\nboom")
        tmp = os.path.join(TMP, job.id + ".tmp")
        open(tmp, "w").write(str(what))
        return tmp, os.path.join(TMP, job.name + ".out"), 2.0


def _it(name, payload, sig=None):
    return {"name": name, "sig": sig or str(payload), "payload": payload}


def _st(q):
    return {j["name"]: j["status"] for j in q.snapshot()["jobs"]}


def test_two_at_once_the_rest_wait_and_all_finish():
    f = Fake()
    q = RenderQueue(f, at_once=2)
    q.add("s", [_it(n, n) for n in "abcd"])
    _wait(lambda: len(f.log) == 2)
    s = q.snapshot()
    assert [j["status"] for j in s["jobs"]] == ["running", "running", "queued", "queued"]
    assert [j.get("pos") for j in s["jobs"]] == [None, None, 1, 2]
    q.set_at_once(3)
    _wait(lambda: len(f.log) == 3)
    f.gate.set()
    _wait(lambda: not q.active())
    s = q.snapshot()
    assert f.log == ["a", "b", "c", "d"] and set(_st(q).values()) == {"done"}
    assert s["last_run"]["creatives"] == 4 and s["last_run"]["at_once"] == 3


def test_changed_row_replaces_its_waiting_job_and_restarts_a_running_one():
    f = Fake()
    q = RenderQueue(f, at_once=1)
    q.add("s", [_it("run", "v1"), _it("wait", "v1"), _it("last", "v1")])
    _wait(lambda: f.log == ["v1"])
    q.add("s", [_it("wait", "v2")])
    assert [j["name"] for j in q.snapshot()["jobs"]] == ["run", "wait", "last"]      # its place is kept
    q.add("s", [_it("run", "v1")])
    assert _st(q)["run"] == "running" and len(q.snapshot()["jobs"]) == 3             # nothing changed → not restarted
    q.add("s", [_it("run", "v2")])
    f.gate.set()
    _wait(lambda: not q.active())
    assert open(os.path.join(TMP, "run.out")).read() == "v2" and open(os.path.join(TMP, "wait.out")).read() == "v2"


def test_cancel_keeps_the_previous_file():
    f = Fake()
    f.gate.set()
    q = RenderQueue(f, at_once=1)
    q.add("s", [_it("k", "old")])
    _wait(lambda: not q.active())
    f.gate.clear()
    j = q.add("s", [_it("k", "new"), _it("k2", "x")])
    _wait(lambda: len(f.log) == 2)
    assert q.cancel(ids=[j[0].id]) == 1
    f.gate.set()
    _wait(lambda: not q.active())
    assert open(os.path.join(TMP, "k.out")).read() == "old"
    st = [(x["name"], x["status"]) for x in q.snapshot()["jobs"]]
    assert ("k", "done") in st and ("k2", "done") in st                              # the old result is still offered
    assert not [x for x in os.listdir(TMP) if x.endswith(".tmp")]


def test_error_stays_until_a_retry_and_does_not_stop_the_others():
    f = Fake()
    f.gate.set()
    q = RenderQueue(f, at_once=2)
    q.add("s", [_it("e", "bad"), _it("ok", "x")])
    _wait(lambda: not q.active())
    assert _st(q) == {"e": "error", "ok": "done"}
    assert "boom" in q.snapshot()["jobs"][0]["error"] and q.snapshot()["last_run"]["errors"] == 1
    q.add("s", [_it("e", "good")])
    _wait(lambda: not q.active())
    assert _st(q)["e"] == "done"
    q.add("other", [_it("e", "z")])
    _wait(lambda: not q.active())
    q.clear("s")
    assert [j["file_id"] for j in q.snapshot()["jobs"]] == ["other"]


def _real(job):
    tmp = os.path.join(TMP, job.id + ".tmp.mp4")
    C.assemble_recipe([dict(s) for s in job.payload], "9:16", tmp)
    return tmp, os.path.join(TMP, job.name + ".mp4"), ff.get_video_duration(tmp)


def _pixels(p):
    return subprocess.run(["ffmpeg", "-v", "error", "-i", p, "-f", "framemd5", "-"], capture_output=True, text=True, check=True).stdout


def _pack():
    body = _clip(os.path.join(TMP, "body.mp4"), 2, "smptebars")
    W = [{"word": w, "start": 0.2 + i * 0.3, "end": 0.45 + i * 0.3} for i, w in enumerate("Tai Chi walking works".split())]
    looks = [{"font_size": 80}, {"font_size": 110, "karaoke": {"enabled": True}}, {"font_size": 90, "animation": {"type": "pop", "speed": 0.25}},
             {"font_size": 90, "lyrics": {"enabled": True}}]
    return {f"c{i}": [{"clip": _clip(os.path.join(TMP, f"h{i}.mp4"), 2, freq=300 + 60 * i), "words": W, "style": st}, {"clip": body}]
            for i, st in enumerate(looks)}


def test_parallel_renders_are_the_same_as_one_by_one(monkeypatch):
    pack, seen = _pack(), {}
    for n in (1, 4):
        monkeypatch.setenv("CS_CACHE_DIR", os.path.join(TMP, f"cache_{n}"))          # nothing ready-made from the other pass
        q = RenderQueue(_real, at_once=n)
        q.add("s", [_it(k, v, k) for k, v in pack.items()])
        _wait(lambda: not q.active(), 120)
        assert set(_st(q).values()) == {"done"}, q.snapshot()
        seen[n] = {k: _pixels(os.path.join(TMP, k + ".mp4")) for k in pack}
        r = q.snapshot()["last_run"]
        # counted per job: 4 hooks baked, one shared body encoded once and taken from the cache 3 times, 4 joins
        assert r["fast_joins"] == 4 and r["reencoded_joins"] == 0 and r["ops"]["cache_hits"] == 3, r
        for j in q.snapshot()["jobs"]:       # 2.15.1: every finished video knows where its own time went
            assert abs(sum(v for k, v in j["ops"].items() if k not in ("caption_frames", "cache_hits")) - j["secs"]) < 0.6, j
    assert seen[1] == seen[4]


def test_cancel_kills_ffmpeg_and_leaves_the_cache_clean(monkeypatch):
    cache = os.path.join(TMP, "cache_kill")
    monkeypatch.setenv("CS_CACHE_DIR", cache)
    long = _clip(os.path.join(TMP, "long.mp4"), 60)
    q = RenderQueue(_real, at_once=2)
    a, b = q.add("s", [_it("A", [{"clip": long}], "a"), _it("B", [{"clip": long}], "b")])       # B waits for A's encode of the clip
    _wait(lambda: os.path.isdir(cache) and [f for f in os.listdir(cache) if ".part" in f])
    t0 = time.time()
    q.cancel(ids=[b.id])
    _wait(lambda: q.active() == 1, 3)
    assert _st(q) == {"A": "running", "B": "cancelled"}
    q.cancel()
    _wait(lambda: not q.active(), 3)
    assert time.time() - t0 < 4
    assert os.listdir(cache) == [] and not [f for f in os.listdir(TMP) if f.endswith(".tmp.mp4")]
    assert a.status == "cancelled" and q.snapshot()["last_run"] is None


def test_api_renders_a_row_and_forgets_a_deleted_project(monkeypatch):
    from fastapi.testclient import TestClient
    import server.app as A
    monkeypatch.setattr(A, "_QUEUE_CFG", os.path.join(TMP, "render_queue.json"))
    monkeypatch.setattr(A, "_log_timing", lambda *a, **k: None)
    c = TestClient(A.app)
    fid = "queuetest"
    sdir = os.path.join(A.WORK_ROOT, fid)
    os.makedirs(sdir)
    _clip(os.path.join(sdir, "hook.mp4"), 1)
    row = lambda name, ref="hook.mp4": {"sig": name, "recipe": {"name": name, "format": "9:16", "segments": [{"type": "session", "ref": ref}]}}  # noqa: E731
    r = c.post("/api/queue/add", json={"file_id": fid, "items": [row("one"), row("gone", "nope.mp4")]})
    assert r.status_code == 200 and A.QUEUE.active() >= 1
    _wait(lambda: not c.get("/api/queue").json()["active"])
    J = {j["name"]: j for j in c.get("/api/queue").json()["jobs"]}
    assert J["one"]["status"] == "done" and c.get(J["one"]["url"]).status_code == 200
    assert J["gone"]["status"] == "error" and "nope.mp4" in J["gone"]["error"]
    assert os.listdir(os.path.join(sdir, "output", ".rendering")) == []
    assert c.post("/api/queue/config", json={"at_once": 99}).json()["at_once"] == 6 and A._queue_at_once() == 6
    A.QUEUE.set_at_once(1)
    _clip(os.path.join(sdir, "long.mp4"), 40)
    c.post("/api/queue/add", json={"file_id": fid, "items": [row("l1", "long.mp4"), row("l2", "long.mp4")]})
    assert c.post("/api/benchmark", json={"file_id": fid, "clip": "hook.mp4"}).status_code == 409
    c.post("/api/project/delete", json={"file_id": fid})
    _wait(lambda: not A.QUEUE.active(), 5)
    assert not c.get("/api/queue").json()["jobs"]
