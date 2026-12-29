"""2.26.0: a standard preset is overwritten in place («+» in the name), a ★ copy with the same name no longer hides it."""
import json, os, sys
sys.path.insert(0, os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
from engine import styles as st


def test_plus_name_overwrites(tmp_path):
    d = str(tmp_path)
    open(os.path.join(d, "Title - Caps + Script.json"), "w").write("{}")
    st.save_style("Title - Caps + Script", {"font_size": 77}, styles_dir=d)
    assert os.listdir(d) == ["Title - Caps + Script.json"]
    assert json.load(open(os.path.join(d, "Title - Caps + Script.json")))["font_size"] == 77
    assert st.delete_style("Title - Caps + Script", styles_dir=d) and not os.listdir(d)


def test_every_standard_name_survives():
    root = os.path.join(os.path.dirname(os.path.dirname(os.path.abspath(__file__))), "styles")
    for f in os.listdir(root):
        if f.endswith(".json"):
            assert st.safe_name(f[:-5]) == f[:-5]
    assert "/" not in st.safe_name("../../x")


def test_official_moves_the_custom_copy(tmp_path, monkeypatch):
    from server import app as A
    off, cus, home = (str(tmp_path / x) for x in ("off", "cus", "home"))
    for p in (off, cus, os.path.join(home, "styles"), os.path.join(home, "root", ".git")):
        os.makedirs(p)
    monkeypatch.setattr(st, "OFFICIAL_STYLES_DIR", off); monkeypatch.setattr(st, "STYLES_DIR", cus)
    monkeypatch.setattr(A, "_ASSEMBLER_HOME", home); monkeypatch.setattr(A, "ROOT", os.path.join(home, "root"))
    for p in (off, cus, os.path.join(home, "styles")):
        json.dump({"font_size": 50}, open(os.path.join(p, "P.json"), "w"))
    assert st.shadowed_names() == ["P"]
    r = A.post_official_style(A.SaveStyle(name="P", style={"font_size": 91}))
    assert r["moved"] == 2 and st.shadowed_names() == [] and st.load_style("P")["font_size"] == 91
    assert len(os.listdir(os.path.join(home, "styles_trash"))) == 2


def test_app_build_cannot_touch_standard(tmp_path, monkeypatch):
    import pytest
    from fastapi import HTTPException
    from server import app as A
    monkeypatch.setattr(A, "ROOT", str(tmp_path))
    with pytest.raises(HTTPException):
        A.post_official_style(A.SaveStyle(name="P", style={}))
