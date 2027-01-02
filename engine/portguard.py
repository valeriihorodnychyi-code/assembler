"""2.37.1 · An Assembler that hung keeps the port: it still takes connections but answers nothing, so a new one could not start and the
old page said «stopped». At the start: who holds the port? A live copy → open it. A hung one of ours → close it and start. Somebody
else's program is never touched. packaging/launcher.py has its own copy of these checks (it runs before the code is loaded)."""
import os
import signal
import socket
import subprocess
import time
import urllib.error
import urllib.request

OURS = ("assembler", "server.app", "captions_studio")


def busy(port):
    try:
        with socket.create_connection(("127.0.0.1", port), timeout=1.5):
            return True
    except OSError:
        return False


def answers(port, tries=3, wait=5.0):
    """Any answer counts. /api/queue goes through the worker threads too: a server with all of them stuck is hung as well."""
    for _ in range(tries):
        try:
            with urllib.request.urlopen(f"http://127.0.0.1:{port}/api/queue", timeout=wait) as r:
                r.read(1)
            return True
        except urllib.error.HTTPError:
            return True
        except Exception:  # noqa: BLE001
            time.sleep(0.5)
    return False


def _run(cmd):
    try:
        return subprocess.run(cmd, capture_output=True, text=True, timeout=10).stdout
    except (OSError, subprocess.SubprocessError):
        return ""


def holders(port):
    """Our own processes that LISTEN on the port (the browser connected to it is not one)."""
    out = []
    for p in _run(["lsof", "-nP", f"-tiTCP:{port}", "-sTCP:LISTEN"]).split():
        if p.isdigit() and int(p) != os.getpid() and any(k in _run(["ps", "-o", "command=", "-p", p]).lower() for k in OURS):
            out.append(int(p))
    return out


def free(port):
    for pid in holders(port):
        print(f"[assembler] a hung copy holds the port {port} (process {pid}) — closing it", flush=True)
        for sig in (getattr(signal, "SIGUSR1", None), signal.SIGTERM, signal.SIGKILL):   # USR1: it writes down what it was stuck on
            if sig is None:
                continue
            try:
                os.kill(pid, sig)
            except OSError:
                break
            time.sleep(1.0)
    for _ in range(20):
        if not busy(port):
            return True
        time.sleep(0.25)
    return False


def check(port):
    """-> "start" (go on), "open" (a live copy is there), "busy" (the port is taken by somebody else)."""
    if not busy(port):
        return "start"
    if answers(port):
        return "open"
    return "start" if free(port) else "busy"


def note_hangs():
    """kill -USR1 → where every thread stands goes to ~/.assembler/hang.txt."""
    try:
        import faulthandler
        d = os.path.join(os.path.expanduser("~"), ".assembler")
        os.makedirs(d, exist_ok=True)
        p = os.path.join(d, "hang.txt")
        if os.path.exists(p) and os.path.getsize(p):   # what the last hung copy wrote stays
            os.replace(p, os.path.join(d, "hang_last.txt"))
        note_hangs.f = open(os.path.join(d, "hang.txt"), "w", encoding="utf-8")
        faulthandler.register(signal.SIGUSR1, file=note_hangs.f, all_threads=True)
    except Exception:  # noqa: BLE001
        pass
