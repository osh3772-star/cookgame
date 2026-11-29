"""
Synthesizes seamless 32.000 s looping festive Christmas Carol BGM WAV tracks (48 kHz, 16-bit mono)
for Overcooked! 2 URP Winter Expansion (§2-5):
  - bgm_xmas_market.wav      : "Jingle Bells" (lively Christmas Market bell/marimba + sleigh bells)
  - bgm_xmas_wonderland.wav  : "Deck the Halls" (crystalline Wonderland celesta + warm piano + strings)
  - bgm_xmas_finale.wav      : "We Wish You a Merry Christmas" (festive energetic waltz ensemble)
Plus matching per-stage tracks under Audio/MusicThemes/Stages/bgm_stage_xmas-XX.wav.

All three melodies are 19th-century / traditional public domain carols; arrangements are freshly synthesized.
"""
import math
import os
import wave
import numpy as np

REPO_ROOT = os.path.abspath(os.path.join(os.path.dirname(__file__), "..", "..", ".."))
THEMES_DIR = os.path.join(REPO_ROOT, "unity", "Overcooked2URP", "Assets", "Resources", "Audio", "MusicThemes")
STAGES_DIR = os.path.join(THEMES_DIR, "Stages")
os.makedirs(THEMES_DIR, exist_ok=True)
os.makedirs(STAGES_DIR, exist_ok=True)

SR = 48000
DURATION = 32.0
N_SAMPLES = int(SR * DURATION)

NOTE_MAP = {"C": 0, "C#": 1, "Db": 1, "D": 2, "D#": 3, "Eb": 3, "E": 4, "F": 5,
            "F#": 6, "Gb": 6, "G": 7, "G#": 8, "Ab": 8, "A": 9, "A#": 10, "Bb": 10, "B": 11}


def midi_freq(note_str):
    if note_str is None or note_str == "R":
        return 0.0
    if len(note_str) >= 2 and note_str[1] in ("#", "b"):
        pc, octv = NOTE_MAP[note_str[:2]], int(note_str[2:])
    else:
        pc, octv = NOTE_MAP[note_str[0]], int(note_str[1:])
    midi = (octv + 1) * 12 + pc
    return 440.0 * (2.0 ** ((midi - 69) / 12.0))


def add_note(buf, start_s, dur_s, freq, amp, voice="bell"):
    if freq <= 0.0 or dur_s <= 0.0:
        return
    i0 = int(start_s * SR)
    n = int(dur_s * SR)
    if n <= 0:
        return
    t = np.arange(n, dtype=np.float64) / SR
    if voice == "bell":
        # Bright festive celesta / marimba / glockenspiel blend
        env = np.minimum(1.0, t / 0.008) * np.exp(-t * (4.2 / max(0.25, dur_s)))
        sig = (
            1.00 * np.sin(2 * np.pi * freq * t)
            + 0.42 * np.sin(2 * np.pi * freq * 2.0 * t) * np.exp(-t * 5.0)
            + 0.20 * np.sin(2 * np.pi * freq * 3.0 * t) * np.exp(-t * 8.0)
            + 0.10 * np.sin(2 * np.pi * freq * 4.0 * t) * np.exp(-t * 11.0)
        )
    elif voice == "piano":
        # Warm cozy parlor piano
        env = np.minimum(1.0, t / 0.010) * np.exp(-t * 2.4)
        fade_out = np.clip((dur_s - t) / 0.04, 0.0, 1.0)
        env *= fade_out
        sig = (
            1.00 * np.sin(2 * np.pi * freq * t)
            + 0.45 * np.sin(2 * np.pi * freq * 2.0 * t) * np.exp(-t * 3.0)
            + 0.18 * np.sin(2 * np.pi * freq * 3.0 * t) * np.exp(-t * 5.5)
            + 0.07 * np.sin(2 * np.pi * freq * 5.0 * t) * np.exp(-t * 9.0)
        )
    elif voice == "brass":
        # Bright festive ensemble horn / accordion lead
        env = np.minimum(1.0, t / 0.022) * np.clip((dur_s - t) / 0.035, 0.0, 1.0)
        vib = 1.0 + 0.003 * np.sin(2 * np.pi * 5.4 * t)
        phase = 2 * np.pi * freq * np.cumsum(vib) / SR
        sig = (
            0.85 * np.sin(phase)
            + 0.42 * np.sin(2 * phase)
            + 0.24 * np.sin(3 * phase)
            + 0.12 * np.sin(4 * phase)
        )
    elif voice == "pad":
        # Soft warm string pad
        env = np.minimum(1.0, t / 0.18) * np.clip((dur_s - t) / 0.22, 0.0, 1.0)
        sig = (
            0.65 * np.sin(2 * np.pi * freq * t)
            + 0.22 * np.sin(2 * np.pi * freq * 1.003 * t)
            + 0.18 * np.sin(2 * np.pi * freq * 2.0 * t)
        )
    elif voice == "bass":
        # Bouncy pizzicato upright bass
        env = np.minimum(1.0, t / 0.012) * np.exp(-t * 5.0)
        sig = 1.0 * np.sin(2 * np.pi * freq * t) + 0.30 * np.sin(2 * np.pi * freq * 2.0 * t) * np.exp(-t * 7.0)
    else:
        env = np.exp(-t * 6.0)
        sig = np.sin(2 * np.pi * freq * t)

    chunk = sig * env * amp
    # Wrap cleanly into circular buffer so notes crossing 32.0s loop seamlessly!
    idx = (i0 + np.arange(n)) % N_SAMPLES
    np.add.at(buf, idx, chunk)


def add_sleigh_bell(buf, start_s, amp=0.08, rng=None):
    if rng is None:
        rng = np.random.default_rng(42)
    n = int(0.11 * SR)
    t = np.arange(n, dtype=np.float64) / SR
    env = np.minimum(1.0, t / 0.004) * np.exp(-t * 34.0)
    # Shimmering inharmonic metallic jingle partials + soft filtered noise burst
    sig = (
        0.35 * np.sin(2 * np.pi * 4120.0 * t)
        + 0.30 * np.sin(2 * np.pi * 5380.0 * t)
        + 0.25 * np.sin(2 * np.pi * 6740.0 * t)
        + 0.20 * np.sin(2 * np.pi * 8210.0 * t)
        + 0.25 * rng.normal(0, 1, n)
    )
    chunk = sig * env * amp
    i0 = int(start_s * SR)
    idx = (i0 + np.arange(n)) % N_SAMPLES
    np.add.at(buf, idx, chunk)


def write_wav(path, buf):
    # Soft limiting & normalize to -1.5 dBFS (~0.84)
    peak = np.max(np.abs(buf))
    if peak > 1e-6:
        buf = buf * (0.84 / peak)
    buf = np.tanh(buf * 1.05) * 0.86
    pcm = np.clip(buf * 32767.0, -32768, 32767).astype(np.int16)
    with wave.open(path, "wb") as wf:
        wf.setnchannels(1)
        wf.setsampwidth(2)
        wf.setframerate(SR)
        wf.writeframes(pcm.tobytes())
    print(f"[BGM OK] {os.path.relpath(path, REPO_ROOT)} ({os.path.getsize(path):,} B, {DURATION:.1f}s)")


def render_jingle_bells(transpose_semitones=0):
    """32.000s = 64 beats at 120 BPM (0.5s/beat) — lively Christmas Market Jingle Bells."""
    buf = np.zeros(N_SAMPLES, dtype=np.float64)
    beat = 0.5
    rng = np.random.default_rng(101 + transpose_semitones)
    ratio = 2.0 ** (transpose_semitones / 12.0)

    # 32-beat chorus + 32-beat festive variation = 64 beats = 32.0s exact
    chorus = [
        # Bar 1-2: E E E - | E E E -
        ("E5", 1), ("E5", 1), ("E5", 2),
        ("E5", 1), ("E5", 1), ("E5", 2),
        # Bar 3-4: E G C D | E - - -
        ("E5", 1), ("G5", 1), ("C5", 1.5), ("D5", 0.5),
        ("E5", 4),
        # Bar 5-6: F F F F | F E E E
        ("F5", 1), ("F5", 1), ("F5", 1.5), ("F5", 0.5),
        ("F5", 1), ("E5", 1), ("E5", 1), ("E5", 0.5), ("E5", 0.5),
        # Bar 7-8: E D D E | D - G -
        ("E5", 1), ("D5", 1), ("D5", 1), ("E5", 1),
        ("D5", 2), ("G5", 2),
        # Bar 9-10
        ("E5", 1), ("E5", 1), ("E5", 2),
        ("E5", 1), ("E5", 1), ("E5", 2),
        # Bar 11-12
        ("E5", 1), ("G5", 1), ("C5", 1.5), ("D5", 0.5),
        ("E5", 4),
        # Bar 13-14
        ("F5", 1), ("F5", 1), ("F5", 1.5), ("F5", 0.5),
        ("F5", 1), ("E5", 1), ("E5", 1), ("E5", 0.5), ("E5", 0.5),
        # Bar 15-16: G G F D | C - - -
        ("G5", 1), ("G5", 1), ("F5", 1), ("D5", 1),
        ("C5", 3), ("G4", 1),
    ]
    # 16 bars chords (each 4 beats)
    chords = [
        ("C3", ["C4", "E4", "G4"]), ("C3", ["C4", "E4", "G4"]),
        ("C3", ["C4", "E4", "G4"]), ("C3", ["C4", "E4", "G4"]),
        ("F3", ["C4", "F4", "A4"]), ("C3", ["C4", "E4", "G4"]),
        ("D3", ["D4", "F#4", "A4"]), ("G2", ["B3", "D4", "G4"]),
        ("C3", ["C4", "E4", "G4"]), ("C3", ["C4", "E4", "G4"]),
        ("C3", ["C4", "E4", "G4"]), ("C3", ["C4", "E4", "G4"]),
        ("F3", ["C4", "F4", "A4"]), ("C3", ["C4", "E4", "G4"]),
        ("G2", ["B3", "D4", "G4"]), ("C3", ["C4", "E4", "G4"]),
    ]

    cur = 0.0
    for note, dur in chorus:
        f = midi_freq(note) * ratio
        add_note(buf, cur * beat, dur * beat * 0.92, f, 0.24, voice="bell")
        add_note(buf, cur * beat, dur * beat * 0.90, f * 0.5, 0.10, voice="piano")
        cur += dur

    for bar_i, (bass_n, triad) in enumerate(chords):
        t0 = bar_i * 4.0 * beat
        bf = midi_freq(bass_n) * ratio
        add_note(buf, t0, 0.45, bf, 0.24, voice="bass")
        add_note(buf, t0 + 2.0 * beat, 0.45, bf * 1.5, 0.20, voice="bass")
        for b in (1, 3):
            for cn in triad:
                add_note(buf, t0 + b * beat, 0.35, midi_freq(cn) * ratio, 0.075, voice="piano")
        # Sleigh bells on every 8th/quarter pulse
        for sb in range(8):
            add_sleigh_bell(buf, t0 + sb * 0.5 * beat, amp=0.065 if sb % 2 == 0 else 0.032, rng=rng)

    return buf


def render_deck_the_halls(transpose_semitones=0):
    """32.000s = 64 beats at 120 BPM — sparkling Winter Wonderland Deck the Halls."""
    buf = np.zeros(N_SAMPLES, dtype=np.float64)
    beat = 0.5
    rng = np.random.default_rng(202 + transpose_semitones)
    ratio = 2.0 ** (transpose_semitones / 12.0)

    # 16 bars in F major (64 beats exact)
    phrase_a = [
        ("C5", 1.5), ("Bb4", 0.5), ("A4", 1), ("G4", 1),
        ("F4", 1), ("G4", 1), ("A4", 1), ("F4", 1),
        ("G4", 0.5), ("A4", 0.5), ("Bb4", 0.5), ("G4", 0.5), ("A4", 1.5), ("G4", 0.5),
        ("F4", 1), ("E4", 1), ("F4", 2),
    ]
    phrase_b = [
        ("G4", 1.5), ("A4", 0.5), ("Bb4", 1), ("G4", 1),
        ("A4", 1.5), ("Bb4", 0.5), ("C5", 1), ("G4", 1),
        ("A4", 0.5), ("B4", 0.5), ("C5", 1), ("D5", 0.5), ("E5", 0.5), ("F5", 1),
        ("E5", 1), ("D5", 1), ("C5", 2),
    ]
    phrase_c = [
        ("C5", 1.5), ("Bb4", 0.5), ("A4", 1), ("G4", 1),
        ("F4", 1), ("G4", 1), ("A4", 1), ("F4", 1),
        ("D5", 0.5), ("D5", 0.5), ("D5", 0.5), ("D5", 0.5), ("C5", 1.5), ("Bb4", 0.5),
        ("A4", 1), ("G4", 1), ("F4", 2),
    ]
    melody = phrase_a + phrase_a + phrase_b + phrase_c

    chords = [
        ("F3", ["F4", "A4", "C5"]), ("F3", ["F4", "A4", "C5"]), ("C3", ["G4", "Bb4", "C5"]), ("F3", ["F4", "A4", "C5"]),
        ("F3", ["F4", "A4", "C5"]), ("F3", ["F4", "A4", "C5"]), ("C3", ["G4", "Bb4", "C5"]), ("F3", ["F4", "A4", "C5"]),
        ("C3", ["E4", "G4", "C5"]), ("F3", ["F4", "A4", "C5"]), ("G3", ["G4", "B4", "D5"]), ("C3", ["E4", "G4", "C5"]),
        ("F3", ["F4", "A4", "C5"]), ("F3", ["F4", "A4", "C5"]), ("Bb2", ["F4", "Bb4", "D5"]), ("F3", ["F4", "A4", "C5"]),
    ]

    cur = 0.0
    for note, dur in melody:
        f = midi_freq(note) * ratio
        add_note(buf, cur * beat, dur * beat * 0.95, f * 2.0, 0.16, voice="bell")
        add_note(buf, cur * beat, dur * beat * 0.95, f, 0.19, voice="piano")
        cur += dur

    for bar_i, (bass_n, triad) in enumerate(chords):
        t0 = bar_i * 4.0 * beat
        add_note(buf, t0, 4.0 * beat, midi_freq(bass_n) * ratio, 0.15, voice="pad")
        for cn in triad:
            add_note(buf, t0, 3.8 * beat, midi_freq(cn) * ratio * 0.5, 0.055, voice="pad")
        # Flowing crystalline piano arpeggio
        arp = triad + [triad[1]]
        for k in range(4):
            add_note(buf, t0 + k * beat, 0.65, midi_freq(arp[k % len(arp)]) * ratio, 0.065, voice="piano")
        add_sleigh_bell(buf, t0 + 1.0 * beat, amp=0.032, rng=rng)
        add_sleigh_bell(buf, t0 + 3.0 * beat, amp=0.032, rng=rng)

    return buf


def render_merry_christmas():
    """32.000s = 72 beats in 3/4 waltz at 135 BPM (4/9 s per beat) — joyful Finale!"""
    buf = np.zeros(N_SAMPLES, dtype=np.float64)
    beat = 32.0 / 72.0  # exact 0.444444s
    rng = np.random.default_rng(303)

    # 24 bars of 3/4 = 72 beats exact!
    # A section (12 bars = 36 beats) + B section (12 bars = 36 beats)
    melody = [
        # Pickup + Bars 1-4 (12 beats)
        ("D4", 1), ("G4", 1), ("G4", 0.5), ("A4", 0.5), ("G4", 0.5), ("F#4", 0.5),
        ("E4", 1), ("E4", 1), ("E4", 1),
        ("A4", 1), ("A4", 0.5), ("B4", 0.5), ("A4", 0.5), ("G4", 0.5),
        ("F#4", 1), ("D4", 1),
        # Bars 5-8 (12 beats)
        ("D4", 1), ("B4", 1), ("B4", 0.5), ("C5", 0.5), ("B4", 0.5), ("A4", 0.5),
        ("G4", 1), ("E4", 1), ("D4", 0.5), ("D4", 0.5),
        ("E4", 1), ("A4", 1), ("F#4", 1),
        ("G4", 2),
        # Bars 9-12: Good tidings we bring (12 beats)
        ("D4", 1), ("G4", 1), ("G4", 1), ("G4", 1),
        ("F#4", 2), ("F#4", 1),
        ("G4", 1), ("F#4", 1), ("E4", 1),
        ("D4", 2),
        # Bars 13-16: Good tidings for Christmas (12 beats)
        ("A4", 1), ("B4", 1), ("A4", 1), ("G4", 1),
        ("D5", 1), ("D4", 1), ("D4", 0.5), ("D4", 0.5),
        ("E4", 1), ("A4", 1), ("F#4", 1),
        ("G4", 2),
        # Bars 17-24: Grand festive reprise octave higher! (24 beats)
        ("D5", 1), ("G5", 1), ("G5", 0.5), ("A5", 0.5), ("G5", 0.5), ("F#5", 0.5),
        ("E5", 1), ("E5", 1), ("E5", 1),
        ("A5", 1), ("A5", 0.5), ("B5", 0.5), ("A5", 0.5), ("G5", 0.5),
        ("F#5", 1), ("D5", 1), ("D5", 1),
        ("B5", 1), ("B5", 0.5), ("C6", 0.5), ("B5", 0.5), ("A5", 0.5),
        ("G5", 1), ("E5", 1), ("D5", 0.5), ("D5", 0.5),
        ("E5", 1), ("A5", 1), ("F#5", 1),
        ("G5", 2),
    ]
    # Verify exact beat length = 72
    total_b = sum(d for _, d in melody)
    assert abs(total_b - 72.0) < 1e-6, f"Expected 72 beats, got {total_b}"

    chords = [
        ("G2", ["G3", "B3", "D4"]), ("C3", ["G3", "C4", "E4"]), ("A2", ["A3", "C#4", "E4"]), ("D3", ["A3", "D4", "F#4"]),
        ("B2", ["B3", "D4", "G4"]), ("C3", ["G3", "C4", "E4"]), ("A2", ["A3", "C4", "F#4"]), ("G2", ["G3", "B3", "D4"]),
        ("G2", ["G3", "B3", "D4"]), ("D3", ["A3", "D4", "F#4"]), ("E2", ["G3", "B3", "E4"]), ("D3", ["A3", "D4", "F#4"]),
        ("G2", ["G3", "B3", "D4"]), ("D3", ["A3", "D4", "F#4"]), ("C3", ["G3", "C4", "E4"]), ("G2", ["G3", "B3", "D4"]),
        ("G2", ["G3", "B3", "D4"]), ("C3", ["G3", "C4", "E4"]), ("A2", ["A3", "C#4", "E4"]), ("D3", ["A3", "D4", "F#4"]),
        ("B2", ["B3", "D4", "G4"]), ("C3", ["G3", "C4", "E4"]), ("D3", ["A3", "C4", "F#4"]), ("G2", ["G3", "B3", "D4"]),
    ]

    cur = 0.0
    for note, dur in melody:
        f = midi_freq(note)
        # Bright festive bell + brass ensemble lead
        add_note(buf, cur * beat, dur * beat * 0.92, f, 0.20, voice="brass")
        add_note(buf, cur * beat, dur * beat * 0.92, f * 2.0, 0.12, voice="bell")
        cur += dur

    for bar_i, (bass_n, triad) in enumerate(chords):
        t0 = bar_i * 3.0 * beat
        # Classic festive 3/4 waltz oom-pah-pah!
        add_note(buf, t0, 0.42, midi_freq(bass_n), 0.26, voice="bass")
        for w in (1, 2):
            for cn in triad:
                add_note(buf, t0 + w * beat, 0.30, midi_freq(cn), 0.085, voice="piano")
            add_sleigh_bell(buf, t0 + w * beat, amp=0.055, rng=rng)
        add_sleigh_bell(buf, t0, amp=0.075, rng=rng)

    return buf


def main():
    print("=== Generating Winter Festive Carol BGM Tracks ===")
    market = render_jingle_bells(0)
    wonderland = render_deck_the_halls(0)
    finale = render_merry_christmas()

    write_wav(os.path.join(THEMES_DIR, "bgm_xmas_market.wav"), market)
    write_wav(os.path.join(THEMES_DIR, "bgm_xmas_wonderland.wav"), wonderland)
    write_wav(os.path.join(THEMES_DIR, "bgm_xmas_finale.wav"), finale)

    # Dedicated per-stage tracks (aligned with §2-5 assignment + BgmThemeMappingTests contract!)
    stage_map = {
        "xmas-01": market,
        "xmas-02": market,
        "xmas-03": market,
        "xmas-04": market,
        "xmas-05": market,
        "xmas-06": wonderland,
        "xmas-08": wonderland,
        "xmas-10": finale,
    }
    for sid, audio in stage_map.items():
        write_wav(os.path.join(STAGES_DIR, f"bgm_stage_{sid}.wav"), audio)
    print("=== Winter Carol BGM generation complete! ===")


if __name__ == "__main__":
    main()
