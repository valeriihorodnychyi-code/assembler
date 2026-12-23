"""🎵 Lyrics (SUNO) mode: blocks, roles, layout, song text and the render."""
import os, sys, tempfile
sys.path.insert(0, os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
os.chdir(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))   # fonts/ is relative
from PIL import Image
from engine import compose, styles as st, lyrics as L, subtitles as S


def W(text, gap_after=None):
    out, t = [], 0.3
    for w in text.split():
        out.append({"word": w, "start": round(t, 2), "end": round(t + 0.3, 2)})
        t += 0.4 + ((gap_after or {}).get(w, 0))
    return out


def test_roles_pick_numbers_and_the_last_word():
    ws = W("Do this 7-minute Indoor Walking routine for Divas until Summer")
    r = L.auto_roles(ws)
    assert r[2] == "hero" and r[-1] == "hero" and r[0] == "small" and r.count("mid") == 2


def test_blocks_split_at_pauses_and_brk():
    ws = W("one two three four five six", {"three": 1.0})
    cfg = L.config({"lyrics": {"enabled": True}})
    assert [len(b) for b in L.split_blocks(ws, cfg)] == [3, 3]
    ws[0]["brk"] = "soft"
    assert [len(b) for b in L.split_blocks(ws, cfg)] == [1, 2, 3]


def test_layout_is_deterministic_and_overrides_work():
    ws = W("and my stamina has increased I'm stoked")
    cfg = L.config({"lyrics": {"enabled": True}})
    a, b = L.layout_block(ws, cfg), L.layout_block(ws, cfg)
    assert a == b, "same words → same layout (preview = render)"
    ws[1]["lrole"] = "hero"
    c = L.layout_block(ws, cfg)
    assert [p["role"] for p in c["words"]][1] == "hero"
    ws[0]["lseed"] = 12345
    ws[0]["lpos"] = {"dx": 50, "dy": -20}
    d = L.layout_block(ws, cfg)
    assert d["words"][0]["x"] != c["words"][0]["x"] or d["yc"] != c["yc"]
    assert all(abs(p["x"]) < 600 for p in d["words"]), "stays inside the frame"


def test_right_click_colour_of_a_big_word():
    ws = W("walking for Monday")
    ws[2]["lrole"] = "hero"
    A, B = [255, 0, 0, 255], [0, 0, 255, 255]
    def hero(lcol=None, **kw):
        w = [dict(x) for x in ws]
        if lcol:
            w[2]["lcol"] = lcol
        cfg = L.config({"lyrics": {"enabled": True, "colors": {"hero": kw.get("cols", [A, B])}, "hero_grad": kw.get("grad", "")}})
        return L.layout_block(w, cfg)["words"][-1]
    assert hero("1")["color"] == A and hero("1")["hc"] == "1" and hero("2")["color"] == B and hero("2")["hc"] == "2"
    assert hero("g")["grad"][:2] == [A, B] and hero("g")["hc"] == "g"
    assert hero("1", grad="v").get("grad") is None, "its own colour wins over the style's gradient"
    assert hero(grad="h")["hc"] == "g" and hero()["hc"] in ("1", "2") and hero()["color"] in (A, B)
    assert hero(cols=[A, A]).get("hc1") and not hero().get("hc1")
    ws[2]["lrole"] = "mid"
    assert "hc" not in hero("2"), "only a big word has it"


def test_song_text_fixes_words_and_makes_blocks():
    ws = W("do this seven minit indoor walking routine for divas until summer yeah I had not worked")
    out, fixes, n = L.apply_song_text(ws, "[Verse]\nDo this 7-minute\nIndoor Walking routine for Divas until Summer\nI hadn't worked")
    words = [w["word"] for w in out]
    assert "7-minute" in words and "hadn't" in words and "yeah" in words
    assert [w["word"] for w in out if w.get("brk") == "soft"] == ["7-minute", "Summer"]
    assert n == 3
    same, f2, n2 = L.apply_song_text(ws, "totally different song about cats and dogs forever")
    assert [w["word"] for w in same] == [w["word"] for w in ws] and n2 == 0


def test_render_typewriter_and_timeline():
    ws = W("Do this 7-minute routine until Summer")
    style = st.normalize({"lyrics": {"enabled": True, "look": "serif_script"}})
    tl = compose.build_timeline(ws, [{"start": 0, "end": None, "style": style}])
    assert len(tl) == len(ws) and all(e.get("lyric") for e, _ in tl)
    d = tempfile.mkdtemp()
    p1, p2 = d + "/1.png", d + "/2.png"
    S.render_subtitle_png(tl[0][0], p1, 1080, 1920, None, style, 1.0)
    S.render_subtitle_png(tl[-1][0], p2, 1080, 1920, None, style, 1.0)
    n1 = sum(1 for a in Image.open(p1).getchannel("A").getdata() if a > 200)
    n2 = sum(1 for a in Image.open(p2).getchannel("A").getdata() if a > 200)
    assert 0 < n1 < n2, "only the sung words are drawn"
    assert sorted(set(compose._caption_spans(tl)))[0][0] == 0.3


def test_numbers_take_their_partner_and_stay_out_of_the_script_font():
    ws = W("Do this for 7 minutes a day to get snatched by November 1")
    cfg = L.config({"lyrics": {"enabled": True, "look": "serif_script"}})
    lay = L.layout_block(ws, cfg)
    by = {p["text"]: p for p in lay["words"]}
    assert by["minutes"]["role"] == "hero" and by["November"]["role"] == "hero"
    assert "Dancing" in by["November"]["font"] and "Playfair" in by["1"]["font"], "digits never in the script"


def test_blocks_run_over_scene_cuts_unless_asked():
    ws = W("one two three four five six")
    style = st.normalize({"lyrics": {"enabled": True}})
    tl = compose.build_timeline(ws, [{"start": 0, "end": None, "style": style}], cuts=[1.2])
    assert len({id(e["lyric"]) for e, _ in tl}) == 1
    style = st.normalize({"lyrics": {"enabled": True, "cut_split": True}})
    tl = compose.build_timeline(ws, [{"start": 0, "end": None, "style": style}], cuts=[1.2])
    assert len({id(e["lyric"]) for e, _ in tl}) == 2


def test_hook_in_lyrics_body_in_plain_captions():
    ws = W("Do this for 7 minutes a day Just 7 minutes a day")
    hook = st.normalize({"lyrics": {"enabled": True}})
    body = st.normalize({})
    tl = compose.build_timeline(ws, [{"start": 0, "end": 3.0, "style": hook}, {"start": 3.0, "end": None, "style": body}])
    assert any(e.get("lyric") for e, _ in tl) and any(not e.get("lyric") for e, _ in tl)


def test_accent_inside_lyrics_keeps_its_place_and_brings_its_look():
    ws = W("Ready to get snatched by November 1")
    ws[5]["accent"] = True
    style = st.normalize({"lyrics": {"enabled": True}, "accent": {"color": [255, 95, 184, 255], "italic": True, "tracking": 4,
                                                                    "plate": {"enabled": True}, "shadow": {"mode": "none"}}})
    tl = compose.build_timeline(ws, [{"start": 0, "end": None, "style": style}])
    ev = tl[-1][0]
    a = [p for p in ev["lyric"]["words"] if p.get("acc")]
    assert len(a) == 1 and a[0]["text"] == "November" and a[0]["color"][:3] == [255, 95, 184]
    assert a[0]["italic"] and a[0]["plate"] and a[0]["noshadow"] and a[0]["trk"] > 0
    assert ev["lines"][0][5]["accent"] is True
    d = tempfile.mkdtemp()
    S.render_subtitle_png(ev, d + "/a.png", 1080, 1920, None, style, 1.0)
    cols = {px[:3] for px in Image.open(d + "/a.png").convert("RGBA").getdata() if px[3] == 255}
    assert (255, 95, 184) in cols and (255, 255, 255) in cols


def test_tilt_random_or_by_hand_and_rotates_the_render():
    ws = W("and my stamina has increased I'm stoked")
    flat = L.layout_block(ws, L.config({"lyrics": {"enabled": True}}))
    assert all(p["rot"] == 0 for p in flat["words"])
    tl = L.layout_block(ws, L.config({"lyrics": {"enabled": True, "tilt": 4}}))
    assert any(p["rot"] != 0 for p in tl["words"]) and all(abs(p["rot"]) <= 4 for p in tl["words"])
    assert [p["x"] for p in tl["words"]] == [p["x"] for p in flat["words"]], "tilt never moves the layout"
    first = flat["words"][0]["lf"]
    ws[first]["lrot"] = -7
    hand = L.layout_block(ws, L.config({"lyrics": {"enabled": True}}))
    assert all(p["rot"] == -7 for p in hand["words"] if p["ln"] == hand["words"][0]["ln"])
    style = st.normalize({"lyrics": {"enabled": True}})
    tlx = compose.build_timeline(ws, [{"start": 0, "end": None, "style": style}])
    ev = [e for e, _ in tlx if e.get("lyric")][-1]
    d = tempfile.mkdtemp()
    S.render_subtitle_png(ev, d + "/r.png", 1080, 1920, None, style, 1.0)
    for p in ev["lyric"]["words"]:
        p["rot"] = 0
    S.render_subtitle_png(ev, d + "/f.png", 1080, 1920, None, style, 1.0)
    assert Image.open(d + "/r.png").getbbox() != Image.open(d + "/f.png").getbbox()


def test_kinetic_moves_slam_slide_letters_marker():
    w = {"role": "hero", "al": "left"}
    a, sc, dx, dy, lf, mf = L.anim_state("slam", 0.0, w)
    assert sc > 1.7 and L.anim_state("slam", 1.0, w)[1] == 1.0
    assert L.anim_state("slide", 0.0, w)[2] < -100 and L.anim_state("slide", 0.0, {"al": "right"})[2] > 100
    assert L.anim_state("slide", 0.0, {"al": "center"})[3] > 0
    assert L.anim_state("letters", 0.5, w)[4] == 0.5 and L.anim_state("letters", 0.5, {"role": "small"})[4] == 1.0
    assert L.anim_state("marker", 0.0, w)[5] == 0.0
    ws = W("Do this 7-minute routine until Summer")
    style = st.normalize({"lyrics": {"enabled": True}, "animation": {"type": "marker"}})
    tl = compose.build_timeline(ws, [{"start": 0, "end": None, "style": style}])
    ev = [e for e, _ in tl if e.get("lyric")][-1]
    d = tempfile.mkdtemp()
    S.render_subtitle_png(ev, d + "/m.png", 1080, 1920, None, style, 1.0)
    cols = {px[:3] for px in Image.open(d + "/m.png").convert("RGBA").getdata() if px[3] == 255}
    assert L.MARKER_INK[:3] in cols, "key words sit on a marker with dark ink"
    for kind in L.LYRIC_ANIMS:
        st2 = st.normalize({"lyrics": {"enabled": True}, "animation": {"type": kind}})
        S.render_subtitle_png(ev, d + "/" + kind + ".png", 1080, 1920, None, st2, 1.0, anim={"kind": kind, "p": 0.3})
        assert os.path.getsize(d + "/" + kind + ".png") > 0


def test_word_turns_on_its_own():
    ws = W("Do this 7-minute routine until Summer")
    ws[2]["lwrot"] = 12
    lay = L.layout_block(ws, L.config({"lyrics": {"enabled": True}}))
    assert [p["wrot"] for p in lay["words"]] == [0, 0, 12, 0, 0, 0]


def test_held_block_stays_on_screen_and_the_next_one_avoids_it():
    ws = W("March 3rd workout plan then we walk and walk every day", {"plan": 1.0})
    style = st.normalize({"lyrics": {"enabled": True}})
    plain = L.build_lyric_events(ws, style)
    ws[0]["lhold"] = 1
    ev = L.build_lyric_events(ws, style)
    second = [e for e in ev if e["lines"][0][0]["text"] == "then"]
    assert second, "two blocks"
    held = [p for p in second[0]["lyric"]["words"] if p.get("held")]
    assert [p["text"] for p in held] == ["March", "3rd", "workout", "plan"] and all(p["i"] == -1 for p in held)
    first = [e for e in ev if e["lines"][0][0]["text"] == "March"][0]["lyric"]
    a = L._extent([p for p in first["words"]], first["yc"])
    lay = second[0]["lyric"]
    b = L._extent([p for p in lay["words"] if not p.get("held")], lay["yc"])
    assert b[1] < a[0] or b[0] > a[1], "the new block does not overlap the held one"
    assert not any(p.get("held") for e in plain for p in e["lyric"]["words"])
    d = tempfile.mkdtemp()
    S.render_subtitle_png(second[0], d + "/h.png", 1080, 1920, None, style, 1.0)
    assert Image.open(d + "/h.png").getbbox()


def test_all_looks_have_three_fonts_that_exist():
    for k, v in L.LOOKS.items():
        for r in ("small", "mid", "hero"):
            assert st.resolve_font(v["fonts"][r]), (k, r, v["fonts"][r])


def test_avoid_faces_moves_a_block_off_a_face():
    ws = W("I do home walking workouts in my living room")
    base = L.build_lyric_events(ws, st.normalize({"lyrics": {"enabled": True, "zone": [0.45, 0.45]}}))[-1]["lyric"]
    face = [{"t": 1.0, "b": [[0.2, 0.35, 0.8, 0.55]]}]
    lay = L.build_lyric_events(ws, st.normalize({"lyrics": {"enabled": True, "zone": [0.45, 0.45], "faces": face}}))[-1]["lyric"]
    a, b = L._extent(base["words"], base["yc"]), L._extent(lay["words"], lay["yc"])
    f0, f1 = 0.35 * 1920, 0.55 * 1920
    assert not (a[1] < f0 or a[0] > f1), "the test block starts on the face"
    assert b[1] < f0 or b[0] > f1, "…and is moved off it"
    ws[0]["lpos"] = {"dx": 0, "dy": 0}
    hand = L.build_lyric_events(ws, st.normalize({"lyrics": {"enabled": True, "zone": [0.45, 0.45], "faces": face}}))[-1]["lyric"]
    assert hand["yc"] == base["yc"], "a block placed by hand stays"


def test_avoid_faces_close_up_moves_off_the_eyes():
    """2.1.41: a close-up / moving head never fit «right above / below», so the block stayed on the
    eyes. Now it goes to the spot that covers the least of the face (chin / neck), inside the safe zone."""
    ws = W("I do home walking workouts in my living room")
    cfg = lambda f: st.normalize({"lyrics": {"enabled": True, "zone": [0.45, 0.45], "faces": f,
                                             "safe": {"l": 0.06, "t": 0.08, "r": 0.06, "b": 0.12}}})
    base = L.build_lyric_events(ws, cfg([]))[-1]["lyric"]
    close = [{"t": 0.5, "b": [[0.15, 0.15, 0.85, 0.70]]}, {"t": 1.0, "b": [[0.10, 0.22, 0.80, 0.78]]}]
    lay = L.build_lyric_events(ws, cfg(close))[-1]["lyric"]
    assert lay.get("avoided"), "the block moved"
    b = L._extent(lay["words"], lay["yc"])
    eyes_lo = 0.22 * 1920 + 0.65 * (0.78 - 0.22) * 1920      # bottom of the eyes / mouth band of the lower face box
    assert b[0] > 0.15 * 1920 + 0.65 * (0.70 - 0.15) * 1920 - 1 or b[1] < 0.15 * 1920, "it no longer sits over the eyes"
    assert b[1] <= 1920 * 0.88 + 1, "…and stays inside the safe zone"


if __name__ == "__main__":
    n = 0
    for k, f in list(globals().items()):
        if k.startswith("test_"):
            f(); print("✓", k); n += 1
    print(f"{n}/{n} passed")
