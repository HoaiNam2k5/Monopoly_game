"""Render five looping piano arrangements of Beethoven themes.
Run from repo root with numpy, scipy and ffmpeg (or FFMPEG env var).
All notes and piano tones are generated here, with no recording or sample library.
"""
import os
import subprocess
from functools import lru_cache
from pathlib import Path

import numpy as np
from scipy.signal import butter, fftconvolve, sosfilt

RATE = 32000
OUT = Path("public/music")


@lru_cache(maxsize=128)
def piano(key):
    # Stretched partials, two slightly detuned strings and a felt hammer.
    freq = 440 * 2 ** ((key - 69) / 12)
    t = np.arange(RATE * 5, dtype=np.float32) / RATE
    rng = np.random.default_rng(key)
    y = np.zeros_like(t)
    for i, weight in enumerate([1, .48, .23, .104, .068, .03, .014, .008], 1):
        hz = freq * i * (1 + .00009 * (i*i - 1))
        phase = 2*np.pi*hz*t
        decay = np.exp(-(.52 + hz/1100 + i*.14)*t)
        string = .64*np.sin(phase) + .36*np.sin(phase*1.00125)
        y += weight * string * decay * (.72 + .28*np.exp(-12*t))
    y += .027 * rng.standard_normal(len(t))*np.exp(-155*t)
    return y * (1-np.exp(-350*t)) * (320 / freq)**.12


class Piece:
    def __init__(self, name, bpm, beats):
        self.name, self.beat = name, 60 / bpm
        self.rng = np.random.default_rng(bpm)
        self.mix = np.zeros((round(beats*self.beat*RATE), 2), dtype=np.float32)

    def note(self, at, key, length, strength=1):
        start = round((at*self.beat + self.rng.uniform(-.006, .006))*RATE) % len(self.mix)
        hold = length*self.beat
        wave = piano(key)[:round((hold+.55)*RATE)]
        t = np.arange(len(wave))/RATE
        pan = np.clip((key-60)*.008, -.24, .24)
        gain = self.rng.uniform(.95, 1.04)*strength
        samples = (gain*wave*np.exp(-11*np.maximum(0,t-hold)))[:, None]*[1-pan, 1+pan]
        n = min(len(samples), len(self.mix)-start)
        self.mix[start:start+n] += samples[:n]
        self.mix[:len(samples)-n] += samples[n:]

    def render(self):
        # Wrap reverb tails into the first bar for a continuous loop.
        for ch in range(2):
            t = np.arange(RATE*2)/RATE
            ir = self.rng.normal(size=len(t))*np.exp(-3.2*t)
            ir[t < .024] = 0
            tail = fftconvolve(self.mix[:,ch], ir * (.21/np.linalg.norm(ir)))
            self.mix[:,ch] += tail[:len(self.mix)]
            self.mix[:len(tail)-len(self.mix),ch] += tail[len(self.mix):]
        filt = butter(2, [34, 4300], btype="bandpass", fs=RATE, output="sos")
        y = sosfilt(filt, np.vstack([self.mix[-RATE:],self.mix]),axis=0)[RATE:]
        y = .82*np.tanh(.143*y/np.sqrt(np.mean(y*y)))
        OUT.mkdir(exist_ok=True, parents=True)
        subprocess.run([os.getenv("FFMPEG","ffmpeg"),"-v","error","-y","-f","f32le",
                        "-ar",str(RATE),"-ac","2","-i","-","-codec:a","libmp3lame",
                        "-b:a","112k",str(OUT/(self.name+".mp3"))],
                       input=y.astype("<f4").tobytes(),check=True)
        print(self.name, round(len(y)/RATE,2), "s")


def elise():
    # Six sixteenths per bar. The pickup is at the end of the previous phrase.
    a = [
        ([], [76,75,76,71,74,72]),
        ([45,52,57], [69,0,0,60,64,69]),
        ([40,52,56], [71,0,0,64,68,71]),
        ([45,52,57], [72,0,0,64,76,75]),
        ([], [76,75,76,71,74,72]),
        ([45,52,57], [69,0,0,60,64,69]),
        ([40,52,56], [71,0,0,64,72,71]),
        ([45,52,57], [69,0,0,0,76,75]),
    ]
    bridge = [
        ([48,55,60],[72,0,0,67,77,76]),
        ([43,55,59],[74,0,0,65,76,74]),
        ([45,52,57],[72,0,0,64,74,72]),
        ([40,52,56],[71,0,0,64,76,64]),
        ([],[76,64,76,64,76,75]),
    ]
    bars = a+a[:-1]+[([45,52,57],[69,0,0,64,71,72])]+bridge+a
    song = Piece("lobby", 108, len(bars)*3)
    for i,(bass, melody) in enumerate(bars):
        for j,k in enumerate(bass):
            song.note(i*3+j/2,k,2-j*.35,.46 if j==0 else .31)
        for j,k in enumerate(melody):
            if k:
                song.note(i*3+j/2,k,1.7 if j==0 and bass else .62,
                          (.81 if j<3 else .66) * (1+.13*np.sin(i*.78)))
    song.mix = np.roll(song.mix,round(song.beat*RATE),axis=0)
    song.render()


def moon(name, bpm, shift):
    # Sonata op. 27 no. 2, first movement. Half-bar triplet figures.
    chords = [(37,56,61,64),(37,56,61,64),(35,56,61,64),(35,56,61,64),
              (33,57,61,64),(30,57,62,66),(32,56,60,66),(32,56,60,63),
              (37,56,61,64),(35,56,61,64),(33,57,61,64),(32,56,60,63),
              (37,56,61,64),(35,59,63,66),(40,59,64,68),(40,56,59,64),
              (33,57,61,64),(30,57,61,66),(32,56,61,64),(32,56,60,63),
              (37,56,61,64),(33,57,61,64),(32,56,60,66),(32,56,60,63)]
    song = Piece(name,bpm,len(chords)*2)
    for i,(root,*triad) in enumerate(chords):
        song.note(2*i,root+shift,2.25,.54)
        song.note(2*i+.018,root+12+shift,2,.25)
        for j in range(6):
            song.note(2*i+j/3,triad[j%3]+shift,1.05,.35+.04*(j%3))
    for bar,key in [(3,68),(4,68),(5,69),(6,68),(7,71),(8,73),(9,68),(10,64),(11,63)]:
        if bar>3:
            song.note(bar*4,key+shift,2.94,.86)
        if bar<10:
            song.note(bar*4+3,key+shift,.74,.69)
            song.note(bar*4+3.75,key+shift,.24,.52)
    song.render()


def joy(name,bpm,shift):
    # Ninth Symphony, finale. Eighth-note grid, '-' extends the previous note.
    verses = ["3-3-4-5- 5-4-3-2- 1-1-2-3- 3--22---",
              "3-3-4-5- 5-4-3-2- 1-1-2-3- 2--11---",
              "2-2-3-1- 2-343-1- 2-343-2- 1-2-0---",
              "3-3-4-5- 5-4-3-2- 1-1-2-3- 2--11---"]
    chords = {"C":[48,55,60,64],"G":[43,55,59,62],"F":[41,53,57,60],
              "A":[45,52,57,60],"D":[38,53,57,62]}
    harmony = ["CCGGCFCG","CCGGCFGC","GCGCGCDG","CCGGCFGC"]
    song = Piece(name,bpm,64)
    for i,verse in enumerate(verses):
        line = verse.replace(" ","")
        for j,symbol in enumerate(line):
            if symbol == "-":
                continue
            key = [55,60,62,64,65,67][int(symbol)]+shift
            hold = 1
            while j+hold<len(line) and line[j+hold]=="-":
                hold += 1
            song.note(16*i+j/2,key,.51*hold,.85 if j%8==0 else .75)
        for j,symbol in enumerate(harmony[i]):
            notes = chords[symbol]
            for step,index in enumerate([0,2,1,2] if shift else [0,1,2,1]):
                song.note(i*16+2*j+step/2,notes[index]+shift,1.9 if step==0 else .86,
                          .51 if step==0 else .28)
    song.render()


if __name__ == "__main__":
    elise()
    moon("dalat", 48, 0)
    moon("space", 43, 3)
    joy("hoian", 83, 0)
    joy("dragon", 102, 2)
