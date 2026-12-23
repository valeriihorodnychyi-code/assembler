"""2.15.1 · a kinetic caption is drawn only where the word is, not over the whole frame: the picture must stay the same.

Run from the repo root:   python3 -m pytest tests/test_kinetic_fast.py
"""
import os
import sys

from PIL import Image, ImageChops, ImageDraw, ImageFilter

sys.path.insert(0, os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
from engine import lyrics as L  # noqa: E402

W, H = 540, 960


def picture(box, color=(233, 196, 106, 255)):
    im = Image.new("RGBA", (W, H), (0, 0, 0, 0))
    d = ImageDraw.Draw(im)
    d.rounded_rectangle(box, radius=9, fill=color)
    d.ellipse([box[0] + 5, box[1] + 5, box[0] + 40, box[1] + 40], fill=(20, 40, 200, 130))
    return im


BOXES = [(120, 300, 420, 380), (0, 0, 200, 70), (400, 880, 539, 959), (-30, 500, 90, 560)]   # the middle, the edges, over the edge


def biggest(a, b):
    return max(ch.getextrema()[1] for ch in ImageChops.difference(a, b).split())


def test_a_turned_word_is_the_same_picture():
    for box in BOXES:
        im = picture(box)
        for deg in (5, -5, 3.3, 40, 90, 180, -120):
            for c in ((270, 340), (W / 2, H * 0.45), (10.5, 900.25)):
                assert biggest(L._turn(im, deg, c), im.rotate(deg, resample=Image.BICUBIC, center=c)) <= 1, (box, deg, c)


def test_a_slanted_word_is_the_same_picture():
    for box in BOXES:
        im = picture(box)
        M = (1, L.ITALIC_K, -L.ITALIC_K * box[3], 0, 1, 0)
        assert biggest(L._affine(im, M), im.transform(im.size, Image.AFFINE, M, resample=Image.BICUBIC)) <= 1, box


def test_a_soft_shadow_is_the_same_picture():
    for box in BOXES:
        im = picture(box)
        for b in (0.5, 4, 18.5, 40):
            assert biggest(L._blur(im, b), im.filter(ImageFilter.GaussianBlur(b))) <= 1, (box, b)


def test_an_empty_layer_costs_nothing():
    im = Image.new("RGBA", (W, H), (0, 0, 0, 0))
    assert L._turn(im, 5, (1, 1)) is im and L._blur(im, 9) is im
