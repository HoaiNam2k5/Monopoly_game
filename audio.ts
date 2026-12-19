export const levels = {
  music: read("musicVolume", 35),
  effects: read("effectsVolume", 80),
  narrator: localStorage.diceVoice !== "off",
  muted: localStorage.mute === "1",
};
function read(key: string, fallback: number) {
  const raw = localStorage.getItem(key);
  const n = Number(raw);
  return raw !== null && Number.isFinite(n)
    ? Math.max(0, Math.min(100, n))
    : fallback;
}
let mix: ReturnType<typeof createMixer> | undefined;
function createMixer() {
  const ctx = new AudioContext();
  const music = ctx.createGain(),
    effects = ctx.createGain();
  // Keep speech clear over the board. The limiter catches simultaneous hits,
  // without changing the player's saved volume or muting the narrator.
  const master = ctx.createDynamicsCompressor();
  master.threshold.value = -9;
  master.knee.value = 8;
  master.ratio.value = 8;
  master.attack.value = 0.003;
  master.release.value = 0.14;
  master.connect(ctx.destination);
  const backing = ctx.createGain(),
    speech = ctx.createGain();
  music.connect(backing);
  // Roll off metallic transients without filtering the piano or speech.
  const warmth = ctx.createBiquadFilter();
  warmth.type = "highshelf";
  warmth.frequency.value = 1700;
  warmth.gain.value = -6;
  effects.connect(warmth).connect(backing);
  backing.connect(master);
  speech.connect(master);
  speech.gain.value = 0;
  music.gain.value = effects.gain.value = 0;
  return { ctx, music, effects, backing, speech };
}
let track = "",
  current:
    { id: string; source: AudioBufferSourceNode; volume: GainNode } | undefined;
let loading: AbortController | undefined;
function fadeOut() {
  if (!current) return;
  const { volume, source } = current;
  const now = volume.context.currentTime;
  volume.gain.cancelScheduledValues(now);
  volume.gain.setTargetAtTime(0, now, 0.095);
  source.stop(now + 0.5);
  current = undefined;
}
async function playTrack() {
  if (
    !mix ||
    !track ||
    levels.muted ||
    !levels.music ||
    document.hidden ||
    current?.id === track ||
    loading
  )
    return;
  const { ctx, music } = mix;
  const id = track;
  const request = (loading = new AbortController());
  try {
    const response = await fetch("/music/" + id + ".mp3?v=beethoven1", {
      signal: request.signal,
    });
    if (!response.ok) throw Error("Không tải được nhạc " + id);
    const buffer = await ctx.decodeAudioData(await response.arrayBuffer());
    if (request.signal.aborted) return;
    const source = ctx.createBufferSource(),
      volume = ctx.createGain();
    source.buffer = buffer;
    source.loop = true;
    volume.gain.value = 0;
    source.connect(volume).connect(music);
    volume.gain.setTargetAtTime(1, ctx.currentTime, 0.17);
    source.start();
    current = { id, source, volume };
  } catch (error) {
    if (!request.signal.aborted) console.warn(error);
  } finally {
    if (loading === request) loading = undefined;
  }
}
export function changeTrack(id: string) {
  if (track === id) return;
  loading?.abort();
  loading = undefined;
  fadeOut();
  track = id;
  void playTrack();
}
function applyLevels() {
  if (!mix) return;
  const { ctx, music, effects, speech } = mix;
  for (const [gain, value] of [
    [music, levels.music],
    [effects, levels.effects * 0.82],
    [speech, levels.effects],
  ] as const)
    gain.gain.setTargetAtTime(
      levels.muted ? 0 : value / 100,
      ctx.currentTime,
      0.012,
    );
  void playTrack();
}
export function adjust(values: Partial<typeof levels>) {
  Object.assign(levels, values);
  localStorage.diceVoice = levels.narrator ? "on" : "off";
  if (!levels.narrator || levels.muted || !levels.effects) stopVoice();
  localStorage.mute = levels.muted ? "1" : "0";
  localStorage.musicVolume = String(levels.music);
  localStorage.effectsVolume = String(levels.effects);
  applyLevels();
}
export function unlock() {
  if (!window.AudioContext || document.hidden) return;
  if (!mix) {
    mix = createMixer();
    applyLevels();
  }
  if (mix.ctx.state === "suspended") void mix.ctx.resume().catch(() => {});
}
export function visibility() {
  if (document.hidden) {
    stopVoice();
    void mix?.ctx.suspend();
  } else {
    unlock();
    void playTrack();
  }
}

let siren: GainNode | undefined;
export function stopSiren() {
  siren?.disconnect();
  siren = undefined;
}
function channel() {
  // Do not queue stale rolls or effects behind a browser autoplay lock.
  if (
    mix?.ctx.state !== "running" ||
    levels.muted ||
    !levels.effects ||
    document.hidden
  )
    return;
  return mix;
}

// Render each stereo cue once. A full cast costs two short buffer sources,
// rather than creating a separate audio graph for every clap and performer.
function theatreClip(ctx: AudioContext, applause: boolean) {
  const rate = 24000;
  const clip = ctx.createBuffer(2, rate * (applause ? 2 : 1), rate);
  for (let side = 0; side < 2; side++) {
    const samples = clip.getChannelData(side);
    if (!applause) {
      // Velvet picks up speed, rustles along the rail, then pools at the sides.
      let soft = 0,
        cloth = 0,
        low = 0;
      for (let i = 0; i < rate; i++) {
        const t = i / rate;
        const speed = Math.sin(Math.PI * Math.pow(t, 0.75));
        soft += (Math.random() * 2 - 1 - soft) * (0.08 + speed * 0.08);
        cloth += (soft - cloth) * 0.19;
        low += (cloth - low) * 0.035;
        const folds = Math.sin(2 * Math.PI * (7 * t + 8 * t * t) + side);
        samples[i] = (cloth - low) * speed ** 2 * (0.19 + 0.035 * folds);
      }
      continue;
    }
    // Independent rhythms, distances and short double impacts of palms/fingers.
    for (let person = 0; person < 14; person++) {
      const beat = 0.19 + Math.random() * 0.17;
      const level = person < 3 ? 0.29 : 0.13;
      const end = 1.15 + Math.random() * 0.65;
      for (
        let t = Math.random() * 0.24;
        t < end;
        t += beat + Math.random() * 0.04
      ) {
        const start = Math.floor(t * rate);
        const gap = 90 + Math.floor(Math.random() * 180);
        let body = 0,
          palm = 0,
          bass = 0,
          energy = level;
        for (let j = 0; j < 3600; j++) {
          if (j === gap) energy += level * 0.52;
          body += (Math.random() * 2 - 1 - body) * 0.63;
          palm += (body - palm) * 0.36;
          bass += (palm - bass) * 0.13;
          samples[start + j] += (palm - bass) * energy;
          energy *= 0.997;
        }
      }
    }
  }
  return clip;
}

let curtainClip: AudioBuffer | undefined, applauseClip: AudioBuffer | undefined;
export function stageSounds() {
  const playing = new Set<AudioBufferSourceNode>();
  let lastCurtain = -1,
    lastApplause = -2;
  function play(applause: boolean) {
    const mixer = channel();
    if (!mixer) return;
    const { ctx, effects } = mixer;
    const now = ctx.currentTime;
    // Four staggered seats share a single audience and curtain sweep.
    if (now - (applause ? lastApplause : lastCurtain) < (applause ? 2 : 1))
      return;
    const src = ctx.createBufferSource();
    if (applause) {
      lastApplause = now;
      src.buffer = applauseClip ??= theatreClip(ctx, true);
    } else {
      lastCurtain = now;
      src.buffer = curtainClip ??= theatreClip(ctx, false);
    }
    playing.add(src);
    src.onended = () => playing.delete(src);
    src.connect(effects);
    src.start();
  }
  return {
    curtain: () => play(false),
    applause: () => play(true),
    stop: () => {
      for (const src of playing) src.stop();
      playing.clear();
    },
  };
}
const voices = new Map<number, AudioBuffer>();
let generation = 0;
let voice: AudioBufferSourceNode | undefined;
export function stopVoice() {
  generation++;
  voice?.stop();
  voice = undefined;
  if (mix) {
    const now = mix.ctx.currentTime;
    mix.backing.gain.cancelScheduledValues(now);
    mix.backing.gain.setTargetAtTime(1, now, 0.08);
  }
}
export async function announceDice(dice: number[]) {
  stopVoice();
  const key = generation;
  const bus = channel();
  if (
    !levels.narrator ||
    !bus ||
    dice.length !== 2 ||
    !dice.every((n) => Number.isInteger(n) && n >= 1 && n <= 6)
  )
    return;
  const total = dice[0] + dice[1];
  const start = bus.ctx.currentTime + 0.58;
  try {
    let clip = voices.get(total);
    if (!clip) {
      const res = await fetch("/voice/" + total + ".mp3?v=number");
      if (!res.ok) return;
      clip = await bus.ctx.decodeAudioData(await res.arrayBuffer());
      voices.set(total, clip);
    }
    if (key !== generation || !channel() || bus.ctx.currentTime > start + 1.5)
      return;
    const node = bus.ctx.createBufferSource();
    node.buffer = clip;
    node.connect(bus.speech);
    voice = node;
    node.onended = () => {
      if (voice === node) voice = undefined;
    };
    const when = Math.max(bus.ctx.currentTime, start);
    const duck = bus.backing.gain;
    duck.setTargetAtTime(0.48, when, 0.032);
    duck.setTargetAtTime(1, when + (total >= 11 ? 0.83 : 0.55), 0.105);
    node.start(when, 0.12);
  } catch {
    // Missing audio should never interrupt the turn.
  }
}
function tone(
  bus: GainNode,
  at: number,
  length: number,
  hz: number,
  end: number,
  gain: number,
  type: OscillatorType = "sine",
  sustain = 0,
) {
  const ctx = bus.context,
    start = ctx.currentTime + at;
  const o = ctx.createOscillator(),
    v = ctx.createGain();
  o.type = type;
  o.frequency.setValueAtTime(hz, start);
  o.frequency.exponentialRampToValueAtTime(end, start + length);
  v.gain.setValueAtTime(0, start);
  v.gain.linearRampToValueAtTime(gain, start + 0.004);
  if (sustain) v.gain.setValueAtTime(gain, start + length * sustain);
  v.gain.exponentialRampToValueAtTime(0.0001, start + length);
  o.connect(v).connect(bus);
  o.start(start);
  o.stop(start + length);
}
function noise(
  bus: GainNode,
  at: number,
  length: number,
  hz: number,
  gain: number,
) {
  const ctx = bus.context,
    start = ctx.currentTime + at;
  const src = ctx.createBufferSource(),
    v = ctx.createGain(),
    filter = ctx.createBiquadFilter();
  src.buffer = ctx.createBuffer(
    1,
    Math.ceil(ctx.sampleRate * length),
    ctx.sampleRate,
  );
  const samples = src.buffer.getChannelData(0);
  for (let i = 0; i < samples.length; i++) samples[i] = Math.random() * 2 - 1;
  filter.type = "bandpass";
  filter.frequency.value = hz;
  v.gain.setValueAtTime(gain, start);
  v.gain.exponentialRampToValueAtTime(0.0001, start + length);
  src.connect(filter).connect(v).connect(bus);
  src.start(start);
}
export function sound(hz = 600) {
  const bus = channel()?.effects;
  if (bus) {
    tone(bus, 0, 0.055, 440, 155, 0.07, "triangle");
    tone(bus, 0.01, 0.21, hz, hz * 1.04, 0.095);
    tone(bus, 0.019, 0.15, hz * 2, hz * 2.04, 0.022);
  }
}
export function arrestSound(catchMs: number) {
  stopSiren();
  const mixer = channel();
  if (!mixer) return;
  const bus = (siren = mixer.ctx.createGain());
  bus.connect(mixer.effects);
  const t = catchMs / 1000;
  if (t)
    for (const offset of [0, t / 2]) {
      tone(bus, offset, t / 4, 490, 930, 0.09, "triangle", 0.76);
      tone(bus, offset + t / 4, t / 4, 930, 490, 0.09, "triangle", 0.76);
    }
  tone(bus, t, 0.09, 1400, 680, 0.12, "triangle");
  tone(bus, t + 0.08, 0.17, 280, 90, 0.21, "triangle");
  tone(bus, t + 0.08, 0.22, 2050, 1930, 0.07, "triangle");
  noise(bus, t + 0.07, 0.11, 620, 0.38);
  for (const shift of [0, 0.066]) {
    tone(bus, t + 0.13 + shift, 0.16, 3510, 3280, 0.084);
    noise(bus, t + 0.13 + shift, 0.038, 4950, 0.23);
  }
}
export type Cue =
  "dice" | "step" | "buy" | "build" | "gain" | "cry" | "card" | "broke" | "win";
export function effect(cue: Cue, at = 0) {
  const bus = channel()?.effects;
  if (!bus) return;
  const hit = (
    offset: number,
    hz: number,
    end: number,
    len: number,
    gain = 0.2,
    type: OscillatorType = "triangle",
  ) => tone(bus, at + offset, len, hz, end, gain, type);
  const rustle = (offset: number, duration: number, hz: number, gain: number) =>
    noise(bus, at + offset, duration, hz, gain);
  // Inharmonic partials and short reflections give coins a metallic ring.
  const coin = (offset: number, hz: number, strength: number) => {
    rustle(offset, 0.032, 3900, strength * 0.86);
    hit(offset, hz, hz, 0.51, strength, "sine");
    hit(offset + 0.003, hz * 2.31, hz * 2.31, 0.17, strength * 0.46, "sine");
    hit(offset + 0.085, hz * 0.99, hz * 0.99, 0.27, strength * 0.24, "sine");
  };
  switch (cue) {
    case "dice":
      // Two dice settle at different times on opposite sides of the tray.
      for (const side of [-1, 1]) {
        const pan = bus.context.createStereoPanner();
        const die = bus.context.createGain();
        die.connect(pan).connect(bus);
        const start = bus.context.currentTime + at;
        pan.pan.setValueAtTime(-0.24 * side, start);
        pan.pan.linearRampToValueAtTime(0.42 * side, start + 0.42);
        for (const [i, offset] of [
          0.01, 0.061, 0.125, 0.217, 0.337, 0.418,
        ].entries()) {
          const t =
            at + offset * (side === 1 ? 1.09 : 0.94) + Math.random() * 0.009;
          const energy = (i === 3 ? 1 : 0.79) * (i > 3 ? 0.56 : 1);
          const pitch = 1 + Math.random() * 0.2;
          noise(die, t, 0.047, 2250 * pitch, energy * 0.35);
          tone(die, t, 0.06, 913 * pitch, 633, 0.14 * energy, "triangle");
          tone(die, t + 0.002, 0.084, 279 * pitch, 123, 0.21 * energy);
          tone(die, t + 0.002, 0.035, 2446 * pitch, 1836, 0.071 * energy);
        }
      }
      break;
    case "step":
      hit(0, 206 + Math.random() * 72, 82, 0.084, 0.15);
      rustle(0, 0.041, 1320, 0.15);
      hit(0.018, 521 + Math.random() * 90, 362, 0.06, 0.05, "sine");
      break;
    case "buy":
      rustle(0, 0.16, 1600, 0.49);
      hit(0.02, 320, 110, 0.14);
      coin(0.12, 1244, 0.16);
      coin(0.205, 1866, 0.092);
      break;
    case "build":
      for (const t of [0, 0.16, 0.36]) {
        rustle(t, 0.095, 1800, 0.46);
        hit(t, 330, 106, 0.15, 0.32);
        hit(t + 0.014, 157, 77, 0.21, 0.165, "sine");
        hit(t + 0.022, 725, 623, 0.13, 0.069);
      }
      hit(0.46, 740, 980, 0.2);
      break;
    case "gain":
      for (const [i, n] of [988, 1319, 1976].entries())
        coin(i * 0.092, n, 0.135);
      break;
    case "cry":
      for (const t of [0, 0.32]) {
        hit(t, 365, 680, 0.11, 0.14);
        hit(t + 0.07, 685, t ? 164 : 301, 0.44, 0.23);
        hit(t + 0.08, 691, t ? 170 : 307, 0.4, 0.14);
      }
      break;
    case "card":
      for (let i = 0; i < 5; i++)
        rustle(0.017 * i, 0.037, 1700 + i * 485, 0.17);
      rustle(0, 0.23, 4100, 0.32);
      rustle(0.085, 0.18, 1150, 0.48);
      hit(0.14, 512, 210, 0.1);
      break;
    case "broke":
      for (const [i, n] of [330, 294, 262, 196].entries()) {
        hit(i * 0.28, n, i === 3 ? 71 : n * 0.95, i === 3 ? 1.15 : 0.35, 0.23);
        hit(
          i * 0.28,
          n * 1.5,
          i === 3 ? 99 : n * 1.42,
          i === 3 ? 1.12 : 0.34,
          0.11,
        );
      }
      break;
    case "win":
      for (const [i, n] of [523, 659, 784, 1047, 784, 1047, 1319].entries())
        hit(i * 0.135, n, n, i === 6 ? 1.1 : 0.34, 0.19);
      for (const t of [0.38, 0.89, 1.3]) {
        hit(t, 610, 2060, 0.28, 0.1, "sine");
        rustle(t + 0.23, 0.42, 780, 0.48);
        for (let j = 0; j < 9; j++)
          rustle(t + 0.25 + j * 0.035, 0.1, 3400, 0.19);
      }
      for (let i = 0; i < 14; i++)
        hit(0.6 + i * 0.054, 320 + i * 14, 750 + i * 18, 0.86, 0.043, "sine");
  }
}

// Keep the saved volume untouched while the result fanfare has the foreground.
let celebrating = false;
export const localMusicGain = () => (celebrating ? 0.12 : 1);
export function victoryMusic() {
  unlock();
  if (!mix || levels.muted || !levels.music || document.hidden) return;
  const { ctx, music } = mix;
  const band = ctx.createGain();
  band.connect(music);
  // Let the existing win / elimination sound answer first. Four bars in C major.
  const beat = 0.4,
    start = 1.8;
  const hz = (n: number) => 440 * 2 ** ((n - 69) / 12);
  const notes = [
    [0, 67, 0.5],
    [0.5, 72, 0.5],
    [1, 76, 0.75],
    [2, 79, 1.35],
    [3.5, 76, 0.45],
    [4, 77, 0.75],
    [5, 81, 0.5],
    [5.5, 79, 0.5],
    [6, 77, 1.35],
    [7.5, 72, 0.45],
    [8, 74, 0.5],
    [8.5, 76, 0.5],
    [9, 77, 0.5],
    [9.5, 79, 0.5],
    [10, 83, 1.2],
    [11.5, 79, 0.45],
    [12, 84, 2.8],
    [14, 79, 0.4],
    [14.5, 84, 1.5],
  ];
  for (const [offset, key, length] of notes) {
    const t = start + offset * beat,
      f = hz(key);
    tone(band, t, length * beat + 0.09, f, f, 0.21, "triangle", 0.38);
    tone(band, t, 0.38, f * 2, f * 2, 0.052);
  }
  for (const [i, chord] of [
    [48, 60, 64, 67],
    [41, 60, 65, 69],
    [43, 59, 62, 67],
    [48, 60, 64, 67],
  ].entries()) {
    const t = start + i * 4 * beat;
    for (const pulse of [0, 2]) {
      const bass = hz(chord[0] + (pulse && i !== 3 ? 7 : 0));
      tone(band, t + pulse * beat, 0.56, bass, bass, 0.24, "triangle", 0.2);
      tone(band, t + pulse * beat, 0.16, 140, 51, 0.16);
    }
    for (const key of chord.slice(1)) {
      for (const pulse of i === 3 ? [0, 2.5] : [0.5, 1.5, 2.5, 3.5]) {
        const f = hz(key);
        tone(
          band,
          t + pulse * beat,
          i === 3 ? 0.84 : 0.24,
          f,
          f,
          0.074,
          "triangle",
          0.13,
        );
      }
    }
  }
  function duck(value: boolean) {
    celebrating = value;
    document.dispatchEvent(new Event("award-volume"));
  }
  duck(true);
  // A background tab may have suspended the audio clock while this timer ran.
  function finish() {
    if (!celebrating) return;
    clearTimeout(end);
    band.disconnect();
    duck(false);
  }
  const end = window.setTimeout(finish, 8600);
  return finish;
}
