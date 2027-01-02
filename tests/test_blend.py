"""2.37.0 · Difference: marker letters -> a mask, white on dark and dark on light, other captions untouched.

Run from the repo root:   python3 -m pytest tests/test_blend.py
"""
import os
import re
import subprocess
import sys

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
sys.path.insert(0, ROOT)
os.chdir(ROOT)
from PIL import Image  # noqa: E402
from engine import blend as B, compose as C, lyrics as L, styles as st  # noqa: E402


def words(t, d=.3):
    return [{"word": w, "start": round(i * d, 2), "end": round(i * d + d - .02, 2)} for i, w in enumerate(t.split())]


def test_where_it_is_on():
    assert B.mode(st.load_style("Difference")) == "all"
    assert B.mode(st.load_style("Bone + Gold")) == ""
    assert B.mode({"blend": "all"}, {"chat": {"x": 1}}) == ""
    k = {"lyrics": {"enabled": True, "look": "difference"}}
    assert B.mode(k) == "key" and B.mode(k, {"lyric": {"words": []}}) == "key"
    assert B.mode({"lyrics": {"enabled": True, "look": "gold_hero"}}) == ""


def test_prep_leaves_the_source_alone():
    s = st.load_style("Difference")
    was = repr(s)
    _, o = B.prep({"lines": []}, s)
    assert repr(s) == was and tuple(o["text_color"]) == B.MARK
    e = {"lyric": {"words": [{"role": "hero", "color": [1, 2, 3, 255]}, {"role": "mid", "color": [4, 5, 6, 255]}]}}
    q, _ = B.prep(e, {"lyrics": {"enabled": True, "look": "difference"}})
    assert [tuple(w["color"]) for w in q["lyric"]["words"]] == [B.MARK, (4, 5, 6, 255)]
    assert e["lyric"]["words"][0]["color"] == [1, 2, 3, 255]


def test_split_keeps_white_and_takes_the_marker():
    im = Image.new("RGBA", (30, 10), (0, 0, 0, 0))
    im.paste((255, 255, 255, 255), (0, 0, 10, 10))
    im.paste(B.MARK, (10, 0, 20, 10))
    rest, mask = B.split(im)
    assert rest.getpixel((5, 5)) == (255, 255, 255, 255) and mask.getpixel((5, 5)) == 0
    assert rest.getpixel((15, 5))[3] == 0 and mask.getpixel((15, 5)) == 255
    assert B.split(Image.new("RGBA", (4, 4)))[1] is None


def test_only_the_blended_captions_are_split(tmp_path):
    d = str(tmp_path)
    for i in (0, 1):
        Image.new("RGBA", (200, 200), B.MARK).save(f"{d}/sub_{i}.png")
    open(f"{d}/subs.txt", "w").write("file 'sub_0.png'\nduration 1.000\nfile 'sub_1.png'\nduration 1.000\nfile 'sub_1.png'\n")
    txt, _ = B.split_track(d, f"{d}/subs.txt", {0})
    assert re.findall(r"file '(.+)'", open(txt).read()) == ["m_sub_0.png", "m_blank.png", "m_blank.png"]
    assert Image.open(f"{d}/sub_1.png").getpixel((9, 9)) == B.MARK


def _letters(tmp, bg, style, edge=50):
    """The mean brightness of the letters over a flat background."""
    src, out = f"{tmp}/s.mp4", f"{tmp}/o.mp4"
    subprocess.run(["ffmpeg", "-v", "error", "-y", "-f", "lavfi", "-i", f"color={bg}:s=1080x1920:r=30:d=1", "-pix_fmt", "yuv420p", src], check=True)
    ev = C.build_timeline([{"word": "MMMM", "start": 0, "end": .95}], [{"start": 0, "end": None, "style": style}], fmt="9:16")
    C.render_format(src, ev, "9:16", out, str(tmp))
    subprocess.run(["ffmpeg", "-v", "error", "-y", "-ss", "0.6", "-i", out, "-frames:v", "1", f"{tmp}/f.png"], check=True)
    im = Image.open(f"{tmp}/f.png").convert("L")
    b = im.getpixel((5, 5))
    px = [v for v in im.getdata() if abs(v - b) > edge]
    assert len(px) > 3000, (bg, b, len(px))
    return sum(px) / len(px), b


def test_light_on_dark_and_dark_on_light(tmp_path):
    s = st.load_style("Difference")
    for bg, light in (("0x101010", True), ("0x808080", True), ("0xf0f0f0", False)):
        v, b = _letters(tmp_path, bg, s)
        assert (v > b + 70) if light else (v < b - 70), (bg, v, b)


def test_the_letters_have_the_opposite_colour(tmp_path):
    """2.37.3: on coral they are turquoise, not white and not black."""
    _letters(tmp_path, "0xd9604c", st.load_style("Difference"), edge=8)
    im = Image.open(f"{tmp_path}/f.png").convert("RGB")
    r, g, b = max(im.getcolors(3000000), key=lambda c: c[0] if c[1][2] > c[1][0] + 60 else 0)[1]
    assert g > 200 and b > 200 and r < 140, (r, g, b)


def test_js_has_the_same_numbers():
    js = open(os.path.join(ROOT, "web/js/31_blend.js"), encoding="utf-8").read()
    assert f"BL_STEP={B.STEP}, BL_FINE={B.FINE}, BL_GAIN={B.GAIN}, BL_LIGHT={B.LIGHT}, BL_DARK={B.DARK}," in js
    for n in ("1.35", ".62", ".55", ".92", ".68", ".05"):
        assert n in js and n in (B.M_FF + B.T_FF), n
    k = open(os.path.join(ROOT, "web/js/02_kinetic.js"), encoding="utf-8").read()
    for look, cfg in L.LOOKS.items():
        row = re.search(r"^  " + look + r":\{.*$", k, re.M)
        assert row and ("blend:1" in row.group(0)) == bool(cfg.get("blend")), look
