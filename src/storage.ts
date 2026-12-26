import { create } from "zustand";
import { z } from "zod";
import { levels } from "./levels";

const record = z.object({
  score: z.number().int().nonnegative(),
  seconds: z.number().nonnegative(),
});
const schema = z.object({
  version: z.literal(1),
  learned: z.boolean(),
  best: z.record(z.string(), record),
  settings: z.object({
    lang: z.enum(["ru", "en"]),
    sensitivity: z.number().min(0.25).max(3),
    effects: z.number().min(0).max(1),
    music: z.number().min(0).max(1),
    trail: z.boolean().default(true),
  }),
});
type Save = z.infer<typeof schema>;
type Settings = Save["settings"];
export interface SaveRepository {
  load(): Save;
  save(data: Save): void;
}
export const defaultSettings: Settings = {
  lang: "ru",
  sensitivity: 1,
  effects: 0.5,
  music: 0.2,
  trail: true,
};
const defaults: Save = {
  version: 1,
  learned: false,
  best: {},
  settings: defaultSettings,
};
export const localRepository: SaveRepository = {
  load() {
    try {
      const raw = localStorage.getItem("labyrinth-line.v1");
      if (!raw)
        return {
          ...defaults,
          learned: localStorage.getItem("loop.complete") === "1",
        };
      return schema.parse(JSON.parse(raw));
    } catch {
      return defaults;
    }
  },
  save(data) {
    try {
      localStorage.setItem("labyrinth-line.v1", JSON.stringify(data));
    } catch {
      /* Storage may be disabled. */
    }
  },
};
export function unlocked(data: Save) {
  return (
    levels.findIndex((l) => !Object.hasOwn(data.best, l.id)) + 1 ||
    levels.length
  );
}
export const useSave = create<Save>(() => localRepository.load());
useSave.subscribe((data) => localRepository.save(data));
export const setSettings = (settings: Partial<Settings>) =>
  useSave.setState((s) => ({ settings: { ...s.settings, ...settings } }));
export const resetSettings = () =>
  useSave.setState({ settings: { ...defaultSettings } });
export function recordWin(
  id: number,
  score: number,
  seconds: number,
  completesTutorial = false,
) {
  useSave.setState((s) => {
    if (id > unlocked(s)) return s;
    const learned = s.learned || completesTutorial;
    const best = s.best[id];
    if (
      best &&
      (best.score > score || (best.score === score && best.seconds <= seconds))
    )
      return learned === s.learned ? s : { learned };
    return { learned, best: { ...s.best, [id]: { score, seconds } } };
  });
}
