import { lazy, Suspense, useEffect, useState } from "react";
import { createRoot } from "react-dom/client";
import { enableAudio, playSound } from "./audio";
import { levels } from "./levels";
import type { Selection } from "./Game";
import {
  useSave,
  setSettings,
  defaultSettings,
  resetSettings,
  unlocked,
} from "./storage";
import { ru, en } from "./i18n";
import { awardedStars } from "./rating";
import { Stars } from "./Stars";
import css from "./ui.module.scss";

const Game = lazy(() =>
  import("./Game").then((module) => ({ default: module.Game })),
);

function App() {
  const data = useSave();
  const { learned, settings, best } = data;
  const t = settings.lang === "ru" ? ru : en;
  const [session, setSession] = useState<
    (Selection & { key: number }) | undefined
  >(() => (learned ? undefined : { id: 0, phase: "practice", key: 1 }));
  const [settingsOpen, showSettings] = useState(false);
  const [dev, setDev] = useState(false);
  const [mockLearned, setMockLearned] = useState(false);
  const available = dev ? levels.length : learned ? unlocked(data) : 0;
  const play = (next: Selection) => {
    playSound("tap");
    setSession((previous) => ({ ...next, key: (previous?.key ?? 0) + 1 }));
  };
  const practice = () => play({ id: 0, phase: "practice", test: dev });
  useEffect(() => {
    document.documentElement.lang = settings.lang;
    document.title = t.title;
  }, [settings.lang, t.title]);
  useEffect(() => {
    const unlock = () => enableAudio();
    window.addEventListener("pointerdown", unlock, { once: true });
    window.addEventListener("keydown", unlock, { once: true });
    return () => {
      window.removeEventListener("pointerdown", unlock);
      window.removeEventListener("keydown", unlock);
    };
  }, []);
  return (
    <main className={css.shell}>
      {session ? (
        <Game
          key={session.key}
          t={t}
          selection={session}
          play={play}
          close={() => setSession(undefined)}
          openSettings={() => showSettings(true)}
        />
      ) : (
        <>
          <header className={css.brandBar}>
            <div className={css.brand}>
              <span aria-hidden="true">↝</span>
              <strong>{t.title}</strong>
            </div>
            <div className={css.actions}>
              <button
                onClick={() =>
                  setSettings({ lang: settings.lang === "ru" ? "en" : "ru" })
                }
              >
                {settings.lang === "ru" ? "EN" : "RU"}
              </button>
              <button onClick={() => showSettings(true)}>{t.settings}</button>
              {import.meta.env.VITE_ENABLE_DEV_TOOLS === "1" && (
                <button aria-pressed={dev} onClick={() => setDev(!dev)}>
                  DEV
                </button>
              )}
            </div>
          </header>
          <div className={css.intro}>
            <div>
              <h1>{t.campaign}</h1>
              <p>
                {
                  Object.keys(best).filter((k) =>
                    levels.some((l) => l.id === +k),
                  ).length
                }{" "}
                / {levels.length}
              </p>
            </div>
            <button
              className={css.primary}
              onClick={
                learned || (mockLearned && dev)
                  ? () =>
                      play({
                        id: Math.max(1, unlocked(data)),
                        phase: "campaign",
                        test: dev,
                      })
                  : practice
              }
            >
              {learned || (mockLearned && dev) ? t.continue : t.play}
            </button>
          </div>
          <div className={css.grid} aria-label={t.choose}>
            {levels.map((level) => (
              <button
                key={level.id}
                className={css.card}
                disabled={level.id > available}
                aria-describedby={`rating-${level.id}`}
                aria-label={`${t.level} ${level.id}${level.id > available ? ` · ${t.locked}` : ""}`}
                onClick={() =>
                  play({ id: level.id, phase: "campaign", test: dev })
                }
              >
                <strong>{String(level.id).padStart(2, "0")}</strong>
                <Stars
                  label={t.stars}
                  id={`rating-${level.id}`}
                  count={
                    best[level.id]
                      ? awardedStars(best[level.id].score, level.coins.length)
                      : 0
                  }
                />
              </button>
            ))}
          </div>
          <p className={css.starRules}>{t.starRules}</p>
          <footer className={css.actions}>
            {(learned || dev) && <button onClick={practice}>{t.replay}</button>}
            {import.meta.env.VITE_ENABLE_DEV_TOOLS === "1" && dev && (
              <label>
                <input
                  type="checkbox"
                  checked={mockLearned}
                  onChange={(e) => setMockLearned(e.target.checked)}
                />{" "}
                DEV · {t.practice} ✓
              </label>
            )}
          </footer>
        </>
      )}
      {settingsOpen && (
        <div className={css.backdrop} onClick={() => showSettings(false)}>
          <section
            role="dialog"
            aria-modal="true"
            aria-label={t.settings}
            className={css.dialog}
            onClick={(e) => e.stopPropagation()}
          >
            <h2>{t.settings}</h2>
            <label>
              {t.language}
              <select
                value={settings.lang}
                onChange={(e) =>
                  setSettings({ lang: e.target.value === "en" ? "en" : "ru" })
                }
              >
                <option value="ru">Русский</option>
                <option value="en">English</option>
              </select>
            </label>
            {(["sensitivity", "effects", "music"] as const).map((key) => (
              <label key={key}>
                <span>
                  {t[key]}
                  {key === "sensitivity" && ` · ${settings.sensitivity}×`}
                </span>
                <input
                  type="range"
                  aria-label={t[key]}
                  min={key === "sensitivity" ? 0.25 : 0}
                  max={key === "sensitivity" ? 3 : 1}
                  step=".05"
                  value={settings[key]}
                  onChange={(e) =>
                    setSettings({ [key]: Number(e.target.value) })
                  }
                />
              </label>
            ))}
            <div className={css.actions}>
              <button
                onClick={() =>
                  setSettings({ sensitivity: defaultSettings.sensitivity })
                }
                disabled={settings.sensitivity === defaultSettings.sensitivity}
              >
                {t.resetSensitivity}
              </button>
              <button onClick={resetSettings}>{t.resetSettings}</button>
            </div>
            <button
              autoFocus
              className={css.primary}
              onClick={() => showSettings(false)}
            >
              {t.close}
            </button>
          </section>
        </div>
      )}
    </main>
  );
}
createRoot(document.querySelector("#root")!).render(
  <Suspense>
    <App />
  </Suspense>,
);
