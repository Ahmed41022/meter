import { useState } from "react";
import { NO_TASKS, taskHours, taskKey, taskWhen, useTaskBoard } from "../taskBoard.js";

/**
 * Pocket's Tasks tab: a row of pills to pick where the tasks stand, each with
 * its count, and the tasks as tiles. A tile opens its project.
 */
export default function Tasks({ projects, state, paid, sessions, now, onOpen }) {
  const [pick, setPick] = useState("open");
  const { empty, columns } = useTaskBoard({ projects, state, paid, sessions, now });
  if (empty) return <div className="panel empty">{NO_TASKS}</div>;
  const col = columns.find((c) => c.key === pick);

  return (
    <>
      <div className="pk-taskpick" role="tablist" aria-label="Where they stand">
        {columns.map((c) => (
          <button key={c.key} role="tab" aria-selected={pick === c.key}
                  className={"pk-pill t-" + c.tone + (pick === c.key ? " on" : "")} onClick={() => setPick(c.key)}>
            {c.title}<b className="num">{c.list.length}</b>
          </button>
        ))}
      </div>
      {col.list.length === 0 ? (
        <div className="panel empty">Nothing {col.key === "open" ? "open" : col.title.toLowerCase()} just now.</div>
      ) : (
        <div className="pk-tasklist">
          {col.items.map((r) => (
            <button key={taskKey(r)} className={"pk-task t-" + col.tone + (r.running ? " run" : "")}
                    onClick={() => onOpen(r.project.id)}>
              <span className="pk-task-name">{r.task.label}</span>
              <span className="pk-task-proj">{r.project.name}</span>
              <span className="pk-task-foot">
                <b className="num">{taskHours(r)}</b>
                {taskWhen(r) && <span className="pk-task-when">{taskWhen(r)}</span>}
              </span>
            </button>
          ))}
        </div>
      )}
      {col.hidden > 0 && (
        <div className="controls"><button className="btn ghost" onClick={col.showAll}>Show {col.hidden} more</button></div>
      )}
    </>
  );
}
