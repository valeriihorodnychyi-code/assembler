"""2.30.0: updates from Google Drive: only signed ones, only newer ones, the old code stays for a rollback."""
import json, os, subprocess, sys
import pytest
ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
sys.path.insert(0, ROOT); sys.path.insert(0, os.path.join(ROOT, "tools"))
from engine import ed25519, selfupdate as su
import publish_update as pu


def test_ed25519_rfc8032():
    for sk, pk, msg, sig in (
        ("9d61b19deffd5a60ba844af492ec2cc44449c5697b326919703bac031cae7f60", "d75a980182b10ab7d54bfed3c964073a0ee172f3daa62325af021a68f707511a", "",
         "e5564300c360ac729086e2cc806e828a84877f1eb8e5d974d873e065224901555fb8821590a33bacc61e39701cf9b46bd25bf5f0595bbe24655141438e7a100b"),
        ("4ccd089b28ff96da9db6c346ec114e0f5b8a319f35aba624da8cf6ed4fb8a6fb", "3d4017c3e843895a92b70aa74d1b7ebc9c982ccf2ec4968cc0cd55f12af4660c", "72",
         "92a009a9f0d4cab8720e820b5f642540a2b27b5416503f8fb3762223ebdb69da085ac1e43e15996e458f3613d0f11d8c387b2eaeb4302aeeb00d291612bb0c00")):
        sk, pk, msg, sig = map(bytes.fromhex, (sk, pk, msg, sig))
        assert ed25519.public_key(sk) == pk and ed25519.sign(sk, msg) == sig and ed25519.verify(pk, msg, sig)
        assert not ed25519.verify(pk, msg + b"x", sig) and not ed25519.verify(pk, msg, sig[:-1] + bytes([sig[-1] ^ 1]))


@pytest.fixture
def mac(tmp_path, monkeypatch):
    """A repo with version 9.9.9 in main, a Drive folder, and a Mac with 1.0.0 installed."""
    repo, lib, home = tmp_path / "repo", tmp_path / "Assembler Library", tmp_path / "home"
    for d in ("engine", "server", "web"):
        (repo / d).mkdir(parents=True)
    (repo / "server/app.py").write_text("x = 1\n"); (repo / "web/index.html").write_text("<html>"); (repo / "engine/a.py").write_text("y = 2\n")
    (repo / "version.json").write_text('{"version": "9.9.9"}'); (repo / "CHANGELOG.md").write_text("## Releases\n\n- **2026-12-29** — **New.** Things (9.9.9)\n")
    sk = b"\x07" * 32
    (repo / "engine/update_pubkey.txt").write_text(ed25519.public_key(sk).hex()); (tmp_path / "key.json").write_text(json.dumps({"secret": sk.hex()}))
    g = lambda *a: subprocess.check_call(["git", "-C", str(repo), "-c", "user.name=t", "-c", "user.email=t@t", *a], stdout=subprocess.DEVNULL)
    g("init", "-q", "-b", "main"); g("add", "-A"); g("commit", "-qm", "x")
    lib.mkdir(); code = home / "code"; (code / "server").mkdir(parents=True); (code / "server/app.py").write_text("old = 1\n"); (code / "version.json").write_text('{"version": "1.0.0"}')
    monkeypatch.setattr(pu, "ROOT", str(repo)); monkeypatch.setattr(su, "HOME", str(home)); monkeypatch.setattr(su, "CODE_HOME", str(code)); monkeypatch.setattr(su, "ROOT", str(code))
    monkeypatch.setattr(su, "PUBKEY_FILE", str(repo / "engine/update_pubkey.txt")); monkeypatch.setattr(su, "_found", {"dir": None}); monkeypatch.setattr(su, "drive_dirs", lambda: [])
    monkeypatch.setenv("CS_LIBRARY_DIR", str(lib))
    return {"lib": lib, "code": code, "key": str(tmp_path / "key.json")}


def test_the_whole_way(mac):
    assert su.look()["state"] == "no_folder" and su.stage() is None
    pu.publish(str(mac["lib"]), key=mac["key"])
    i = su.look()
    assert i["state"] == "new" and i["version"] == "9.9.9" and i["can"] and "Things" in i["notes"] and not i["ready"]
    assert su.stage() == "9.9.9" and su.look()["ready"] and su.version_of(str(mac["code"])) == "1.0.0"   # ready, not in yet
    assert su.swap_ready() and su.version_of(str(mac["code"])) == "9.9.9" and su.version_of(str(mac["code"]) + ".prev") == "1.0.0"
    assert su.look()["state"] == "latest" and su.stage() is None and not su.swap_ready()
    assert not [x for x in os.listdir(su.HOME) if x.startswith("upd_")]


def test_a_foreign_or_broken_update_changes_nothing(mac):
    pu.publish(str(mac["lib"]), key=mac["key"]); d = mac["lib"] / "_update"; f = d / "latest.json"; m = json.loads(f.read_text())
    f.write_text(json.dumps(dict(m, version="99.0.0"))); assert su.look()["state"] == "bad"
    with pytest.raises(ValueError): su.stage()
    f.write_text(json.dumps(dict(m, sig=ed25519.sign(b"\x09" * 32, su.message(m)).hex()))); assert su.look()["state"] == "bad"
    f.write_text(json.dumps(m)); z = d / m["file"]; b = z.read_bytes(); z.write_bytes(b[:-3] + b"abc")
    with pytest.raises(ValueError): su.stage()
    assert su.version_of(str(mac["code"])) == "1.0.0" and not os.path.exists(str(mac["code"]) + ".ready")


def test_a_git_clone_is_left_alone(mac):
    pu.publish(str(mac["lib"]), key=mac["key"]); su.stage(); (mac["code"] / ".git").mkdir()
    assert not su.can_update() and not su.swap_ready() and not su.look()["can"]


def test_the_real_public_key_and_no_private_one_in_git():
    k = open(os.path.join(ROOT, "engine", "update_pubkey.txt")).read().strip()
    assert len(bytes.fromhex(k)) == 32
    assert "publish_key" not in subprocess.check_output(["git", "-C", ROOT, "ls-files"], text=True)
