import { useState, type RefObject } from "react";
import type { Run, Failure } from "./core";
import type { Selection } from "./Game";
import { levels, type Point } from "./levels";
import { defaultInput } from "./input";
import css from "./ui.module.scss";

type Control = "auto" | "mouse" | "stick";
type Props = {
  run: Run;
  control: Control;
  setControl: (control: Control) => void;
  input: RefObject<typeof defaultInput>;
  boxes: RefObject<boolean>;
  choosePoint: RefObject<boolean>;
  setPoint: (point: Point) => void;
  refresh: () => void;
  play: (selection: Selection) => void;
};
export default function Debug({
  run,
  control,
  setControl,
  input,
  boxes,
  choosePoint,
  setPoint,
  refresh,
  play,
}: Props) {
  const [closed, setClosed] = useState(true);
  const [copy, setCopy] = useState(false);
  const diagnostic = {
    id: run.level.id,
    phase: run.phase,
    state: run.state,
    mode: run.level.mode,
    x: Math.round(run.x),
    y: Math.round(run.y),
    input: run.raw,
    transformed: run.vector,
    remaining: Math.ceil(run.remaining),
    attempts: run.left,
    score: run.score,
    reason: run.reason,
  };
  function number(
    label: string,
    value: number,
    min: number,
    max: number,
    step: number,
    set: (value: number) => void,
  ) {
    return (
      <label>
        {label}
        <input
          type="range"
          min={min}
          max={max}
          step={step}
          value={value}
          onChange={(e) => {
            set(e.currentTarget.valueAsNumber);
            refresh();
          }}
        />
        <output>{value}</output>
      </label>
    );
  }
  function failure(reason: Failure, last = false) {
    if (!run.active) run.reset();
    if (last) {
      run.infinite = false;
      run.left = 1;
    }
    if (reason === "time") run.elapsed = run.level.time;
    run.fail(reason);
  }
  return (
    <aside className={css.debug}>
      <button aria-expanded={!closed} onClick={() => setClosed(!closed)}>
        DEV · {closed ? "▸" : "▾"}
      </button>
      {!closed && (
        <>
          <div className={css.actions}>
            <select
              aria-label="Level"
              value={run.level.id}
              onChange={(e) => {
                const id = Number(e.target.value);
                play({ id, phase: id ? "campaign" : "practice", test: true });
              }}
            >
              <option value="0">0 · Tutorial</option>
              {levels.map((l) => (
                <option key={l.id}>{l.id}</option>
              ))}
            </select>
            <select
              aria-label="Inversion"
              value={run.level.mode}
              onChange={(e) => {
                run.pause();
                run.level.mode = +e.target.value;
                refresh();
              }}
            >
              <option value="0">Normal</option>
              <option value="1">X</option>
              <option value="2">Y</option>
              <option value="3">XY</option>
            </select>
            <select
              aria-label="Controls"
              value={control}
              onChange={(e) => {
                run.pause();
                setControl(e.target.value as Control);
              }}
            >
              <option value="auto">Auto</option>
              <option value="mouse">Mouse</option>
              <option value="stick">Joystick</option>
            </select>
            <label>
              <input
                type="checkbox"
                checked={boxes.current}
                onChange={(e) => {
                  boxes.current = e.target.checked;
                  refresh();
                }}
              />{" "}
              Hitboxes
            </label>
            <label>
              <input
                type="checkbox"
                checked={run.untimed}
                onChange={(e) => {
                  run.untimed = e.target.checked;
                  refresh();
                }}
              />{" "}
              No timer
            </label>
            <label>
              <input
                type="checkbox"
                checked={run.infinite}
                onChange={(e) => {
                  run.infinite = e.target.checked;
                  refresh();
                }}
              />{" "}
              Infinite attempts
            </label>
          </div>
          <div className={css.debugRanges}>
            {number("Radius", run.level.r, 5, 25, 1, (v) => {
              run.level.r = v;
              if (run.hazard(run.x, run.y)) run.reset();
            })}
            {number(
              "Time",
              run.level.time,
              1,
              120,
              1,
              (v) => (run.level.time = v),
            )}
            {number("Attempts", run.level.lives, 1, 12, 1, (v) => {
              run.level.lives = v;
              run.left = v;
            })}
            {number("Countdown", run.count, 0, 5, 0.25, (v) => (run.count = v))}
            {number(
              "Joystick",
              input.current.speed,
              50,
              450,
              10,
              (v) => (input.current.speed = v),
            )}
            {number(
              "Dead zone",
              input.current.deadZone,
              0,
              0.8,
              0.01,
              (v) => (input.current.deadZone = v),
            )}
            {number(
              "Trap speed",
              run.trapSpeed,
              0,
              3,
              0.1,
              (v) => (run.trapSpeed = v),
            )}
          </div>
          <div className={css.actions}>
            <button onClick={() => run.reset()}>Reset attempt</button>
            <button onClick={() => run.restart()}>Restart</button>
            <button
              onClick={() => play({ id: 0, phase: "surprise", test: true })}
            >
              Surprise
            </button>
            <button
              onClick={() => play({ id: 0, phase: "revealed", test: true })}
            >
              Reveal
            </button>
            <button onClick={() => failure("wall")}>Wall</button>
            <button onClick={() => failure("trap")}>Trap</button>
            <button onClick={() => failure("time")}>Timeout</button>
            <button onClick={() => failure("wall", true)}>Last attempt</button>
            <button
              onClick={() => {
                if (!run.active) run.reset();
                run.win();
              }}
            >
              Win
            </button>
            <button onClick={() => setPoint(run.level.path[0])}>Start</button>
            <button onClick={() => setPoint(run.level.path.at(-1)!)}>
              Finish
            </button>
            <button
              onClick={() => {
                choosePoint.current = true;
                refresh();
              }}
              aria-pressed={choosePoint.current}
            >
              Pick point
            </button>
            <button
              onClick={() =>
                run.collect(
                  run.level.coins.findIndex((_, i) => !run.taken.has(i)),
                )
              }
            >
              Collect
            </button>
            <button
              onClick={() => {
                run.taken.clear();
                run.score = 0;
                refresh();
              }}
            >
              Reset points
            </button>
            <button
              onClick={() =>
                play({ id: run.level.id, phase: run.phase, test: true })
              }
            >
              Reset DEV
            </button>
            <button
              onClick={async () => {
                try {
                  await navigator.clipboard.writeText(
                    JSON.stringify(diagnostic),
                  );
                  setCopy(true);
                } catch {
                  setCopy(false);
                }
              }}
            >
              {copy ? "Copied" : "Copy state"}
            </button>
          </div>
          <output className={css.diagnostic}>
            {JSON.stringify(diagnostic)}
          </output>
        </>
      )}
    </aside>
  );
}
