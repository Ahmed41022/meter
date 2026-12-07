import { useState } from "react";
import { elapsedMs, isRunning } from "../../domain/time.js";
import { formatShortDuration } from "../../domain/money.js";
import { liveSessions } from "../../domain/sessions.js";
import { isOffClock } from "../../domain/projects.js";
import { TASK, taskState } from "../../domain/taskState.js";

/**
 * The Tasks tab's data, the same in every style: each work project's tasks,
 * sorted into where each one is in its life. Each style draws it its own way
 * (looks/<style>/Tasks.jsx or Console's TaskBoard.jsx). Read-only: a task
 * opens its project, where it is started, handed in or answered.
 */
export const TASK_COLUMNS = [
  { key: "open", title: "Open", tone: "open", of: (t) => taskState(t) === null },
  { key: "review", title: "In review", tone: "review", of: (t) => taskState(t) === TASK.SUBMITTED },
  { key: "accepted", title: "Accepted", tone: "accepted", of: (t) => taskState(t) === TASK.ACCEPTED },
  { key: "rejected", title: "Rejected", tone: "rejected", of: (t) => taskState(t) === TASK.CANCELLED },
];

export const NO_TASKS = "No tasks yet. Tasks are added on a project, when you start the meter on one.";

const dayShort = (t) => new Date(t).toLocaleDateString(undefined, { day: "numeric", month: "short" });

/** "running", or the day it last changed state, or nothing. */
export const taskWhen = (r) => (r.running ? "running" : r.task.stateAt ? dayShort(r.task.stateAt) : "");
export const taskHours = (r) => (r.ms ? formatShortDuration(r.ms) : "—");
export const taskKey = (r) => `${r.project.id}:${r.task.id}`;

/**
 * A finished column can hold years of tasks, so each shows its newest `show`
 * until asked for the rest. Running tasks come first, then the newest.
 */
export function useTaskBoard({ projects, sessions, now, show = 12 }) {
  const [all, setAll] = useState({});
  const live = liveSessions(sessions);
  const rows = projects.filter((p) => !isOffClock(p)).flatMap((p) => (p.tasks ?? []).map((t) => {
    const mine = live.filter((s) => s.projectId === p.id && s.taskId === t.id);
    return {
      task: t, project: p,
      ms: mine.reduce((sum, s) => sum + elapsedMs(s, now), 0),
      running: mine.some(isRunning),
      at: t.stateAt ?? t.createdAt ?? 0,
    };
  }));
  const columns = TASK_COLUMNS.map((c) => {
    const list = rows.filter((r) => c.of(r.task))
      .sort((a, b) => Number(b.running) - Number(a.running) || b.at - a.at);
    const whole = !!all[c.key];
    return {
      ...c, list,
      items: whole ? list : list.slice(0, show),
      hidden: whole ? 0 : Math.max(0, list.length - show),
      showAll: () => setAll((a) => ({ ...a, [c.key]: true })),
    };
  });
  return { empty: rows.length === 0, columns };
}
