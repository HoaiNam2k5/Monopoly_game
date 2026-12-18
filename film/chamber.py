"""Render the game's classical loops from note data, with no sampled recordings.
Run from repo root with Python, NumPy, SciPy and ffmpeg (or set FFMPEG).
The arrangements abbreviate and vary public domain themes to loop cleanly.
"""
import os
import subprocess
from pathlib import Path
import numpy as np
from scipy.signal import fftconvolve, butter, sosfilt

RATE = 32000
rng = np.random.default_rng(417)
OUT = Path("public/music")
OUT.mkdir(parents=True, exist_ok=True)


def start(bpm, beats):
    global beat, mix
    beat = 60 / bpm
    mix = np.zeros((round(beat * beats * RATE), 2), dtype="f")


def play(at, pitch, duration, level=1, part="piano", pan=0):
    """Inharmonic piano strings, bowed strings and woodwind with soft breaths."""
    key = part == "piano"
    flute = part == "flute"
    freq = 440 * 2 ** ((pitch - 69 + rng.normal(0, .011)) / 12)
    hold = beat * duration
    t = np.arange(int(RATE*(hold + (1.7 if key else .5))), dtype="f") / RATE
    phase = 2*np.pi*freq*t
    if key:
        wave = np.zeros_like(t)
        for i, strength in enumerate([1,.53,.28,.17,.09,.049,.03,.02],1):
            # Piano partials stretch and high harmonics fade before the fundamental.
            p = phase * (i * (1 + .00016 * i*i))
            wave += strength * (np.sin(p) + .48*np.sin(p*1.00145)) * np.exp(-t*(.65+.31*i+.001*freq))
        wave *= (1-np.exp(-t*380)) * np.exp(-np.maximum(0,t-hold)*4.9)
        wave *= .76
    else:
        vib = .00017*freq*np.sin(t*2*np.pi*rng.uniform(4.9,5.9)) * np.clip(t/.26,0,1)
        wave = np.zeros_like(t)
        harmonics = [1,.19,.083,.04] if flute else [1,.59,.41,.33,.19,.13,.077,.039,.019]
        for i, strength in enumerate(harmonics,1):
            p = i * (phase+vib)
            wave += strength * np.sin(p + i*.31)
            if not flute:
                wave += strength*.55*np.sin(p*.9974-i*1.14)
        wave *= np.minimum(1,t/min(.12,hold*.46)) * np.exp(-np.maximum(0,t-hold)*10)
    start_idx = int((at*beat + rng.uniform(-.008,.008))*RATE) % len(mix)
    amp = level * rng.uniform(.94,1.04)
    signal = wave[:,None] * (amp*np.sqrt([1-pan,1+pan]))
    n = min(len(mix)-start_idx,len(signal))
    mix[start_idx:start_idx+n] += signal[:n]
    mix[:len(signal)-n] += signal[n:]


def save(name):
    # Diffuse stereo hall, folding the tail into the start of the next loop.
    t = np.arange(int(RATE*1.65)) / RATE
    for i in range(2):
        ir = rng.normal(size=len(t))*np.exp(-4.6*t)
        ir[:int(RATE*.027)] = 0
        ir *= .28/np.sqrt(np.sum(ir*ir))
        wet = fftconvolve(mix[:,i], ir)
        mix[:,i] += wet[:len(mix)]
        mix[:len(wet)-len(mix),i] += wet[len(mix):]
    audio = sosfilt(butter(2, 42, "highpass",fs=RATE,output="sos"),mix,axis=0)
    audio = .89*np.tanh(audio*.195/np.sqrt(np.mean(audio*audio)))
    subprocess.run([os.environ.get("FFMPEG","ffmpeg"),"-loglevel","error","-y","-f","f32le",
        "-ar",str(RATE),"-ac","2","-i","-","-codec:a","libmp3lame","-b:a","112k",
        str(OUT/(name+".mp3"))],input=audio.astype("<f4").tobytes(),check=True)
    print(name, len(mix)/RATE, "seconds", flush=True)


def ensemble(name, key, bpm, chords, phrases):
    # Scale degrees 1–7, with 8,9,a,b,c above the octave and 0 below the tonic.
    def note(i):
        n = int(i, 16) - 1
        return key + 12*(n//7) + [0,2,4,5,7,9,11][n%7]
    start(bpm, len(chords)*4*len(phrases))
    for verse, melody in enumerate(phrases):
        bars = melody.split()
        assert len(bars)==len(chords)
        for k,(chord, bar) in enumerate(zip(chords,bars)):
            at = 4*(verse*len(chords)+k)
            up = int(chord)>3
            bass = note(chord)-12-12*up
            triad = [bass, bass+7, bass+12, bass+([4,3,3,4,4,3][int(chord)-1])+12, bass+19]
            if chord=="5":
                triad[4] = bass+22
            play(at,bass,3.6,.42,"strings",-.35)
            for j,v in enumerate([0,2,3,4,1,2,4,3] if verse%2 else [0,1,2,3,4,3,2,1]):
                play(at+j*.5,triad[v],.82,.62 if j%4==0 else .43,pan=-.29)
            if verse:
                play(at,triad[3],3.8,.24,"strings",.52)
            step = 4/len(bar)
            for j,c in enumerate(bar):
                if c=="-":
                    continue
                duration = step*(1+len(bar[j+1:])-len(bar[j+1:].lstrip("-")))
                when = at+j*step
                p = note(c)
                if verse%2:
                    play(when,p,duration*.9,.83,"flute",.16)
                    play(when,p,duration, .42,pan=.42)
                else:
                    play(when,p,duration,1.1,pan=.3)
                    if verse>0:
                        play(when,p-12,duration*.88,.26,"strings",.18)
    save(name)


# Pachelbel, Canon in D. Ground bass under four progressively ornamented passes.
ensemble("lobby",62,102,"15634145",[
    "a--- 9--- 8--- 7--- 6--- 5--- 6--- 7---",
    "8-3- 7-2- 6-1- 5-0- 4-6- 3-5- 4-6- 5-7-",
    "1321 0725 6568 7675 6543 2123 4564 5654",
    "345-5432 234-4321 123-3210 012-2105 456-6543 345-5432 45678765 567-8764"
])
# Mozart, variations on Ah vous dirai-je, maman. Theme and two light variations.
ensemble("hoian",60,105,"144151511441",[
    "1155 665- 4433 221- 5544 332- 5544 332- 1155 665- 4433 221-",
    "13135657 68685-3- 45453434 23231-3- 56564545 34342-5- 56564545 34342-5- 13135657 68685-3- 45453434 23231---",
    "1155 665- 4433 221- 5544 332- 5544 332- 1155 665- 4433 221-"
])
# Beethoven, Ode to Joy.
ode = "3345 5432 1123 322- 3345 5432 1123 211- 2231 23431-1- 23432-1- 215- 3345 5432 1123 211-"
ensemble("dragon",62,109,"1515151125251511",[ode,ode])
# J.S. Bach, Prelude in C major, BWV 846. Opening progression plus a short cadence.
chords = [
    (48,52,55,60,64),(48,50,57,62,65),(47,50,55,62,65),(48,52,55,60,64),
    (48,52,57,64,69),(48,50,54,57,62),(47,50,55,62,67),(47,48,52,55,60),
    (45,48,52,57,60),(38,45,50,54,60),(43,47,50,55,59),(43,46,52,55,61),
    (41,45,50,57,62),(41,44,50,53,59),(40,43,48,55,60),(40,41,45,48,53),
    (38,41,45,50,53),(43,47,50,53,59),(43,48,52,55,60),(43,47,50,53,59)
]
start(74,4*len(chords))
for k,chord in enumerate(chords):
    for j,n in enumerate([0,1,2,3,4,2,3,4]*2):
        play(k*4+j*.25,chord[n],1.98 if n<2 else .52,.94 if n==0 else .78,pan=(n-2)*.18)
    play(k*4,chord[0],3.8,.26,"strings",-.33)
save("space")
# Beethoven, Für Elise. Main rondo in A minor, 3/8 metre.
phrase = [
 [76,75,76,75,76,71],[74,72,69,None,None,None],[None,None,60,64,69,71],[None,None,64,68,71,72],
 [None,None,64,76,75,76],[75,76,71,74,72,69],[None,None,60,64,69,71],[None,None,64,72,71,69]
]
start(126,3*8*4)
for k in range(4):
    for i,bar in enumerate(phrase):
        at=(k*8+i)*3
        bass=[40,45,45,40,45,40,45,40][i]
        for j,p in enumerate([bass,bass+7,bass+12]):
            play(at+j*.5,p,1.85,.48,pan=-.38)
        for j,p in enumerate(bar):
            if p:
                play(at+j*.5,p,.74 if j!=5 else .92,1,pan=.3)
        if k%2:
            play(at,bass+12,2.87,.31,"strings",-.12)
        if k==2:
            play(at,bass+19,2.75,.23,"flute",.12)
save("dalat")
