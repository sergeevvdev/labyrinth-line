import { useSave } from "./storage";

let context: AudioContext | undefined;
let musicBus: GainNode | undefined;
let song: number | undefined;
let note = 0;

function tone(
  frequency: number,
  start: number,
  duration: number,
  volume: number,
  destination: AudioNode,
) {
  if (!context || volume <= 0) return;
  const wave = context.createOscillator();
  const gain = context.createGain();
  wave.type = "sine";
  wave.frequency.value = frequency;
  gain.gain.setValueAtTime(0.0001, start);
  gain.gain.exponentialRampToValueAtTime(volume, start + 0.026);
  gain.gain.exponentialRampToValueAtTime(0.0001, start + duration);
  wave.connect(gain).connect(destination);
  wave.start(start);
  wave.stop(start + duration);
}

// Original ambient accompaniment, four bars at 75 BPM.
const voicings = [
  [45, 52, 59, 60],
  [41, 48, 55, 57],
  [48, 55, 62, 64],
  [43, 50, 57, 59],
];
const pattern = [0, 2, 1, 3, 2, 1, 3, 2];
export function enableAudio() {
  if (typeof AudioContext === "undefined") return;
  context ??= new AudioContext();
  void context.resume().catch(() => {});
  if (musicBus) return;
  musicBus = context.createGain();
  musicBus.connect(context.destination);
  document.addEventListener("visibilitychange", () => {
    if (document.hidden) void context?.suspend().catch(() => {});
    else void context?.resume().catch(() => {});
  });
  song = window.setInterval(() => {
    if (!context || !musicBus || context.state !== "running") return;
    const chord = voicings[Math.floor(note / 8) % voicings.length];
    const pitch = chord[pattern[note % 8]];
    tone(
      440 * 2 ** ((pitch - 69) / 12),
      context.currentTime,
      0.72,
      0.15,
      musicBus,
    );
    if (note % 8 === 0)
      tone(
        440 * 2 ** ((chord[0] - 81) / 12),
        context.currentTime,
        2.4,
        0.1,
        musicBus,
      );
    note++;
  }, 400);
  musicBus.gain.value = useSave.getState().settings.music;
}
useSave.subscribe(({ settings }) => {
  if (musicBus && context)
    musicBus.gain.setTargetAtTime(settings.music, context.currentTime, 0.04);
});
export function playSound(event: "coin" | "win" | "hit" | "ready" | "tap") {
  if (!context) return;
  const notes = {
    coin: [670, 870],
    win: [520, 650, 780],
    hit: [160, 110],
    ready: [440],
    tap: [380],
  }[event];
  notes.forEach((f, i) =>
    tone(
      f,
      context!.currentTime + i * 0.09,
      0.18,
      useSave.getState().settings.effects * 0.18,
      context!.destination,
    ),
  );
}
if (import.meta.hot)
  import.meta.hot.dispose(() => {
    clearInterval(song);
    void context?.close();
  });
