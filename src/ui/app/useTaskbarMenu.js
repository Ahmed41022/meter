import { useEffect, useRef } from "react";
import { switchTargets } from "../../domain/switchTask.js";
import { taskLabel } from "../../domain/tasks.js";

/** How many switches the taskbar menu offers. Windows keeps a Jump List short. */
export const TASKBAR_SWITCHES = 4;

/**
 * What the taskbar menu should offer for this running meter: the tasks it can
 * be switched to, the one just left first (switchTargets), and the meter to
 * stop. Nothing running gives the empty menu, which the desktop app takes as
 * "clear it". Only plain strings, since this crosses to another process.
 */
export function taskbarMenuFor(state, running, now) {
  if (!running?.id) return { items: [], stop: null };
  const project = (state?.projects ?? []).find((p) => p.id === running.projectId) ?? null;
  const items = switchTargets(state, project, running.taskId ?? null, now, TASKBAR_SWITCHES)
    .map((task) => ({ sessionId: running.id, taskId: task.id, label: taskLabel(project, task.id) }));
  return { items, stop: running.id };
}

/** A string that is the same whenever the menu is, so it is sent only on a change. */
export const taskbarMenuKey = (menu) =>
  JSON.stringify([menu.stop, menu.items.map((i) => [i.sessionId, i.taskId, i.label])]);

/**
 * Whether to act on a command from the taskbar menu. The menu is written when
 * the meter starts or changes, and clicked later, so the meter it names may be
 * gone, stopped or already switched by then; a command is carried out only
 * while it names the meter that is running now.
 */
export const commandFor = (command, running) => {
  if (!command || !running?.id || command.sessionId !== running.id) return null;
  if (command.type === "switch" && command.taskId) return { type: "switch", taskId: command.taskId };
  if (command.type === "stop") return { type: "stop" };
  return null;
};

/**
 * The taskbar button's right-click menu in the desktop app: "Switch to <task>"
 * for the tasks the running meter can move to, and "Stop the timer", so tasks
 * can be juggled without opening the window.
 *
 * `running` is the main running session (or null when nothing runs). It is sent
 * through `window.meterShell.setJumpList` (desktop/preload.js) only when the
 * menu changes, never on every tick of the clock, and a click comes back
 * through `meterShell.onCommand` as `onSwitch(fromSessionId, taskId)` or
 * `onStop(sessionId)`.
 *
 * A browser has no `meterShell`, and a desktop app from before this feature has
 * one without these two functions: either way this does nothing. Like
 * useShellTheme, nothing the shell does is allowed to break the page.
 */
export function useTaskbarMenu({ state, now, running, onSwitch, onStop, ready = true }) {
  const sent = useRef(null);
  // The latest of these, for a command that arrives long after the effect ran.
  const live = useRef({});
  live.current = { running, onSwitch, onStop };

  useEffect(() => {
    try {
      const shell = globalThis.meterShell;
      if (typeof shell?.setJumpList !== "function") return;
      const menu = taskbarMenuFor(state, running, now);
      const key = taskbarMenuKey(menu);
      if (key === sent.current) return;
      sent.current = key;
      shell.setJumpList(menu);
    } catch { /* the shell's business, never the page's */ }
  }, [state, now, running]);

  // Not before the ledger has loaded: a menu click that started Meter is held
  // by the desktop app until somebody listens, and listening while no meter is
  // known yet would take it and drop it.
  useEffect(() => {
    if (!ready) return undefined;
    let off;
    try {
      const shell = globalThis.meterShell;
      if (typeof shell?.onCommand !== "function") return undefined;
      off = shell.onCommand((command) => {
        try {
          const { running: current, onSwitch: doSwitch, onStop: doStop } = live.current;
          const act = commandFor(command, current);
          if (!act) return;
          if (act.type === "switch") doSwitch?.(current.id, act.taskId);
          else doStop?.(current.id);
        } catch { /* a command that cannot be carried out is dropped */ }
      });
    } catch { /* no shell to listen to */ }
    return () => {
      try { off?.(); } catch { /* already gone */ }
    };
  }, [ready]);
}
