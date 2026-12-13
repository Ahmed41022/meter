import { useState } from "react";
import { elapsedMs, isRunning } from "../../domain/time.js";
import { formatShortDuration } from "../../domain/money.js";
import { liveSessions } from "../../domain/sessions.js";
import { isOffClock } from "../../domain/projects.js";
import { liveEarnings } from "../../domain/earnings.js";
import { isUnpaidTask } from "../../domain/taskState.js";
import { STAGE, isDone, taskKeyOf, taskStage } from "../../domain/taskStage.js";

/**
 * The Tasks tab's data, the same in every style: each work project's tasks,
 * sorted into where each one is in its life. Each style draws it its own way
 * (looks/<style>/Tasks.jsx or Console's TaskBoard.jsx). Read-only: a task
 * opens its project, where it is started, handed in or answered.
 */
export const TASK_COLUMNS = [
  { key: "open", title: "Open", tone: "open", of: (r) => r.stage === STAGE.OPEN },
  // Only what still waits on somebody's decision (domain/taskStage.js).
  { key: "review", title: "In review", tone: "review", of: (r) => r.stage === STAGE.REVIEW },
  // Accepted, and handed in where the project pays for it as it goes in.
  { key: "done", title: "Done", tone: "accepted", of: (r) => isDone(r.stage) },
  { key: "rejected", title: "Rejected", tone: "rejected", of: (r) => r.stage === STAGE.REJECTED },
];

export const NO_TASKS = "No tasks yet. Tasks are added on a project, when you start the meter on one.";

const dayShort = (t) => new Date(t).toLocaleDateString(undefined, { day: "numeric", month: "short" });

/** "running", or the day it last changed state; on a finished task, how it
 *  finished ("Handed in 4 Dec", "Accepted 6 Dec") and "paid" once it was.
 *  Unpaid work says so instead, wherever it stands. */
export const taskWhen = (r) => {
  if (r.running) return isUnpaidTask(r.task) ? "running · unpaid" : "running";
  const day = r.task.stateAt ? dayShort(r.task.stateAt) : "";
  const unpaid = isUnpaidTask(r.task) ? "unpaid" : null;
  if (!isDone(r.stage)) return [day, unpaid].filter(Boolean).join(" · ");
  const how = r.stage === STAGE.HANDED ? "Handed in" : "Accepted";
  return [day ? `${how} ${day}` : how, unpaid ?? (r.paid ? "paid" : null)].filter(Boolean).join(" · ");
};
export const taskHours = (r) => (r.ms ? formatShortDuration(r.ms) : "—");
export const taskKey = (r) => `${r.project.id}:${r.task.id}`;

/**
 * What makes a card open its project. A card holds buttons of its own (its
 * moves) and a tick box, so it cannot be a button itself; it acts as one, by
 * click and by Enter or Space while it has the focus.
 */
export const openCard = (open) => ({
  role: "button", tabIndex: 0, onClick: open,
  onKeyDown: (e) => {
    if (e.target !== e.currentTarget || (e.key !== "Enter" && e.key !== " ")) return;
    e.preventDefault();
    open();
  },
});

/**
 * A finished column can hold years of tasks, so each shows its newest `show`
 * until asked for the rest. Running tasks come first, then the newest.
 */
export function useTaskBoard({ projects, sessions, now, state = null, paid = null, show = 12 }) {
  const [all, setAll] = useState({});
  const live = liveSessions(sessions);
  const earnings = state ? liveEarnings(state) : [];
  const rows = projects.filter((p) => !isOffClock(p)).flatMap((p) => (p.tasks ?? []).map((t) => {
    const mine = live.filter((s) => s.projectId === p.id && s.taskId === t.id);
    return {
      task: t, project: p,
      stage: taskStage(p, t, earnings),
      paid: Boolean(paid?.has(taskKeyOf(p.id, t.id))),
      ms: mine.reduce((sum, s) => sum + elapsedMs(s, now), 0),
      running: mine.some(isRunning),
      at: t.stateAt ?? t.createdAt ?? 0,
    };
  }));
  const columns = TASK_COLUMNS.map((c) => {
    const list = rows.filter((r) => c.of(r))
      .sort((a, b) => Number(b.running) - Number(a.running) || b.at - a.at);
    const whole = !!all[c.key];
    return {
      ...c, list,
      items: whole ? list : list.slice(0, show),
      hidden: whole ? 0 : Math.max(0, list.length - show),
      showAll: () => setAll((a) => ({ ...a, [c.key]: true })),
    };
  });
  return { empty: rows.length === 0, columns, rows };
}
