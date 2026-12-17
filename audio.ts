import { assetBase } from "./assetBase";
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
  music.connect(ctx.destination);
  effects.connect(ctx.destination);
  music.gain.value = effects.gain.value = 0;
  return { ctx, music, effects };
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
    const response = await fetch(assetBase + "/music/" + id + ".mp3", {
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
  const { ctx, music, effects } = mix;
  for (const [gain, value] of [
    [music, levels.music],
    [effects, levels.effects],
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
  if (!mix) return;
  if (document.hidden) {
    stopVoice();
    void mix.ctx.suspend();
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
  if (!mix || levels.muted || !levels.effects || document.hidden) return;
  return mix;
}
const voices = new Map<number, AudioBuffer>();
let generation = 0;
let voice: AudioBufferSourceNode | undefined;
export function stopVoice() {
  generation++;
  voice?.stop();
  voice = undefined;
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
      const res = await fetch(assetBase + "/voice/" + total + ".mp3");
      if (!res.ok) return;
      clip = await bus.ctx.decodeAudioData(await res.arrayBuffer());
      voices.set(total, clip);
    }
    if (key !== generation || !channel() || bus.ctx.currentTime > start + 1.5)
      return;
    const node = bus.ctx.createBufferSource();
    node.buffer = clip;
    node.connect(bus.effects);
    voice = node;
    node.onended = () => {
      if (voice === node) voice = undefined;
    };
    node.start(Math.max(bus.ctx.currentTime, start));
  } catch {
    // Missing commentary should never interrupt the turn.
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
  if (bus) tone(bus, 0, 0.19, hz, hz * 1.06, 0.1);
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
  switch (cue) {
    case "dice":
      for (const [i, t] of [0, 0.035, 0.076, 0.12, 0.19, 0.28].entries()) {
        rustle(t, 0.055, 2400, 0.39);
        hit(t, 790 - i * 83, 230, 0.065, 0.19);
      }
      break;
    case "step":
      hit(0, 214, 82, 0.084, 0.15);
      rustle(0, 0.041, 1320, 0.15);
      break;
    case "buy":
      rustle(0, 0.16, 1600, 0.49);
      hit(0.02, 320, 110, 0.14);
      hit(0.12, 1244, 1244, 0.54, 0.16, "sine");
      hit(0.13, 1866, 1866, 0.4, 0.08, "sine");
      break;
    case "build":
      for (const t of [0, 0.16, 0.36]) {
        rustle(t, 0.095, 1800, 0.46);
        hit(t, 330, 106, 0.15, 0.32);
      }
      hit(0.46, 740, 980, 0.2);
      break;
    case "gain":
      for (const [i, n] of [988, 1319, 1976].entries())
        hit(i * 0.092, n, n, 0.38, 0.14, "sine");
      break;
    case "cry":
      for (const t of [0, 0.32]) {
        hit(t, 365, 680, 0.11, 0.14);
        hit(t + 0.07, 685, t ? 164 : 301, 0.44, 0.23);
        hit(t + 0.08, 691, t ? 170 : 307, 0.4, 0.14);
      }
      break;
    case "card":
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
        rustle(t + 0.23, 0.68, 780, 0.48);
        for (let j = 0; j < 9; j++)
          rustle(t + 0.25 + j * 0.035, 0.1, 3400, 0.19);
      }
      for (let i = 0; i < 14; i++)
        hit(0.6 + i * 0.054, 320 + i * 14, 750 + i * 18, 0.86, 0.043, "sine");
  }
}
