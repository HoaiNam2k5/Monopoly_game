"""Render the five original, sample-free game themes with python film/chamber.py.
Requires NumPy, SciPy and ffmpeg with libmp3lame (PATH or FFMPEG).
"""
import os
import subprocess
from pathlib import Path

import numpy as np
from scipy.signal import butter, fftconvolve, sosfilt

RATE = 32000
OUT = Path("public/music")
TAU = 2 * np.pi


def voice(part, pitch, hold, rng):
    """Short voiced notes. The low partials ring out longer than the attack."""
    freq = 440 * 2 ** ((pitch - 69 + rng.normal(0, .014)) / 12)
    t = np.arange(round(RATE * (hold + .8)), dtype="f") / RATE
    p = TAU * freq * t
    if part == "bass":
        wave = np.sin(p) + (.43*np.sin(2*p) + .19*np.sin(3*p)) * np.exp(-5*t)
        decay, attack = 1.9, 130
    elif part == "bell":
        wave = np.sin(p) + .26*np.sin(3.01*p)*np.exp(-7*t) + .10*np.sin(5.5*p)*np.exp(-14*t)
        decay, attack = 3.7, 280
    elif part == "mallet":
        wave = np.sin(p) + .41*np.sin(3.97*p)*np.exp(-23*t) + .18*np.sin(1.99*p)*np.exp(-8*t)
        decay, attack = 6, 390
    elif part == "uke":
        wave = np.sin(p) + (.63*np.sin(p*2) + .31*np.sin(p*3.002) +
                            .22*np.sin(p*4) + .11*np.sin(p*6)) * np.exp(-7*t)
        decay, attack = 5.4, 270
    elif part == "flute":
        # A tiny scoop at the beginning, vibrato on held notes only.
        p += .001*freq*np.exp(-55*t) + .00075*freq*np.sin(5.3*TAU*t)*np.clip((t-.1)*5, 0, 1)
        wave = np.sin(p) + .14*np.sin(2*p) + .05*np.sin(3*p)
        decay, attack = .65, 39
    else:  # Soft electric piano
        wave = np.sin(p + .48*np.sin(2*p)*np.exp(-5*t)) + .27*np.sin(p*1.004)
        decay, attack = 1.8, 125
    release = 8 if part in ("bell", "keys") else 22
    return wave * (1-np.exp(-attack*t)) * np.exp(-decay*t - release*np.maximum(0, t-hold))


def drum(kind, rng):
    t = np.arange(RATE//2, dtype="f") / RATE
    if kind == "kick":
        wave = np.sin(TAU*(58*t - 2*np.exp(-52*t))) * np.exp(-14*t)
    elif kind == "wood":
        wave = (np.sin(TAU*750*t) + .54*np.sin(TAU*1162*t)) * np.exp(-40*t)
    else:
        noise = rng.normal(size=len(t)).astype("f")
        wave = np.diff(noise, prepend=0) * np.exp(-48*t)
    return wave * (1-np.exp(-420*t))


def save(name, mix, rng):
    # The room response and filter state must wrap, just like the notes.
    t = np.arange(RATE) / RATE
    for i in range(2):
        ir = rng.normal(size=len(t)) * np.exp(-7*t)
        ir[:int(RATE*.025)] = 0
        ir *= .18/np.linalg.norm(ir)
        wet = fftconvolve(mix[:, i], ir)
        mix[:, i] += wet[:len(mix)]
        mix[:len(wet)-len(mix), i] += wet[len(mix):]
    hp = butter(2, 38, "highpass", fs=RATE, output="sos")
    audio = sosfilt(hp, np.vstack((mix[-RATE:], mix)), axis=0)[RATE:]
    audio = .86*np.tanh(audio*.189 / np.sqrt(np.mean(audio**2)))
    # Place the MP3 seam near a low-energy crossing just before the first downbeat.
    seam = np.argmin(np.linalg.norm(audio[-1600:-800], axis=1)) - 1600
    audio = np.roll(audio, -seam, axis=0)
    OUT.mkdir(parents=True, exist_ok=True)
    subprocess.run([
        os.environ.get("FFMPEG", "ffmpeg"), "-loglevel", "error", "-y",
        "-f", "f32le", "-ar", str(RATE), "-ac", "2", "-i", "-",
        "-codec:a", "libmp3lame", "-b:a", "112k", str(OUT/(name+".mp3")),
    ], input=audio.astype("<f4").tobytes(), check=True)
    print(name, len(mix)/RATE, "seconds", flush=True)


def theme(name, tonic, bpm, swing, lead, reply, score):
    """Rows of eight bars. One character per eighth note, '.' rests, '-' ties.
    Scale degrees start at 1 (tonic), continue through 8 (octave), 9, a, b...
    """
    rng = np.random.default_rng(tonic*100 + bpm)
    meter = 3 if name == "dalat" else 4
    beat = 60 / bpm
    mix = np.zeros((round(8 * len(score) * meter * beat * RATE), 2), dtype="f")

    def note(i):
        octave, degree = divmod(i-1, 7)
        return tonic + 12*octave + [0, 2, 4, 5, 7, 9, 11][degree]

    def put(at, wave, gain, pan=0):
        start = round((at*beat + rng.uniform(-.006, .006)) * RATE) % len(mix)
        signal = wave[:, None] * (gain*rng.uniform(.94, 1.04)*np.sqrt([1-pan, 1+pan]))
        n = min(len(mix)-start, len(signal))
        mix[start:start+n] += signal[:n]
        mix[:len(signal)-n] += signal[n:]

    def play(at, part, pitch, length, gain, pan=0):
        put(at, voice(part, pitch, length*beat, rng), gain, pan)

    def time(eighth):
        return eighth//2 + (eighth%2)*swing

    for verse, (chords, melody) in enumerate(score):
        bars = melody.split()
        assert len(bars) == len(chords) == 8
        for k, (chord, bar) in enumerate(zip(chords, bars)):
            assert len(bar) == meter*2, (name, bar)
            at = (verse*8 + k)*meter
            degree = int(chord)
            bass = note(degree) - 24
            if bass < 36:
                bass += 12
            # Invert chords into a narrow register, below the soloist.
            triad = sorted(51 + (note(degree+i)-51)%12 for i in (0, 2, 4))
            play(at, "bass", bass, .92, .79)
            if meter == 4:
                play(at+2, "bass", bass + (7 if k%2 else 12), .56, .54)
            if name in ("dalat", "hoian"):
                # Waltz and lantern themes use a broken chord under the tune.
                for j, n in enumerate([0, 2, 1, 2, 0, 1] if meter == 3 else [0, 1, 2, 1, 0, 2, 1, 2]):
                    play(at+time(j), "uke", triad[n], .58, .28 if j%2 else .37, -.4)
            elif name == "space":
                for i, pitch in enumerate(triad):
                    play(at+i*.03, "keys", pitch, 3.4, .22, (i-1)*.55)
                for j in range(4):
                    play(at+j+swing, "bell", triad[(k+j)%3]+12, .24, .17, .51)
            else:
                for off in ([1, 3] if name == "dragon" else [swing, 2+swing, 3+swing]):
                    for i, pitch in enumerate(triad):
                        play(at+off+i*.021, "uke", pitch, .26, .23, -.42)
            if verse != 1:
                for j in range(meter):
                    if j%2 == 0 and meter == 4:
                        put(at+j, drum("kick", rng), .45)
                    if j%2:
                        put(at+j, drum("wood", rng), .23, .33)
                    put(at+j+swing, drum("brush", rng), .035, .5 if j%2 else -.5)
            elif name != "space":
                for i, pitch in enumerate(triad):
                    play(at+i*.04, "keys", pitch, meter-.25, .21, .34)

            part = reply if verse == 1 or k in (3, 7) else lead
            for j, c in enumerate(bar):
                if c in ".-":
                    continue
                end = j+1
                while end < len(bar) and bar[end] == "-":
                    end += 1
                length = (time(end)-time(j))*.86
                when = at+time(j)
                pitch = note(int(c, 16))
                gain = .98 if j%2 == 0 else .79
                play(when, part, pitch, length, gain, .08)
                if part in ("mallet", "bell", "uke") and length > .7:
                    play(when+.03, "flute", pitch, length, .46, -.11)
                if verse == 2 and j%2 == 0:
                    play(when, "bell", pitch+12, .33, .15, .38)
                if name == "space":
                    play(when+.75, "keys", pitch, .5, .18, -.55)
    save(name, mix, rng)


# Mèo con tung xúc xắc. A little swing on the offbeats.
theme("lobby", 60, 112, .59, "mallet", "flute", [
    ("14651255", "3.53.5-. 6-8.6-.. 5.35.3-2 2---..12 3.53.5-8 6-4.2-.. 2.57.9-7 5---..12"),
    ("43642515", "6-.68-6. 5-3.2-3. 1-3.6--- ..4.3-2. 4-.46-4. 2-5.7-9. 8---5-3. 2---..12"),
    ("14651215", "3.53.5-. 6-8.6-.. 5.35.3-2 2---..12 3.58.a-8 6-4.2-.. 3.51.3-2 5---...."),
])

# Thỏ bông hái dâu. A three-beat stroll.
theme("dalat", 62, 98, .51, "bell", "flute", [
    ("14362415", "5-3.12 4---.. 3-5.78 6---.. 4-6.54 4-6.8- 5--.32 2---.."),
    ("64152345", "3-5-6- 8---6. 5-3-1- 2---.. 2-4-6- 7---5. 6-4-3- 2---.."),
    ("14362415", "5-3.12 4---.. 3-5.78 6---.. 4-6.54 6-8-6. 5-3.21 2---.."),
])

# Đèn lồng biết nhảy. Pentatonic skipping phrases over plucked strings.
theme("hoian", 60, 108, .53, "flute", "mallet", [
    ("16451215", "5-6.8--6 5-3.1--- 2.36.8-. 5---..3. 5-6.8--6 9-6.5-3. 2.31.3-. 2---...."),
    ("64156425", "6---3-5. 6-8-6-5. 3---2-1. 2-5.3-2. 6---3-5. 6-8.9-8. 6-5.3-2. 5---..3."),
    ("16451215", "5-6.8--6 5-3.1--- 2.36.8-. 5---..3. 8-9.a--8 9-6.5-3. 2.31.3-. 2---..3."),
])

# Kẹo bông sao chổi. Syncopated electric keys with a dotted echo.
theme("space", 61, 96, .50, "keys", "bell", [
    ("41654125", "..6.8-9. a--.5-3. ..6.8-6. 5---.... ..6.8-9. a--.5-3. 4-6.4-2. 2---..3."),
    ("63254165", "3--.1-3. 5---3-.. 2--.4-6. 7---5-.. 6--.4-6. 8---5-.. 6-.35-3. 2---...."),
    ("41654125", "..6.8-9. a--.5-3. ..6.8-6. 5---.... ..6.8-9. a--.9-8. 6-4.3-2. 5---...."),
])

# Rồng con tập bay. Bouncy marching pulse, then a softer middle eight.
theme("dragon", 65, 124, .55, "uke", "flute", [
    ("15146425", "1.3.5-35 2.5.7-.. 8-5.3-5. 6---..4. 6.3.1-36 8-6.4-.. 2-4.6-4. 5---...."),
    ("43641525", "8---6-8. 7-5.3-5. 6---3-1. 4-6.5-4. 3---5-3. 2-5.7-5. 6-4.3-2. 5---..0."),
    ("15146415", "1.3.5-35 2.5.7-.. 8-5.3-5. 6---..4. 6.3.1-36 8-6.4-.. 5-3.2-1. 5---..0."),
])
