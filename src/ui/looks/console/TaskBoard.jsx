import { useState } from "react";
import { NO_TASKS, taskHours, taskKey, taskWhen, useTaskBoard } from "../taskBoard.js";

const DOT = { open: "lime", review: "amber", accepted: "cyan", rejected: "rose" };

/**
 * Console's Tasks tab: every work project's tasks as a board, a column for
 * each state. On a phone, one column at a time. Read-only: a card opens its
 * project, where the task is started, handed in or answered.
 */
export default function TaskBoard({ projects, state, paid, sessions, now, onOpen }) {
  const [phoneCol, setPhoneCol] = useState("open");
  const { empty, columns } = useTaskBoard({ projects, state, paid, sessions, now });
  if (empty) return <div className="panel empty">{NO_TASKS}</div>;

  return (
    <>
      <div className="cs-colpick" role="tablist" aria-label="Column">
        {columns.map((c) => (
          <button key={c.key} role="tab" aria-selected={phoneCol === c.key}
                  className={"cs-colbtn" + (phoneCol === c.key ? " on" : "")} onClick={() => setPhoneCol(c.key)}>
            {c.title} <span className="num">{c.list.length}</span>
          </button>
        ))}
      </div>
      <div className="cs-board">
        {columns.map((c) => (
          <section key={c.key} className={"cs-col" + (phoneCol === c.key ? " on" : "")} aria-label={c.title}>
            <header className="cs-colhead">
              <i className={"cs-dot " + DOT[c.tone]} aria-hidden="true" />
              {c.title}
              <span className="cs-count num">{c.list.length}</span>
            </header>
            <div className="cs-cards">
              {c.items.map((r) => (
                <button key={taskKey(r)} className={"cs-task" + (r.running ? " run" : "")}
                        onClick={() => onOpen(r.project.id)}>
                  <span className="cs-task-top">
                    <span className="cs-task-id">{r.task.label}</span>
                    <span className="cs-task-h num">{taskHours(r)}</span>
                  </span>
                  <span className="cs-task-sub">
                    {r.project.name}{taskWhen(r) ? ` · ${taskWhen(r)}` : ""}
                  </span>
                </button>
              ))}
              {c.hidden > 0 && <button className="cs-more" onClick={c.showAll}>Show {c.hidden} more</button>}
              {!c.list.length && <span className="cs-ghost">Nothing here</span>}
            </div>
          </section>
        ))}
      </div>
    </>
  );
}
