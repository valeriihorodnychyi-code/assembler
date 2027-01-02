"""2.37.1 · An Assembler that hung keeps the port: it still takes connections but answers nothing, so a new one could not start and the
old page said «stopped». At the start: who holds the port? A live copy → open it. A hung one of ours → close it and start. Somebody
else's program is never touched. packaging/launcher.py has its own copy of these checks (it runs before the code is loaded)."""
import json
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


def version(port):
    """Which version is running there: the .app and run.command share the port, and it may be the other one."""
    try:
        with urllib.request.urlopen(f"http://127.0.0.1:{port}/api/info", timeout=5) as r:
            return str(json.load(r).get("version") or "")
    except Exception:  # noqa: BLE001
        return ""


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


def more_files(n=4096):
    """The .app starts with 256 open files at most (run.command sets 4096): connections count too, and with none left it stops answering."""
    try:
        import resource
        soft, hard = resource.getrlimit(resource.RLIMIT_NOFILE)
        want = n if hard == resource.RLIM_INFINITY else min(n, hard)
        if soft < want:
            resource.setrlimit(resource.RLIMIT_NOFILE, (want, hard))
    except Exception:  # noqa: BLE001
        pass


def report(port, **state):
    """What the server looked like when it stopped answering → the log and ~/.assembler/hang_last.txt."""
    import faulthandler
    rows = [time.strftime("%Y-%m-%d %H:%M:%S") + "  no answer on the port " + str(port), " ".join(f"{k}={v}" for k, v in state.items())]
    try:
        rows.append(f"open files: {len(os.listdir('/dev/fd'))}")
    except OSError as e:
        rows.append(f"open files: {e}")
    print("[assembler] " + " · ".join(rows), flush=True)
    try:
        with open(os.path.join(os.path.expanduser("~"), ".assembler", "hang_last.txt"), "w", encoding="utf-8") as f:
            f.write("\n".join(rows) + "\n\n")
            f.flush()
            faulthandler.dump_traceback(file=f, all_threads=True)
    except Exception:  # noqa: BLE001  (no file left to open: the log has the rows)
        pass


def watch(port, busy_now, restart, every=30.0, grace=90.0, long=300.0):
    """2.37.2 · the server looks at itself: after the Mac slept it could stand idle and answer nothing. No answer for `grace` s → restart
    (the page goes on by itself). While something is being made it waits: `long` s for a request, a render is never cut."""
    time.sleep(every)
    bad = 0.0
    while True:
        render, requests = busy_now()
        t = time.monotonic()
        if answers(port):
            bad = 0.0
            time.sleep(every)
            continue
        bad += min(20.0, time.monotonic() - t)   # the Mac may have slept in the middle of a check
        if not render and bad >= (long if requests else grace):
            report(port, render=render, requests=requests, silent=round(bad))
            restart()
            return
        time.sleep(min(every, 5.0))
        bad += min(every, 5.0)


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
