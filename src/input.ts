import type { Run } from "./core";
import { SPEED } from "./core";

export function connectInput(
  board: HTMLElement,
  stick: HTMLElement | null,
  run: Run,
  sensitivity: () => number,
  options: { speed: number; deadZone: number },
  fallback: (value: boolean) => void,
  select?: (x: number, y: number) => boolean,
) {
  let pointer: number | null = null;
  let vx = 0,
    vy = 0;
  let lockRequest = false;
  let formerLock = false;
  const events = new AbortController();
  const signal = events.signal;
  const knob = stick?.firstElementChild as HTMLElement | null;
  const surface = stick ?? board;

  function stop() {
    const previous = pointer;
    pointer = null;
    vx = vy = 0;
    if (knob) knob.style.transform = "";
    if (document.pointerLockElement === board) document.exitPointerLock();
    if (previous !== null && surface.hasPointerCapture(previous))
      surface.releasePointerCapture(previous);
  }
  function end() {
    if (stick) stop();
    else run.fail("release");
  }
  function axis(e: PointerEvent) {
    if (!stick || !knob) return;
    const rect = stick.getBoundingClientRect();
    const x = e.clientX - rect.left - rect.width / 2;
    const y = e.clientY - rect.top - rect.height / 2;
    const length = Math.hypot(x, y);
    const fraction = Math.min(1, length / (rect.width * 0.31));
    const amplitude =
      Math.max(0, fraction - options.deadZone) / (1 - options.deadZone);
    vx = (x / (length || 1)) * amplitude;
    vy = (y / (length || 1)) * amplitude;
    const range = rect.width * 0.29;
    knob.style.transform = `translate(${(x / (length || 1)) * range * fraction}px,${(y / (length || 1)) * range * fraction}px)`;
  }

  if (select)
    board.addEventListener(
      "pointerdown",
      (e) => {
        const rect = board.getBoundingClientRect();
        if (
          select(
            ((e.clientX - rect.left) * 720) / rect.width,
            ((e.clientY - rect.top) * 420) / rect.height,
          )
        )
          e.stopImmediatePropagation();
      },
      { signal },
    );
  surface.addEventListener(
    "pointerdown",
    (e) => {
      if (
        !run.active ||
        pointer !== null ||
        e.button !== 0 ||
        (!stick && e.pointerType !== "mouse")
      )
        return;
      if (stick) e.preventDefault();
      pointer = e.pointerId;
      surface.setPointerCapture(pointer);
      if (stick) axis(e);
      else if (board.requestPointerLock && !lockRequest) {
        lockRequest = true;
        try {
          board.requestPointerLock()?.catch(() => {
            lockRequest = false;
            if (!signal.aborted) fallback(true);
          });
        } catch {
          lockRequest = false;
          fallback(true);
        }
      } else fallback(true);
    },
    { signal },
  );
  document.addEventListener(
    "pointerlockerror",
    () => {
      if (lockRequest) fallback(true);
      lockRequest = false;
    },
    { signal },
  );
  document.addEventListener(
    "pointerlockchange",
    () => {
      if (document.pointerLockElement === board) {
        lockRequest = false;
        if (pointer === null) document.exitPointerLock();
        else {
          formerLock = true;
          fallback(false);
        }
      } else if (formerLock) {
        formerLock = false;
        if (pointer !== null) run.pause();
      }
    },
    { signal },
  );
  document.addEventListener(
    "pointermove",
    (e) => {
      if (e.pointerId !== pointer) return;
      if (!(e.buttons & 1)) {
        end();
        return;
      }
      if (stick) axis(e);
      else {
        const scale = (720 / board.clientWidth) * sensitivity();
        run.move(e.movementX * scale, e.movementY * scale);
      }
    },
    { signal },
  );
  document.addEventListener(
    "pointerup",
    (e) => {
      if (e.pointerId === pointer) end();
    },
    { signal },
  );
  // Pointer events only report the final mouse button released.
  document.addEventListener(
    "mouseup",
    (e) => {
      if (!stick && pointer !== null && e.button === 0) end();
    },
    { signal },
  );
  document.addEventListener(
    "pointercancel",
    (e) => {
      if (e.pointerId !== pointer) return;
      if (stick) stop();
      else run.pause();
    },
    { signal },
  );
  surface.addEventListener(
    "lostpointercapture",
    (e) => {
      if (
        e.pointerId === pointer &&
        document.pointerLockElement !== board &&
        !lockRequest
      ) {
        if (stick) stop();
        else run.pause();
      }
    },
    { signal },
  );
  window.addEventListener("blur", () => run.pause(), { signal });
  document.addEventListener(
    "visibilitychange",
    () => {
      if (document.hidden) run.pause();
    },
    { signal },
  );
  run.onStop = stop;
  return {
    tick(dt: number) {
      if (pointer !== null && stick)
        run.move(vx * dt * options.speed, vy * dt * options.speed);
    },
    destroy() {
      stop();
      events.abort();
      run.onStop = () => {};
    },
  };
}
export const defaultInput = { speed: SPEED, deadZone: 0.12 };
