# Windscale picture/sound timeline. DUR is the measured
# voice.wav duration; every beat is anchored to words.json (sentence-by-sentence
# estimated timings) and sentences.json (exact sentence starts).
import json
import os
import wave

FPS = 30
_HERE = os.path.dirname(os.path.abspath(__file__))
ROOT = os.path.dirname(_HERE)
VOICE = os.path.join(ROOT, "voice", "voice.wav")


def _voice_dur():
    with wave.open(VOICE, "rb") as w:
        return w.getnframes() / w.getframerate()


DUR = _voice_dur()                       # 67.599 s (measured)
TOTAL = int(round(DUR * FPS))
fr = lambda f: f / FPS

WORDS = json.load(open(os.path.join(ROOT, "voice", "words.json"), encoding="utf-8"))


def word_start(word, occurrence=0):
    """start time of the n-th occurrence of a word in words.json"""
    hits = [w for w in WORDS if w["word"] == word]
    return float(hits[occurrence]["start"])


def word_end(word, occurrence=0):
    hits = [w for w in WORDS if w["word"] == word]
    return float(hits[occurrence]["end"])


# sentence starts (exact, from sentences.json) -- the reliable anchors
SENT = {0: 0.0, 1: 5.609, 2: 11.815, 3: 16.857, 4: 22.409, 5: 27.508, 6: 29.909, 7: 34.212, 8: 39.538, 9: 44.664, 10: 50.302, 11: 53.3, 12: 57.149, 13: 62.985, 14: 65.017}

# ---- anchors from the narration (words.json / sentences.json) ----
# Legacy names kept so music.py / sfx.py / mix.py need no structural changes.
HOOK_END = SENT[1]                       # 5.729 hook -> setting
SETTING_END = SENT[2]                    # 14.004 dangerous secret
HOOP = SENT[2]
SLIP = SENT[4]                           # nobody tested
BURST_SENT = SENT[6]                     # roll sentence (dropout)
BURST = 32.6                             # final list begins
NOWARN = SENT[5]
BLAST = SENT[7]                             # capsize completes
WALL = 36.8
GALLONS = 41.8
WAVE = SENT[5]
TEA = SENT[10]
WAKE = SENT[9]
SNAP = 32.6
DIED2 = SENT[9]
LUCKILY = SENT[8]
UNLUCKY = SENT[9]
VAT = SENT[10]
HOOPS = SENT[8]
STRAIN = 59.5
BALLOON = SENT[11]
POP = 55.8                              # bookcase tips
AFTER = SENT[12]
CENTURY = SENT[12]
THEATRE = SENT[13]
STILL = SENT[13]
END = DUR

# music dropout: silent from fuel burning through three-day fire, returns at Luckily
QUAKE = BURST
DROPOUT_START = QUAKE
RETURN = LUCKILY
CRASH = SNAP
BOWL_ANALOGY = SENT[10]
LAKE = THEATRE

# music sections (name, start, end) — also the mix level-automation sections.
# "action" is the 2 s build into the burst (snare roll into the dead stop);
# the burst itself is the dropout.
SECTIONS = [
    ("hook", 0.0, HOOK_END),
    ("setting", HOOK_END, SETTING_END),
    ("action", SETTING_END, QUAKE),
    ("dropout", QUAKE, RETURN),
    ("return", RETURN, BOWL_ANALOGY),
    ("bowl", BOWL_ANALOGY, AFTER),
    ("consequence", AFTER, LAKE),
    ("callback", LAKE, DUR),
]


def words(path):
    return json.load(open(path, encoding="utf-8"))
