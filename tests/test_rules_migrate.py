"""2.24.1: an old local caption_rules.json with min_number 2 («seven min» stays words) moves to 1, once."""
import json, os, sys
sys.path.insert(0, os.path.join(os.path.dirname(__file__), ".."))
import server.app as A


def test_old_min_number_moves_to_digits_once(tmp_path, monkeypatch):
    monkeypatch.setenv("CS_CAPTION_RULES", os.environ.get("CS_CAPTION_RULES", ""))   # restored after the test
    local = tmp_path / "caption_rules.json"
    local.write_text(json.dumps({"text_rules": {"en": {"numbers": True, "min_number": 2}}, "keep_together": ["Mine"]}))
    monkeypatch.setattr(A, "_custom_styles_dir", lambda: str(tmp_path / "styles"))
    A._apply_caption_rules_path()
    d = json.loads(local.read_text())
    assert d["text_rules"]["en"]["min_number"] == 1 and "min_number_1" in d["_migrated"]
    assert "Mine" in d["keep_together"] and "Tai Chi" in d["keep_together"]
    d["text_rules"]["en"]["min_number"] = 2           # the user sets it back on purpose → it stays
    local.write_text(json.dumps(d))
    A._apply_caption_rules_path()
    assert json.loads(local.read_text())["text_rules"]["en"]["min_number"] == 2
