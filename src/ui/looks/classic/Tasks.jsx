import { useState } from "react";
import { NO_TASKS, taskHours, taskKey, taskWhen, useTaskBoard } from "../taskBoard.js";

/**
 * Classic's Tasks tab, in the app's own parts: a switch for where the tasks
 * stand, and a list of them. A row opens its project.
 */
export default function Tasks({ projects, state, paid, sessions, now, onOpen }) {
  const [pick, setPick] = useState("open");
  const { empty, columns } = useTaskBoard({ projects, state, paid, sessions, now });
  if (empty) return <div className="sec"><div className="panel empty">{NO_TASKS}</div></div>;
  const col = columns.find((c) => c.key === pick);

  return (
    <div className="sec">
      <div className="segmented classic-taskpick" role="tablist" aria-label="Where they stand">
        {columns.map((c) => (
          <button key={c.key} role="tab" aria-selected={pick === c.key}
                  className={"seg" + (pick === c.key ? " on" : "")} onClick={() => setPick(c.key)}>
            {c.title} <span className="num">{c.list.length}</span>
          </button>
        ))}
      </div>
      <div className="panel">
        {col.items.map((r) => (
          <div key={taskKey(r)} className="trow clickable" onClick={() => onOpen(r.project.id)}>
            <div>
              <div className="trow-label">{r.task.label}</div>
              <div className="trow-sub">{r.project.name}{taskWhen(r) ? ` · ${taskWhen(r)}` : ""}</div>
            </div>
            <span className="trow-time num">{taskHours(r)}</span>
            <span />
          </div>
        ))}
        {!col.list.length && <div className="empty">Nothing here.</div>}
      </div>
      {col.hidden > 0 && (
        <div className="controls"><button className="btn ghost" onClick={col.showAll}>Show {col.hidden} more</button></div>
      )}
    </div>
  );
}
