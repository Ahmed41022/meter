import { liveSessions } from "../../domain/sessions.js";
import { isOffClock, liveProjects } from "../../domain/projects.js";
import { addTask, taskLabel } from "../../domain/tasks.js";
import { switchKind, switchTask, undoSwitch } from "../../domain/switchTask.js";
import { wordsFor } from "../words.js";
import { closedTaskNote } from "../TaskPrompt.jsx";
import { payFields, resolveTaskPick, uid } from "./shared.js";

/** How long the "Switched to … Undo" notice stays up. */
export const SWITCH_TOAST_MS = 10_000;

/**
 * Moving a running meter to another task, from anywhere: the project page, the
 * Now card, the bar, the keyboard and (later) the taskbar menu.
 *
 * `switchMeter(fromSessionId, target)` is the one entry. `target` is a task id
 * (null for no task) or a task prompt's answer (`{ taskId }`, or `{ label, … }`
 * to make a new task on the way). It reads the ledger as it is now, so it is
 * safe to call from an event handler that closed over an older render.
 * Returns true when something changed.
 */
export function switchActions({ commit, flash, stateRef, device, showMeter }) {
  const switchMeter = (fromId, target) => {
    const before = stateRef.current;
    const from = liveSessions(before.sessions ?? []).find((s) => s.id === fromId);
    const project = from && liveProjects(before.projects).find((p) => p.id === from.projectId);
    if (!project) return false;
    const pick = target !== null && typeof target === "object" ? target : { taskId: target ?? null };
    const chosen = resolveTaskPick(project, pick, (st, id, label, pay, note, minMs) =>
      addTask(st, project.id, { id, label, note, minMs, ...payFields(project, pay) }, Date.now()));
    const now = Date.now();
    const id = uid();
    const kind = switchKind(chosen.prepare(before), fromId, chosen.id, now);
    if (!kind) {
      const closed = closedTaskNote(project, chosen.id);
      flash(closed ?? (chosen.id === (from.taskId ?? null)
        ? `The meter is already on that ${wordsFor(isOffClock(project)).task}.` : "That meter can't be switched there."));
      return false;
    }
    const facts = { fromId, prevTaskId: from.taskId ?? null, toId: id, at: now };
    commit((s) => switchTask(chosen.prepare(s), fromId, chosen.id, { now, id, device }));
    // A split starts a new sitting, so the project page follows it.
    if (kind === "split") showMeter(id);
    const w = wordsFor(isOffClock(project));
    // Read again: a task made on the way is only in the ledger now.
    const fresh = liveProjects(stateRef.current.projects).find((p) => p.id === project.id) ?? project;
    const label = chosen.id ? taskLabel(fresh, chosen.id) : w.noTask;
    flash(kind === "refile" ? `Moved this sitting to ${label}` : `Switched to ${label}`, "Undo",
      () => commit((s) => undoSwitch(s, facts, Date.now(), device)), SWITCH_TOAST_MS);
    return true;
  };
  return { switchMeter };
}
