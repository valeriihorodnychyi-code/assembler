"""✦ Kinetic word effects (Wave / Shake / Ladder) and the 🎞 kinetic frame rate (engine/lyrics.py, compose)."""
import glob, json, os, subprocess, sys, tempfile
sys.path.insert(0, os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
from engine import lyrics, compose  # noqa: E402

STY = json.load(open(sorted(glob.glob(os.path.join(os.path.dirname(__file__), "..", "styles", "*.json")))[0]))
STY["lyrics"] = {"enabled": True}
WORDS = [{"word": "starts", "start": 0.2, "end": 0.6}, {"word": "Monday", "start": 0.6, "end": 2.8, "fx": "wave"}]


def test_fx_formulas():
    assert lyrics.fx_char("none", 1, 0.5, 0, 6) == (0.0, 0.0, 1.0)
    dx, dy, k = lyrics.fx_char("wave", 1, 0.2, 1, 6); assert dx == 0 and abs(dy) <= 0.14 and k == 1
    assert lyrics.fx_char("shake", 1, 0.3, 2, 6) == lyrics.fx_char("shake", 1, 0.31, 2, 6)   # holds 1/14 s
    assert 1.0 <= lyrics.fx_char("ladder", 1, 0.1, 0, 6)[2] <= 1.32


def test_layout_marks_the_word_and_accent_motion():
    lay = lyrics.build_lyric_events(WORDS, STY)[-1]["lyric"]
    m = [w for w in lay["words"] if w["text"] == "Monday"][0]
    assert m["fx"] == "wave" and m["t0"] == 0.6
    st2 = dict(STY, accent={"motion": "shake", "motion_amt": 1.5})
    w2 = [dict(WORDS[0], accent=True), {"word": "Monday", "start": 0.6, "end": 2.8}]
    lay2 = lyrics.build_lyric_events(w2, st2)[-1]["lyric"]
    assert [w.get("fx") for w in lay2["words"]] == ["shake", None] and lay2["words"][0]["fxa"] == 1.5


def test_hand_sizes_of_line_and_block():
    sizes = lambda ws: [p["size"] for p in lyrics.build_lyric_events(ws, STY)[-1]["lyric"]["words"]]
    base = sizes(WORDS)
    small = sizes([dict(WORDS[0], lsb=0.5), WORDS[1]])
    assert all(abs(a - b * 0.5) < 0.2 for a, b in zip(small, base))
    line = sizes([dict(WORDS[0], lsl=0.5), WORDS[1]])
    assert abs(line[0] - base[0] * 0.5) < 0.2
    big = lyrics.build_lyric_events([dict(WORDS[0], lsb=4), WORDS[1]], STY)[-1]["lyric"]
    x0, x1 = lyrics._xext(big["words"])
    assert x1 - x0 <= lyrics.REF_W   # growing stops at the frame width


def test_resized_word_stays_in_place():
    mid = lambda p: (lyrics._xext([p])[0] + lyrics._xext([p])[1]) / 2
    a = lyrics.build_lyric_events(WORDS, STY)[-1]["lyric"]["words"]
    b = lyrics.build_lyric_events([WORDS[0], dict(WORDS[1], lsc=0.6)], STY)[-1]["lyric"]["words"]
    assert [p["ln"] for p in a] == [p["ln"] for p in b]   # no re-breaking
    assert abs((a[1]["y"] - a[1]["size"] * 0.35) - (b[1]["y"] - b[1]["size"] * 0.35)) < 1
    if sum(p["ln"] == a[1]["ln"] for p in a) == 1:
        assert abs(mid(a[1]) - mid(b[1])) < 1


def test_hand_moved_block_keeps_the_height_it_was_seen_at():
    faces = [{"t": 1.0, "b": [[0.0, 0.0, 1.0, 1.0]]}]
    st2 = dict(STY, lyrics={"enabled": True, "faces": faces})
    lay = lyrics.build_lyric_events([dict(WORDS[0], lpos={"dx": 0, "dy": 0, "yc": 0.3}), WORDS[1]], st2)[-1]["lyric"]
    assert lay["yc"] == 0.3


def test_render_moves_and_fps_steps():
    d = tempfile.mkdtemp()
    src = os.path.join(d, "b.mp4")
    subprocess.run(["ffmpeg", "-nostdin", "-v", "error", "-y", "-f", "lavfi", "-i", "color=c=black:s=1080x1920:r=30:d=3",
                    "-c:v", "libx264", "-pix_fmt", "yuv420p", src], check=True)
    for fps, want in ((12, 12), (0, 20)):
        sty = dict(STY, lyrics={"enabled": True, "fps": fps})
        out = compose.render(src, WORDS, [{"start": 0, "end": None, "style": sty}], ["9:16"], os.path.join(d, str(fps)), alpha=True)[0]
        md5 = subprocess.run(["ffmpeg", "-nostdin", "-v", "error", "-ss", "1", "-t", "1", "-i", out, "-an", "-vf", "scale=270:-1,format=rgba",
                              "-f", "framemd5", "-"], capture_output=True, text=True).stdout
        n = len(set(l.split(",")[-1] for l in md5.splitlines() if l and not l.startswith("#")))
        assert (n == want) if fps else (n >= want), (fps, n)


def test_plain_caption_effects_and_marker():
    from engine import subtitles, styles as st
    from PIL import Image
    sty = json.load(open(os.path.join(os.path.dirname(__file__), "..", "styles", "Clean White.json")))
    w = [{"word": "your", "start": 0.2, "end": 0.5}, {"word": "plan", "start": 0.5, "end": 0.9, "fx": "wave"},
         {"word": "Monday", "start": 1.3, "end": 2.8, "fx": "marker"}]
    e, s = compose.build_timeline(w, [{"start": 0, "end": None, "style": sty}], fmt="9:16")[-1]
    assert subtitles.event_has_fx(e, s)
    d = tempfile.mkdtemp(); f = st.resolve_font(s.get("font_name"))
    px = []
    for t in (1.32, 1.5, 2.0):
        p = os.path.join(d, f"{t}.png"); subtitles.render_subtitle_png(e, p, 1080, 1920, f, s, 1.0, fx_t=t)
        px.append(Image.open(p).tobytes())
    assert px[0] != px[1] != px[2]          # the wave moves, the marker grows
    assert lyrics.fx_marker(0) == 0 and lyrics.fx_marker(1) == 1


def test_effect_speed_and_frame_rate():
    assert lyrics.fx_tau(0.30, 1, 0) == 0.30
    assert abs(lyrics.fx_tau(0.30, 2, 0) - 0.60) < 1e-9
    assert abs(lyrics.fx_tau(0.30, 1, 12) - 3 / 12) < 1e-9      # stepped «on twos»
    lay = lyrics.build_lyric_events([WORDS[0], dict(WORDS[1], fxs=1.5, fxf=12)], STY)[-1]["lyric"]
    m = [w for w in lay["words"] if w["text"] == "Monday"][0]
    assert m["fxs"] == 1.5 and m["fxf"] == 12


def test_play_once_rests_after_one_pass():
    assert lyrics.fx_char("ladder", 1, 5.0, 0, 6, once=True) == (0.0, 0.0, 1.0)
    assert lyrics.fx_char("ladder", 1, 0.2, 0, 6, once=True)[2] > 1.0
    assert lyrics.fx_char("wave", 1, 3.0, 2, 6, once=True) == (0.0, 0.0, 1.0)
    assert lyrics.fx_char("shake", 1, 1.0, 1, 6, once=True) == (0.0, 0.0, 1.0)
    lay = lyrics.build_lyric_events([WORDS[0], dict(WORDS[1], fxo=True)], STY)[-1]["lyric"]
    assert [w for w in lay["words"] if w["text"] == "Monday"][0]["fxo"] is True


def test_hand_moved_block_lands_where_dropped_and_word_size():
    sty = dict(STY, lyrics={"enabled": True, "safe": {"l": 0.1, "t": 0.1, "r": 0.1, "b": 0.2}})
    base = lyrics.build_lyric_events(WORDS, sty)[-1]["lyric"]
    moved = lyrics.build_lyric_events([dict(WORDS[0], lpos={"dx": 60, "dy": -40}), WORDS[1]], sty)[-1]["lyric"]
    for a, b in zip(base["words"], moved["words"]):
        assert abs((b["x"] - a["x"]) - 60) < 0.2 and abs((b["y"] - a["y"]) + 40) < 0.2   # exactly the drag, after Safe
    far = lyrics.build_lyric_events([dict(WORDS[0], lpos={"dx": 5000, "dy": 0}), WORDS[1]], sty)[-1]["lyric"]
    xe = lyrics._xext(far["words"], lyrics.REF_W)
    assert xe[1] <= lyrics.REF_W + 0.5                    # but never off the frame
    big = lyrics.build_lyric_events([WORDS[0], dict(WORDS[1], lsc=1.5)], STY)[-1]["lyric"]
    b0 = [w for w in base["words"] if w["text"] == "Monday"][0]["size"]
    assert abs([w for w in big["words"] if w["text"] == "Monday"][0]["size"] / max(1, [w for w in lyrics.build_lyric_events(WORDS, STY)[-1]["lyric"]["words"] if w["text"] == "Monday"][0]["size"]) - 1.5) < 0.05


def test_kinetic_hero_motion_for_key_words():
    sty = dict(STY, lyrics={"enabled": True, "hero_fx": {"motion": "ladder", "motion_amt": 1.2, "motion_once": True}})
    w = [{"word": "starts", "start": 0.2, "end": 0.6, "lrole": "mid"}, {"word": "Monday", "start": 0.6, "end": 2.8, "lrole": "hero"},
         {"word": "now", "start": 2.8, "end": 3.0, "lrole": "small", "fx": "wave"}]
    lay = lyrics.build_lyric_events(w, sty)[-1]["lyric"]
    by = {x["text"]: x for x in lay["words"]}
    assert by["Monday"]["fx"] == "ladder" and by["Monday"]["fxa"] == 1.2 and by["Monday"].get("fxo")
    assert by["now"]["fx"] == "wave" and by["starts"].get("fx") is None   # its own wins · not a key word → none


def test_block_in_out_steps_at_the_kinetic_frame_rate():
    from PIL import Image
    d = tempfile.mkdtemp()
    Image.new("RGBA", (108, 192), (255, 255, 255, 255)).save(os.path.join(d, "a.png"))
    smooth = compose._caption_io([("a.png", 1.0)], 0.0, (0.0, 1.0, True), {"in": "rise", "io": 0.4}, d, 0, 0.1)
    stepped = compose._caption_io([("a.png", 1.0)], 0.0, (0.0, 1.0, True), {"in": "rise", "io": 0.4}, d, 1, 0.1, fps=10)
    io_s = [x for x in smooth if "_io" in x[0]]; io_t = [x for x in stepped if "_io" in x[0]]
    assert len(io_s) >= 10 and len(io_t) == 3 and all(abs(x[1] - 0.1) < 1e-6 for x in io_t)
    assert abs(sum(x[1] for x in stepped) - 1.0) < 1e-6


def test_move_and_look_mix():
    assert lyrics.fx_pulse(1, 0.2) > 1.0 and lyrics.fx_pulse(1, 0.6, once=True) == 1.0
    assert lyrics.fx_flicker(1, 2.0, once=True) == 1.0 and 0 < lyrics.fx_glow(1, 0.2) <= 1.5
    sty = dict(STY, lyrics={"enabled": True, "mid_fx": {"motion": "wave", "motion2": "glow"}, "hero_fx": {"motion": "marker"}})
    w = [{"word": "starts", "start": 0.2, "end": 0.6, "lrole": "mid"}, {"word": "Monday", "start": 0.6, "end": 2.8, "lrole": "hero", "fx": "ladder", "fx2": "pulse"},
         {"word": "now", "start": 2.8, "end": 3.2, "lrole": "hero"}]
    by = {x["text"]: x for x in lyrics.build_lyric_events(w, sty)[-1]["lyric"]["words"]}
    assert (by["starts"].get("fx"), by["starts"].get("fx2")) == ("wave", "glow")          # A motion + look
    assert (by["Monday"].get("fx"), by["Monday"].get("fx2")) == ("ladder", "pulse")       # its own wins
    assert (by["now"].get("fx"), by["now"].get("fx2")) == (None, "marker")                # an older «marker» motion → the look
    ev = lyrics.build_lyric_events(w, sty)[-1]
    d = tempfile.mkdtemp(); a = os.path.join(d, "a.png"); b = os.path.join(d, "b.png")
    lyrics.render_png(ev, a, 1080, 1920, sty, fx_t=1.0); lyrics.render_png(ev, b, 1080, 1920, sty, fx_t=1.3)
    from PIL import Image
    assert Image.open(a).tobytes() != Image.open(b).tobytes()


def test_hero_gradient_two_colours():
    """🌈 2.2.47: A⁺ «gradient ↓» — every key word goes from colour 1 (top) to colour 2 (bottom)."""
    import tempfile
    from engine import compose, lyrics, styles as st
    from PIL import Image
    ws = [{"word": w, "start": 0.2 + i * 0.3, "end": 0.45 + i * 0.3} for i, w in enumerate("lose 25 pounds by Christmas".split())]
    style = st.normalize({"lyrics": {"enabled": True, "look": "bold_sans", "hero_grad": "v", "shadow": {"enabled": False},
                                     "stroke": {"width": 0}, "stroke_custom": True,
                                     "colors": {"hero": [[255, 0, 0, 255], [0, 0, 255, 255]]}}})
    ev = [e for e, _ in compose.build_timeline(ws, [{"start": 0, "end": None, "style": style}])][-1]
    hero = [p for p in ev["lyric"]["words"] if p["role"] == "hero"]
    assert hero and all(p.get("grad") and p["grad"][2] == "v" for p in hero)
    out = tempfile.mktemp(suffix=".png")
    lyrics.render_png(ev, out, 1080, 1920, style)
    im = Image.open(out).convert("RGBA")
    px = [im.getpixel((x, y)) for x in range(0, 1080, 3) for y in range(0, 1920, 3)]
    reds = [p for p in px if p[3] > 250 and p[0] > 200 and p[2] < 60]
    blues = [p for p in px if p[3] > 250 and p[2] > 200 and p[0] < 60]
    mixed = [p for p in px if p[3] > 250 and 90 < p[0] < 170 and 90 < p[2] < 170]
    assert reds and blues and mixed, "red tops, blue bottoms and the blend in between"
