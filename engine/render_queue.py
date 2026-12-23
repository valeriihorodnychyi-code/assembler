"""☰ Render queue (2.6.0): every creative is its own job — queued → running → done / error / cancelled.

A few jobs run at once (each in its own thread; the heavy work is ffmpeg, a subprocess), the rest wait their
turn. The queue lives in the server, so a page reload doesn't touch it.

* A job renders into a temp file; the finished file replaces the old one in one step, and only if the job wasn't
  cancelled. So the previous version of a creative stays whole until the new one is ready.
* The same creative sent again: a waiting job takes the new version in place, a running one is stopped and
  queued anew (unless nothing changed — `sig`).
* Jobs share clips through `compose._cache_make`; times are counted per job (`compose.own_stats`).
"""
import os
import threading
import time
import uuid

from . import compose, ffmpeg_utils as ff

ACTIVE = ("queued", "running")
KEEP_FINISHED = 300
AT_ONCE_MAX = 6


class Job:
    def __init__(self, file_id, name, sig, payload):
        self.id = uuid.uuid4().hex[:10]
        self.file_id, self.name, self.sig, self.payload = file_id, name, sig, payload
        self.status, self.error = "queued", ""
        self.added, self.started, self.finished = time.time(), None, None
        self.out, self.out_s = None, 0.0
        self.joins, self.ops = {}, {}
        self.token = ff.CancelToken()

    @property
    def secs(self):
        return round((self.finished or time.time()) - self.started, 1) if self.started else 0.0

    def public(self, pos=0):
        d = {"id": self.id, "file_id": self.file_id, "name": self.name, "sig": self.sig, "status": self.status,
             "secs": self.secs, "added": self.added}
        if pos:
            d["pos"] = pos
        if self.error:
            d["error"] = self.error
        if self.status == "done":
            f = os.path.basename(self.out)
            d.update(file=f, url=f"/download/{self.file_id}/{f}", out_s=round(self.out_s, 1))
            if self.ops:       # 2.15.1: where the time of THIS video went (the board shows it in its row)
                known = sum(self.ops.get(k, 0) for k in compose.OP_PARTS)
                d["ops"] = {**{k: round(self.ops.get(k, 0), 1) for k in compose.OP_PARTS}, "other": round(max(0.0, self.secs - known), 1),
                            "caption_frames": self.ops.get("caption_frames", 0), "cache_hits": self.ops.get("cache_hits", 0)}
        return d


class RenderQueue:
    """`render(job) → (tmp_file, final_file, seconds_of_video)` does one creative."""

    def __init__(self, render, at_once=2, on_job=None, on_run=None):
        self._render, self._on_job, self._on_run = render, on_job, on_run
        self._lock = threading.RLock()
        self._jobs = []            # in the order they were added
        self._live = 0             # threads at work (a cancelled job holds its place until its ffmpeg is gone)
        self._at_once = max(1, min(AT_ONCE_MAX, int(at_once)))
        self._run = None           # {t0, jobs}: from the first start until the queue is empty again
        self._run_n, self._last_run = 0, None

    # ----- what the server calls -----
    def add(self, file_id, items):
        """items = [{name, sig, payload}] → the jobs that will render them."""
        out = []
        with self._lock:
            for it in items:
                name, sig = it["name"], it.get("sig") or ""
                cur = next((j for j in self._jobs if j.file_id == file_id and j.name == name and j.status in ACTIVE), None)
                if cur and cur.status == "queued":
                    cur.sig, cur.payload = sig, it["payload"]
                    out.append(cur)
                    continue
                if cur and sig and cur.sig == sig:
                    out.append(cur)
                    continue
                if cur:
                    self._cancel(cur)
                # the last good file stays known (a cancelled re-render falls back to it), old failures go
                self._jobs = [j for j in self._jobs if not (j.file_id == file_id and j.name == name
                                                            and j.status in ("error", "cancelled"))]
                j = Job(file_id, name, sig, it["payload"])
                self._jobs.append(j)
                out.append(j)
            self._trim()
            self._pump()
        return out

    def cancel(self, ids=None, file_id=None):
        """These jobs / every job of a session / (no arguments) everything. → how many were stopped."""
        with self._lock:
            n = 0
            for j in self._jobs:
                if j.status in ACTIVE and (ids is None or j.id in ids) and (file_id is None or j.file_id == file_id):
                    self._cancel(j)
                    n += 1
            self._pump()
            return n

    def clear(self, file_id, ids=None):
        """Forget finished jobs (the files stay on disk)."""
        with self._lock:
            self._jobs = [j for j in self._jobs if j.status in ACTIVE or j.file_id != file_id
                          or (ids is not None and j.id not in ids)]

    def set_at_once(self, n):
        with self._lock:
            self._at_once = max(1, min(AT_ONCE_MAX, int(n)))
            self._pump()
            return self._at_once

    def active(self):
        with self._lock:
            return self._live + sum(j.status == "queued" for j in self._jobs)

    def snapshot(self):
        with self._lock:
            jobs, pos = [], 0
            for j in self._jobs:
                if j.status == "queued":
                    pos += 1
                jobs.append(j.public(pos if j.status == "queued" else 0))
            return {"jobs": jobs, "at_once": self._at_once, "active": self.active(), "last_run": self._last_run}

    # ----- inside (the lock is held) -----
    def _cancel(self, j):
        j.status, j.finished = "cancelled", time.time()
        j.payload = None
        j.token.cancel()

    def _trim(self):
        fin = [j for j in self._jobs if j.status not in ACTIVE]
        for j in fin[:max(0, len(fin) - KEEP_FINISHED)]:
            self._jobs.remove(j)

    def _pump(self):
        while self._live < self._at_once:
            j = next((x for x in self._jobs if x.status == "queued"), None)
            if j is None:
                break
            j.status, j.started = "running", time.time()
            self._live += 1
            if self._run is None:
                self._run = {"t0": time.time(), "jobs": [], "at_once": 0}
            self._run["jobs"].append(j)
            self._run["at_once"] = max(self._run["at_once"], self._live)
            threading.Thread(target=self._work, args=(j,), daemon=True, name=f"render-{j.id}").start()
        if self._live == 0 and self._run is not None:
            self._end_run()

    def _work(self, j):
        tmp = None
        try:
            with ff.cancellable(j.token), compose.own_stats() as (j.joins, j.ops):
                tmp, final, secs = self._render(j)
            with self._lock:
                if j.token.cancelled:
                    raise ff.Cancelled()
                os.replace(tmp, final)
                j.out, j.out_s, j.status, j.finished = final, secs, "done", time.time()
                self._jobs = [x for x in self._jobs if x is j or not (x.status == "done" and x.file_id == j.file_id
                                                                      and x.name == j.name)]
        except ff.Cancelled:
            pass                       # _cancel already set the status
        except Exception as e:  # noqa: BLE001
            with self._lock:
                if j.status == "running":
                    j.status, j.error, j.finished = "error", str(e) or type(e).__name__, time.time()
        finally:
            if tmp and os.path.exists(tmp):
                os.remove(tmp)
            if self._on_job and j.status in ("done", "error"):
                try:
                    self._on_job(j)
                except Exception:  # noqa: BLE001
                    pass
            with self._lock:
                j.payload = None
                self._live -= 1
                self._pump()

    def _end_run(self):
        run, self._run = self._run, None
        done = [j for j in run["jobs"] if j.status == "done"]
        if not done:
            return
        wall = time.time() - run["t0"]
        out_s = sum(j.out_s for j in done)
        ops = {}
        for j in done:
            for k, v in j.ops.items():
                ops[k] = ops.get(k, 0) + v
        work = sum(j.finished - j.started for j in done)
        known = sum(ops.get(k, 0) for k in compose.OP_PARTS)
        self._run_n += 1
        self._last_run = {
            "n": self._run_n, "creatives": len(done), "errors": sum(j.status == "error" for j in run["jobs"]),
            "at_once": run["at_once"], "wall_seconds": round(wall, 2), "work_seconds": round(work, 2),
            "seconds_per_creative": round(wall / len(done), 2), "output_seconds_total": round(out_s, 1),
            "realtime_factor": round(wall / out_s, 3) if out_s else None,
            "creatives_per_min": round(len(done) / (wall / 60), 1) if wall > 0 else None,
            "fast_joins": sum(j.joins.get("copy", 0) for j in done),
            "reencoded_joins": sum(j.joins.get("reencode", 0) for j in done),
            "fallback_reason": next((j.joins["why"] for j in done if j.joins.get("why")), ""),
            "ops": {k: (round(v, 2) if isinstance(v, float) else v) for k, v in ops.items()},
            "other_seconds": round(max(0.0, work - known), 2)}
        if self._on_run:
            try:
                self._on_run(self._last_run)
            except Exception:  # noqa: BLE001
                pass
