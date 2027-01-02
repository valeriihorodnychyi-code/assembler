"""2.37.1 · A hung copy of Assembler holds the port: it is closed, a live one is opened, another program is left alone."""
import os
import socket
import subprocess
import sys
import time

import pytest

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
sys.path.insert(0, ROOT)
from engine import portguard as P  # noqa: E402

HUNG = "import socket,time; s=socket.socket(); s.bind(('127.0.0.1',{p})); s.listen(50); time.sleep(60)  # {n}"
LIVE = "import http.server as h; h.HTTPServer(('127.0.0.1',{p}),h.BaseHTTPRequestHandler).serve_forever()  # server.app"


@pytest.fixture
def proc():
    made = []

    def run(code, name="server.app"):
        s = socket.socket(); s.bind(("127.0.0.1", 0)); port = s.getsockname()[1]; s.close()
        p = subprocess.Popen([sys.executable, "-c", code.format(p=port, n=name)], stderr=subprocess.DEVNULL)
        made.append(p)
        for _ in range(50):
            if P.busy(port):
                break
            time.sleep(.1)
        return p, port
    yield run
    for p in made:
        p.kill()
        p.wait()


@pytest.fixture(autouse=True)
def quick(monkeypatch):
    a = P.answers
    monkeypatch.setattr(P, "answers", lambda port: a(port, 1, 1.0))


def fake_lsof(monkeypatch, pid, cmd):
    monkeypatch.setattr(P, "_run", lambda c: f"{pid}\n" if c[0] == "lsof" else cmd)


def test_free_port_starts():
    s = socket.socket(); s.bind(("127.0.0.1", 0)); port = s.getsockname()[1]; s.close()
    assert P.check(port) == "start"


def test_live_copy_is_opened(proc):
    p, port = proc(LIVE)
    assert P.check(port) == "open" and p.poll() is None


def test_hung_copy_is_closed(proc, monkeypatch):
    p, port = proc(HUNG)
    fake_lsof(monkeypatch, p.pid, "python3 -m server.app")
    import threading
    threading.Thread(target=p.wait, daemon=True).start()
    assert P.check(port) == "start"


def test_watch_restarts_only_a_silent_server(monkeypatch):
    class Done(Exception):
        pass

    def run(answers, busy):
        seq, n, hit = iter(answers), [0], []

        def ans(_):
            n[0] += 1
            try:
                return next(seq)
            except StopIteration:
                raise Done
        monkeypatch.setattr(P, "answers", ans)
        monkeypatch.setattr(P.time, "sleep", lambda s: None)
        monkeypatch.setattr(P, "report", lambda *a, **k: None)
        try:
            P.watch(1, lambda: busy, lambda: hit.append(1), every=5, grace=12, long=60)
        except Done:
            pass
        return n[0] if hit else 0
    assert run([True] * 20, (False, 0)) == 0
    assert run([False, True] * 10, (False, 0)) == 0          # one slow answer is nothing
    assert run([False] * 30, (False, 0)) == 4
    assert 8 < run([False] * 30, (False, 2)) < 14            # a request is being served: longer
    assert run([False] * 200, (True, 0)) == 0                # a render is never cut


def test_another_program_is_left_alone(proc, monkeypatch):
    p, port = proc(HUNG)
    fake_lsof(monkeypatch, p.pid, "/usr/bin/other-thing")
    assert P.check(port) == "busy" and p.poll() is None
