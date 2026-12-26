import { lazy, Suspense, useEffect, useRef, useState } from "react";
import { Run, type Phase } from "./core";
import { tutorial, levels, type Point } from "./levels";
import { mountScene } from "./scene";
import { connectInput, defaultInput } from "./input";
import { playSound } from "./audio";
import { recordWin, useSave } from "./storage";
import type { Copy } from "./i18n";
import { awardedStars, POINTS_PER_OBJECT } from "./rating";
import { Stars } from "./Stars";
import css from "./ui.module.scss";

const DebugPanel =
  import.meta.env.VITE_ENABLE_DEV_TOOLS === "1"
    ? lazy(() => import("./debug"))
    : null;
export type Selection = { id: number; phase: Phase; test?: boolean };
type Props = {
  t: Copy;
  selection: Selection;
  play: (next: Selection) => void;
  close: () => void;
};
export function Game({ t, selection, play, close }: Props) {
  const { id, phase, test } = selection;
  const board = useRef<HTMLDivElement>(null);
  const canvas = useRef<HTMLDivElement>(null);
  const stick = useRef<HTMLDivElement>(null);
  const choosePoint = useRef(false);
  const boxes = useRef(false);
  const input = useRef({ ...defaultInput });
  const [control, setControl] = useState<"auto" | "mouse" | "stick">("auto");
  const [coarse, setCoarse] = useState(
    () => matchMedia("(pointer:coarse)").matches,
  );
  const usingStick = control === "stick" || (control === "auto" && coarse);
  const [fallback, setFallback] = useState(false);
  const [run] = useState(
    () =>
      new Run(
        id === 0
          ? { ...tutorial, mode: phase === "practice" ? 0 : 3 }
          : { ...levels[id - 1] },
        phase,
      ),
  );
  const [, paint] = useState(0);
  const refresh = () => paint((n) => n + 1);
  useEffect(() => {
    const media = matchMedia("(pointer:coarse)");
    const change = () => setCoarse(media.matches);
    media.addEventListener("change", change);
    return () => media.removeEventListener("change", change);
  }, []);
  useEffect(() => {
    const controller = connectInput(
      board.current!,
      usingStick ? stick.current : null,
      run,
      () => useSave.getState().settings.sensitivity,
      input.current,
      setFallback,
      test
        ? (x, y) => {
            if (!choosePoint.current) return false;
            choosePoint.current = false;
            if (!run.hazard(x, y)) {
              run.x = x;
              run.y = y;
            }
            return true;
          }
        : undefined,
    );
    run.onChange = () => {
      if (!test && run.state === "won" && run.phase !== "practice")
        recordWin(id, run.score, run.elapsed);
      refresh();
    };
    run.onSound = playSound;
    let last = 0;
    let hud = "";
    const destroy = mountScene(
      canvas.current!,
      run,
      (dt) => {
        controller.tick(dt);
        run.tick(dt);
        last += dt;
        if (last >= 0.08) {
          last = 0;
          const next = [
            Math.ceil(run.remaining),
            Math.ceil(run.delay),
            run.state,
          ].join();
          if (test || next !== hud) {
            hud = next;
            refresh();
          }
        }
      },
      () => !!test && boxes.current,
    );
    return () => {
      destroy();
      controller.destroy();
      run.onChange = () => {};
    };
  }, [run, id, test, usingStick]);
  const start = (nextId: number, nextPhase: Phase) =>
    play({ id: nextId, phase: nextPhase, test });
  const setPoint = ([x, y]: Point) => {
    if (!run.hazard(x, y)) {
      run.x = x;
      run.y = y;
      refresh();
    }
  };
  const practice = run.phase === "practice";
  const displayMode = id > 0 || run.phase === "revealed";
  const mode = t[(["noMode", "x", "y", "both"] as const)[run.level.mode]];
  const gameTitle =
    id === 0 ? t.practice : `${t.level} ${String(id).padStart(2, "0")}`;
  const restart = () => run.restart();
  const maxScore = run.level.coins.length * POINTS_PER_OBJECT;
  const showRating = id > 0 && run.state === "won";
  let overlay:
    | { title: string; body?: string; action?: () => void; button?: string }
    | undefined;
  switch (run.state) {
    case "paused":
      overlay = {
        title: t.pause,
        action: () => run.resume(),
        button: t.continue,
      };
      break;
    case "hit":
      overlay = {
        title: t[run.reason === "release" ? "released" : run.reason],
      };
      break;
    case "count":
      overlay = { title: String(Math.max(1, Math.ceil(run.delay))) };
      break;
    case "lost":
      overlay = { title: t.lost, button: t.retry, action: restart };
      break;
    case "reveal":
      overlay = {
        title: t.reveal,
        body: t.revealedHint,
        button: t.continue,
        action: () => run.reveal(),
      };
      break;
    case "won":
      if (practice)
        overlay = {
          title: t.surprise,
          button: t.again,
          action: () => start(0, "surprise"),
        };
      else if (id === 0)
        overlay = {
          title: t.finish,
          body: run.phase === "surprise" ? t.revealedHint : undefined,
          button: t.goMap,
          action: close,
        };
      else if (id < levels.length)
        overlay = {
          title: t.finish,
          button: t.next,
          action: () => start(id + 1, "campaign"),
        };
      else
        overlay = {
          title: t.complete,
          button: t.map,
          action: close,
        };
      break;
  }
  return (
    <section className={usingStick ? css.touchGame : undefined}>
      <header className={css.gameHeader}>
        <button onClick={close}>← {t.map}</button>
        <div>
          <h1>
            {gameTitle}
            {test && <small> DEV</small>}
          </h1>
          {displayMode && <span>{mode}</span>}
        </div>
        <div className={css.hud} aria-label={t.level}>
          {!practice && run.phase !== "surprise" && (
            <>
              <span title={t.seconds}>
                ◷{" "}
                <span data-testid="time">
                  {run.untimed ? "∞" : Math.ceil(run.remaining)}
                </span>
              </span>
              <span title={t.attempts}>
                ♥{" "}
                <span data-testid="lives">{run.infinite ? "∞" : run.left}</span>
              </span>
              <span title={t.points}>
                ✦ {run.score}
                {id > 0 && `/${maxScore}`}
              </span>
            </>
          )}
          <button
            aria-label={t.pause}
            onClick={() =>
              run.state === "paused" ? run.resume() : run.pause()
            }
          >
            <span className={css.pauseIcon} aria-hidden="true" />
          </button>
          <button aria-label={t.restart} onClick={restart}>
            ↻
          </button>
        </div>
      </header>
      <div className={css.playArea}>
        <div className={css.board} ref={board} aria-label={t.canvas}>
          <div ref={canvas} />
          {overlay && (
            <div className={css.overlay} role="status" aria-label="Game state">
              <h2>{overlay.title}</h2>
              {overlay.body && <p>{overlay.body}</p>}
              {showRating && (
                <div className={css.result}>
                  <Stars
                    label={t.stars}
                    count={awardedStars(run.score, run.level.coins.length)}
                  />
                  <p>
                    {t.points} {run.score}/{maxScore}
                  </p>
                </div>
              )}
              {overlay.action && (
                <div className={css.actions}>
                  <button className={css.primary} onClick={overlay.action}>
                    {overlay.button}
                  </button>
                  {showRating && <button onClick={restart}>{t.retry}</button>}
                </div>
              )}
            </div>
          )}
        </div>
        {usingStick && (
          <div className={css.controller}>
            <div aria-label={t.pad} className={css.stick} ref={stick}>
              <div />
            </div>
          </div>
        )}
      </div>
      <p className={css.hint}>
        {usingStick ? t.touch : t.mouse}
        {!usingStick && fallback && ` · ${t.fallback}`}
      </p>
      {DebugPanel && test && (
        <Suspense>
          <DebugPanel
            {...{
              run,
              control,
              setControl,
              input,
              boxes,
              choosePoint,
              setPoint,
              refresh,
              play,
            }}
          />
        </Suspense>
      )}
    </section>
  );
}
