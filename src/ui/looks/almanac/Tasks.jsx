import { NO_TASKS, openCard, taskHours, taskKey, taskWhen, useTaskBoard } from "../taskBoard.js";
import { CardMoves, MovesBar, PickBox, usePicks } from "../TaskMoves.jsx";

/**
 * Almanac's Tasks tab: four ruled columns, as a paper sets its listings: what
 * is open, in review, done and rejected, each task with its hours along a
 * dotted leader. On a phone the columns run one under another. A task opens
 * its project; its box ticks it for the bar, and its link makes its next move.
 */
export default function Tasks({ projects, state, paid, sessions, now, onOpen, onMove }) {
  const { empty, columns, rows } = useTaskBoard({ projects, state, paid, sessions, now, show: 8 });
  const picks = usePicks(rows);
  if (empty) return <p className="al-dek">{NO_TASKS}</p>;

  return (
    <>
    {onMove && <MovesBar picks={picks} sessions={sessions} now={now} onMove={onMove} />}
    <div className="al-taskcols">
      {columns.map((c) => (
        <section key={c.key} className={"al-tcol t-" + c.tone} aria-label={c.title}>
          <h2 className="al-tcol-h">{c.title}<span className="num">{c.list.length}</span></h2>
          {c.items.map((r) => (
            <div key={taskKey(r)} className={"al-task" + (r.running ? " run" : "")} {...openCard(() => onOpen(r.project.id))}>
              <span className="al-task-line">
                {onMove && <PickBox row={r} picks={picks} />}
                <span className="al-task-name">{r.task.label}</span>
                <span className="al-task-h num">{taskHours(r)}</span>
              </span>
              <span className="al-task-by">{r.project.name}{taskWhen(r) ? ` · ${taskWhen(r)}` : ""}</span>
              {onMove && <CardMoves row={r} sessions={sessions} now={now} onMove={onMove} />}
            </div>
          ))}
          {!c.list.length && <p className="al-task-none">None.</p>}
          {c.hidden > 0 && <button className="al-link" onClick={c.showAll}>{c.hidden} more →</button>}
        </section>
      ))}
    </div>
    </>
  );
}
