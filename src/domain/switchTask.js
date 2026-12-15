import { acceptsTime } from "./projects.js";
import { allowsParallel } from "./concurrency.js";
import { kindOf, liveSessions, startSession, stopSession, assignTask, makeMain } from "./sessions.js";
import { elapsedMs, isOpen, isRunning, lastActivityAt } from "./time.js";
import { takesTimeIn } from "./taskState.js";
import { tasksFor } from "./tasks.js";

/**
 * Moving the meter from one task to another, for juggling several at once.
 *
 * A switch ends the sitting on the task you leave at the moment you switch and
 * starts a new one on the task you go to, at the same instant, so not a second
 * is lost or counted twice. Both kinds switch the same way: idle time stays
 * idle. The new sitting takes the project's rate as of now, like any start.
 *
 * Three exceptions:
 *
 *  - A sitting younger than a minute is re-filed instead of split. Switching
 *    straight after starting is choosing the task, not working on two, and it
 *    would otherwise leave a 40-second scrap behind on the wrong one.
 *  - In a project whose tasks run side by side, a task that already has a
 *    meter running is not given a second one: the switch ends the sitting you
 *    leave and brings that meter to the front.
 *  - A task that takes no more time (handed in, accepted, rejected) is never
 *    switched to, and a project that takes none is never switched in.
 *
 * `undoSwitch` takes the same facts the caller passed in and puts things back,
 * whichever of the three happened, as long as nothing has moved since.
 */

export const SWITCH_GRACE_MS = 60_000;

const sessionOf = (state, id) => liveSessions(state.sessions ?? []).find((s) => s.id === id) ?? null;
const projectOf = (state, session) => (state.projects ?? []).find((p) => p.id === session?.projectId) ?? null;

/** The running meter on this task in this project, other than `exceptId`. */
const runningOn = (state, projectId, taskId, exceptId) =>
  liveSessions(state.sessions ?? []).find((s) => s.id !== exceptId && s.projectId === projectId
    && (s.taskId ?? null) === (taskId ?? null) && isRunning(s)) ?? null;

/**
 * What a switch from this sitting to this task would do: "split" (end one,
 * start one), "refile" (the sitting is under a minute old), "join" (the task
 * already runs beside it), or null when there is nothing to do or it is not
 * allowed.
 */
export const switchKind = (state, fromId, taskId, now) => {
  const from = sessionOf(state, fromId);
  if (!from || !isOpen(from)) return null;
  const to = taskId ?? null;
  if ((from.taskId ?? null) === to) return null;
  const project = projectOf(state, from);
  if (!project || !acceptsTime(project) || !takesTimeIn(project, to)) return null;
  if (allowsParallel(project) && runningOn(state, project.id, to, from.id)) return "join";
  if (elapsedMs(from, now) < SWITCH_GRACE_MS && (from.segments ?? []).length <= 1) {
    return runningOn(state, project.id, to, from.id) ? null : "refile";
  }
  return "split";
};

/**
 * Switch the meter on `fromId` to `taskId`. `id` names the new sitting when one
 * is started; `device` is the one doing it, which then holds the meter.
 */
export const switchTask = (state, fromId, taskId, { now, id, device = null }) => {
  const how = switchKind(state, fromId, taskId, now);
  if (!how) return state;
  const from = sessionOf(state, fromId);
  const to = taskId ?? null;
  if (how === "refile") return assignTask(state, fromId, to);
  const project = projectOf(state, from);
  const stopped = stopSession(state, fromId, now);
  if (how === "join") {
    const other = runningOn(stopped, project.id, to, fromId);
    return makeMain(stopped, other.id, now);
  }
  // The work session goes on across the switch (workSession.js).
  const started = startSession(stopped, project, {
    now, id, kind: kindOf(from), taskId: to, device, workSession: from.workSession ?? from.id,
  });
  // startSession refuses quietly; then the sitting left must not stay stopped.
  return started === stopped ? state : started;
};

/**
 * Put a switch back. Pass what the switch was given: the sitting switched
 * from, the task it was on, the id the new sitting was given, and the moment.
 * Does nothing when the sittings have moved on since (stopped, switched again,
 * deleted), because then there is no longer one right answer.
 */
export const undoSwitch = (state, { fromId, prevTaskId = null, toId, at }, now, device = null) => {
  const from = sessionOf(state, fromId);
  if (!from) return state;
  if (isOpen(from)) {
    // A re-file: the sitting is still the one that was moved.
    if ((from.taskId ?? null) === (prevTaskId ?? null)) return state;
    if (runningOn(state, from.projectId, prevTaskId, from.id) && isRunning(from)) return state;
    return assignTask(state, fromId, prevTaskId);
  }
  if (from.closedAt !== at) return state;
  const to = toId ? sessionOf(state, toId) : null;
  if (to && (!isOpen(to) || to.createdAt !== at)) return state;
  const sessions = (state.sessions ?? []).map((s) => {
    if (s.id === fromId) {
      const segments = s.segments.map((g, i) =>
        (i === s.segments.length - 1 && g.endedAt === at ? { ...g, endedAt: null, lastTick: now } : g));
      return { ...s, segments, closedAt: null, ...(device ? { device } : {}) };
    }
    if (to && s.id === to.id) return { ...s, deletedAt: now };
    return s;
  });
  return { ...state, sessions };
};

/**
 * The tasks a running meter can be switched to, the one worked last first, so
 * the task just left is always the first. Tasks never worked follow, newest
 * first. Only tasks still taking time, and never the one the meter is on.
 */
export const switchTargets = (state, project, currentTaskId, now, limit = 4) => {
  if (!project) return [];
  const last = new Map();
  for (const s of liveSessions(state.sessions ?? [])) {
    if (s.projectId !== project.id || !s.taskId) continue;
    const at = isRunning(s) ? now : lastActivityAt(s);
    if (Number.isFinite(at) && at > (last.get(s.taskId) ?? -Infinity)) last.set(s.taskId, at);
  }
  const open = tasksFor(project)
    .map((task, i) => ({ task, i }))
    .filter(({ task }) => task.id !== (currentTaskId ?? null) && takesTimeIn(project, task.id));
  open.sort((a, b) => {
    const x = last.get(a.task.id);
    const y = last.get(b.task.id);
    if (x !== undefined || y !== undefined) return (y ?? -Infinity) - (x ?? -Infinity);
    return b.i - a.i;
  });
  return open.slice(0, limit).map(({ task }) => task);
};
