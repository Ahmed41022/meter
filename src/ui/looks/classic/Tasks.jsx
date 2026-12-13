import { useState } from "react";
import { NO_TASKS, openCard, taskHours, taskKey, taskWhen, useTaskBoard } from "../taskBoard.js";
import { CardMoves, MovesBar, PickBox, usePicks } from "../TaskMoves.jsx";

/**
 * Classic's Tasks tab, in the app's own parts: a switch for where the tasks
 * stand, and a list of them. A row opens its project; its box ticks it for the
 * bar, and its button makes its next move.
 */
export default function Tasks({ projects, state, paid, sessions, now, onOpen, onMove }) {
  const [pick, setPick] = useState("open");
  const { empty, columns, rows } = useTaskBoard({ projects, state, paid, sessions, now });
  const picks = usePicks(rows);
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
      {onMove && <MovesBar picks={picks} sessions={sessions} now={now} onMove={onMove} />}
      <div className="panel">
        {col.items.map((r) => (
          <div key={taskKey(r)} className="trow clickable tm-row" {...openCard(() => onOpen(r.project.id))}>
            <div className="tm-head">
              {onMove && <PickBox row={r} picks={picks} />}
              <div>
                <div className="trow-label">{r.task.label}</div>
                <div className="trow-sub">{r.project.name}{taskWhen(r) ? ` · ${taskWhen(r)}` : ""}</div>
              </div>
            </div>
            <span className="trow-time num">{taskHours(r)}</span>
            {onMove ? <CardMoves row={r} sessions={sessions} now={now} onMove={onMove} /> : <span />}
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
