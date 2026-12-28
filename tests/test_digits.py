"""123: spoken numbers → digits after transcribe (Scribe writes them as words, often hyphenated)."""
import os, sys
sys.path.insert(0, os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
from engine import textrules as T, subtitles as S  # noqa: E402

R = S.load_rules()


def say(s):
    out = " ".join(w["word"] for w in T.clean_words([{"word": x, "start": i, "end": i + 0.5} for i, x in enumerate(s.split())], "en", R))
    return out


def test_scribe_hyphens_and_units():
    assert say("join my twenty-eight-day workout") == "join my 28-day workout"
    assert say("twenty-eight day challenge, a four-week plan") == "28 day challenge, a 4-week plan"
    assert say("four weeks, two weeks.") == "4 weeks, 2 weeks."
    assert say("women over forty-five") == "women over 45"


def test_ages_amounts_and_symbols():
    assert say("I am fifty-two years old") == "I am 52 years old"
    assert say("lost thirty pounds") == "lost 30 lbs"
    assert say("ten thousand steps, fifty percent") == "10,000 steps, 50%"
    assert say("two thousand twenty-six") == "2026"


def test_one_stays_a_word_unless_it_is_a_quantity():
    assert say("one of my friends, no one knows") == "one of my friends, no one knows"
    assert say("one week") == "1 week"
    assert say("Day one.") == "Day 1."
    assert say("wait a second") == "wait a sec"


def test_a_comma_ends_a_number():
    assert say("twenty-six, one hundred and twenty reps") == "26, 120 reps"


def test_timings_span_the_merged_words():
    w = T.clean_words([{"word": "twenty", "start": 1.0, "end": 1.3, "speaker": "s1"},
                       {"word": "eight", "start": 1.35, "end": 1.6}, {"word": "days", "start": 1.7, "end": 2.0}], "en", R)
    assert w[0]["word"] == "28" and w[0]["start"] == 1.0 and w[0]["end"] == 1.6 and w[0]["speaker"] == "s1"


def test_fixed_workout_name_12_3_30():
    # however Scribe hears it, the workout is always written 12-3-30
    for heard in ("twelve three thirty", "12 3 30", "12330", "12,330", "12 330", "twelve-three-thirty", "twelve, three, thirty", "12/3/30"):
        assert say("try the " + heard + " workout") == "try the 12-3-30 workout", heard
    assert say("the 12-3-30.") == "the 12-3-30."
    assert say("123,300 steps") == "123,300 steps"      # a longer number is left alone


def test_two_numbers_in_a_row_are_not_summed():
    assert say("twelve thirty") == "12 30"               # was 42
    assert say("five six seven") == "5 6 7"
    assert say("twenty eight days") == "28 days"
    assert say("one hundred twenty five") == "125"
    assert say("nineteen ninety nine") == "1999"
    assert say("twenty twenty four") == "2024"


if __name__ == "__main__":
    n = 0
    for k, f in list(globals().items()):
        if k.startswith("test_"):
            f(); n += 1; print("✓", k)
    print(f"{n}/{n} passed")


def test_two_word_swap_keeps_timings():
    import sys, os
    sys.path.insert(0, os.path.join(os.path.dirname(__file__), ".."))
    from engine import textrules, subtitles
    ws = [{"word": w, "start": i, "end": i + .5} for i, w in enumerate("walk into the new year, a whole new man".split())]
    out = textrules.clean_words(ws, "en", subtitles.load_rules())
    assert [w["word"] for w in out][3:5] == ["New", "Year,"] and out[4]["start"] == 4
