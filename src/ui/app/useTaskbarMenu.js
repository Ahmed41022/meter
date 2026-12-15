import { useEffect, useRef } from "react";
import { switchTargets } from "../../domain/switchTask.js";
import { taskLabel } from "../../domain/tasks.js";
import { liveSessions } from "../../domain/sessions.js";
import { acceptsTime } from "../../domain/projects.js";
import { takesTimeIn } from "../../domain/taskState.js";
import { isOpen, isRunning, lastActivityAt } from "../../domain/time.js";

/** How many switches the taskbar menu offers. Windows keeps a Jump List short. */
export const TASKBAR_SWITCHES = 4;
/** How many recent tasks the menu offers to start when nothing is going. */
export const TASKBAR_STARTS = 3;

/**
 * The tasks worked last, newest first, for "Start <task>" when nothing is
 * going: one entry per project and task, only where time can still go.
 */
export function recentStarts(state, limit = TASKBAR_STARTS) {
  const seen = new Set();
  const out = [];
  const sittings = liveSessions(state?.sessions ?? [])
    .map((s) => ({ s, at: lastActivityAt(s) }))
    .sort((a, b) => b.at - a.at);
  for (const { s } of sittings) {
    if (out.length >= limit) break;
    const key = `${s.projectId}:${s.taskId ?? ""}`;
    if (seen.has(key)) continue;
    seen.add(key);
    const project = (state.projects ?? []).find((p) => p.id === s.projectId);
    if (!project || !acceptsTime(project) || !takesTimeIn(project, s.taskId ?? null)) continue;
    out.push({
      projectId: project.id, taskId: s.taskId ?? null,
      label: s.taskId ? taskLabel(project, s.taskId) : project.name,
    });
  }
  return out;
}

/**
 * What the taskbar menu should offer for this running meter: the tasks it can
 * be switched to, the one just left first (switchTargets), and the meter to
 * stop. Nothing running gives the empty menu, which the desktop app takes as
 * "clear it". Only plain strings, since this crosses to another process.
 */
export function taskbarMenuFor(state, running, now) {
  const empty = { items: [], stop: null, pause: null, resume: null, resumeLabel: null, starts: [] };
  // Nothing open: start one of the tasks worked last.
  if (!running?.id) return { ...empty, starts: recentStarts(state) };
  const project = (state?.projects ?? []).find((p) => p.id === running.projectId) ?? null;
  // Paused: carry on with it, or stop it.
  if (!isRunning(running)) {
    const label = running.taskId ? taskLabel(project, running.taskId) : project?.name ?? null;
    return { ...empty, stop: running.id, resume: running.id, resumeLabel: label };
  }
  const items = switchTargets(state, project, running.taskId ?? null, now, TASKBAR_SWITCHES)
    .map((task) => ({ sessionId: running.id, taskId: task.id, label: taskLabel(project, task.id) }));
  return { ...empty, items, stop: running.id, pause: running.id };
}

/** A string that is the same whenever the menu is, so it is sent only on a change. */
export const taskbarMenuKey = (menu) =>
  JSON.stringify([menu.stop, menu.pause ?? null, menu.resume ?? null, menu.resumeLabel ?? null,
    menu.items.map((i) => [i.sessionId, i.taskId, i.label]),
    (menu.starts ?? []).map((i) => [i.projectId, i.taskId, i.label])]);

/**
 * Whether to act on a command from the taskbar menu. The menu is written when
 * the meter starts or changes, and clicked later, so the meter it names may be
 * gone, stopped or already switched by then; a command is carried out only
 * while it names the meter that is running now.
 */
export const commandFor = (command, running) => {
  if (!command) return null;
  // A start is for when nothing is open; the menu offers it only then.
  if (command.type === "start") {
    return running?.id || !command.projectId ? null
      : { type: "start", projectId: command.projectId, taskId: command.taskId ?? null };
  }
  if (!running?.id || command.sessionId !== running.id || !isOpen(running)) return null;
  if (command.type === "switch" && command.taskId && isRunning(running)) return { type: "switch", taskId: command.taskId };
  if (command.type === "stop") return { type: "stop" };
  if (command.type === "pause" && isRunning(running)) return { type: "pause" };
  if (command.type === "resume" && !isRunning(running)) return { type: "resume" };
  return null;
};

/**
 * The taskbar button's right-click menu in the desktop app, so the timer can be
 * run without opening the window: while it runs, "Switch to <task>" for the
 * tasks it can move to, "Pause the timer" and "Stop the timer"; while it is
 * paused, "Resume" and "Stop"; with nothing open, "Start <task>" for the tasks
 * worked last.
 *
 * `running` is the main open session, running or paused (or null when none
 * is). The menu is sent through `window.meterShell.setJumpList`
 * (desktop/preload.js) only when it changes, never on every tick of the
 * clock, and a click comes back through `meterShell.onCommand` as
 * `onSwitch(fromSessionId, taskId)`, `onStop`, `onPause` or `onResume(sessionId)`,
 * or `onStart(projectId, taskId)`.
 *
 * A browser has no `meterShell`, and a desktop app from before this feature has
 * one without these two functions: either way this does nothing. Like
 * useShellTheme, nothing the shell does is allowed to break the page.
 */
export function useTaskbarMenu({
  state, now, running, onSwitch, onStop, onPause, onResume, onStart, ready = true,
}) {
  const sent = useRef(null);
  // The latest of these, for a command that arrives long after the effect ran.
  const live = useRef({});
  live.current = { running, onSwitch, onStop, onPause, onResume, onStart };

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
          const { running: current, ...on } = live.current;
          const act = commandFor(command, current);
          if (!act) return;
          if (act.type === "switch") on.onSwitch?.(current.id, act.taskId);
          else if (act.type === "stop") on.onStop?.(current.id);
          else if (act.type === "pause") on.onPause?.(current.id);
          else if (act.type === "resume") on.onResume?.(current.id);
          else if (act.type === "start") on.onStart?.(act.projectId, act.taskId);
        } catch { /* a command that cannot be carried out is dropped */ }
      });
    } catch { /* no shell to listen to */ }
    return () => {
      try { off?.(); } catch { /* already gone */ }
    };
  }, [ready]);
}
