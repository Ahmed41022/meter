import { NO_TASKS, taskHours, taskKey, taskWhen, useTaskBoard } from "../taskBoard.js";

/**
 * Almanac's Tasks tab: four ruled columns, as a paper sets its listings: what
 * is open, in review, done and rejected, each task with its hours along a
 * dotted leader. On a phone the columns run one under another.
 */
export default function Tasks({ projects, state, paid, sessions, now, onOpen }) {
  const { empty, columns } = useTaskBoard({ projects, state, paid, sessions, now, show: 8 });
  if (empty) return <p className="al-dek">{NO_TASKS}</p>;

  return (
    <div className="al-taskcols">
      {columns.map((c) => (
        <section key={c.key} className={"al-tcol t-" + c.tone} aria-label={c.title}>
          <h2 className="al-tcol-h">{c.title}<span className="num">{c.list.length}</span></h2>
          {c.items.map((r) => (
            <button key={taskKey(r)} className={"al-task" + (r.running ? " run" : "")} onClick={() => onOpen(r.project.id)}>
              <span className="al-task-line">
                <span className="al-task-name">{r.task.label}</span>
                <span className="al-task-h num">{taskHours(r)}</span>
              </span>
              <span className="al-task-by">{r.project.name}{taskWhen(r) ? ` · ${taskWhen(r)}` : ""}</span>
            </button>
          ))}
          {!c.list.length && <p className="al-task-none">None.</p>}
          {c.hidden > 0 && <button className="al-link" onClick={c.showAll}>{c.hidden} more →</button>}
        </section>
      ))}
    </div>
  );
}
