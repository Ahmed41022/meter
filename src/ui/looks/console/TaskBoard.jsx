import { useState } from "react";
import { elapsedMs, isRunning } from "../../../domain/time.js";
import { formatShortDuration } from "../../../domain/money.js";
import { liveSessions } from "../../../domain/sessions.js";
import { isOffClock } from "../../../domain/projects.js";
import { TASK, taskState } from "../../../domain/taskState.js";

const COLUMNS = [
  { key: "open", title: "Open", tone: "lime", of: (t) => taskState(t) === null },
  { key: "review", title: "In review", tone: "amber", of: (t) => taskState(t) === TASK.SUBMITTED },
  { key: "accepted", title: "Accepted", tone: "cyan", of: (t) => taskState(t) === TASK.ACCEPTED },
  { key: "rejected", title: "Rejected", tone: "rose", of: (t) => taskState(t) === TASK.CANCELLED },
];
/** A finished column can hold years of tasks; the newest are what a board is for. */
const SHOW = 12;

const dayShort = (t) => new Date(t).toLocaleDateString(undefined, { day: "numeric", month: "short" });

/**
 * Console's Tasks tab: every work project's tasks as a board, by where each
 * one is in its life. Read-only: a card opens its project, where the task is
 * started, handed in or answered exactly as in every other style.
 */
export default function TaskBoard({ projects, sessions, now, onOpen }) {
  const [phoneCol, setPhoneCol] = useState("open");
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

  if (!rows.length) {
    return (
      <div className="panel empty">
        No tasks yet. Tasks are added on a project, when you start the meter on one.
      </div>
    );
  }

  return (
    <>
      <div className="cs-colpick" role="tablist" aria-label="Column">
        {COLUMNS.map((c) => (
          <button key={c.key} role="tab" aria-selected={phoneCol === c.key}
                  className={"cs-colbtn" + (phoneCol === c.key ? " on" : "")} onClick={() => setPhoneCol(c.key)}>
            {c.title}
          </button>
        ))}
      </div>
      <div className="cs-board">
        {COLUMNS.map((c) => {
          const list = rows.filter((r) => c.of(r.task))
            .sort((a, b) => Number(b.running) - Number(a.running) || b.at - a.at);
          return (
            <section key={c.key} className={"cs-col" + (phoneCol === c.key ? " on" : "")} aria-label={c.title}>
              <header className="cs-colhead">
                <i className={"cs-dot " + c.tone} aria-hidden="true" />
                {c.title}
                <span className="cs-count num">{list.length}</span>
              </header>
              <div className="cs-cards">
                {list.slice(0, SHOW).map((r) => (
                  <button key={`${r.project.id}:${r.task.id}`} className={"cs-task" + (r.running ? " run" : "")}
                          onClick={() => onOpen(r.project.id)}>
                    <span className="cs-task-top">
                      <span className="cs-task-id">{r.task.label}</span>
                      <span className="cs-task-h num">{r.ms ? formatShortDuration(r.ms) : "—"}</span>
                    </span>
                    <span className="cs-task-sub">
                      {r.project.name}
                      {r.running ? " · running" : r.task.stateAt ? ` · ${dayShort(r.task.stateAt)}` : ""}
                    </span>
                  </button>
                ))}
                {list.length > SHOW && <span className="cs-more">and {list.length - SHOW} more</span>}
                {!list.length && <span className="cs-ghost">Nothing here</span>}
              </div>
            </section>
          );
        })}
      </div>
    </>
  );
}
