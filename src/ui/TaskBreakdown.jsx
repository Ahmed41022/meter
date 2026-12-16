import { hoursText } from "../domain/minimum.js";
import { formatMoney, formatShortDuration } from "../domain/money.js";
import { taskPay } from "../domain/earnings.js";
import { UNASSIGNED } from "../domain/tasks.js";
import { TASK } from "../domain/taskState.js";
import { useMoney } from "./useMoney.js";
import { STAGE, STAGE_WORD, isDone } from "../domain/taskStage.js";

/**
 * What one task is owed, in the words that matter once there are forty of them.
 *
 * "Not claimed" is the load-bearing one. On work paid per task the absence of
 * a line is not a zero — it is a task that is done and not yet credited, and
 * it looks exactly like a task worth nothing unless something says otherwise.
 * So it is said of a FINISHED task with no money at all: not of one still
 * open (nothing is owed for it yet), and not of one whose own hours are its
 * pay (an hourly project paying once accepted), which is credited already.
 *
 * A shared reward is named, never divided. Fifty tasks covered by one payment
 * are each paid for; none of them is worth a fiftieth of it.
 */
function PayLine({ pay, currency, finished, hourly }) {
  const fx = useMoney();
  if (!pay.claimed && !pay.cancelled) {
    return finished && !hourly ? <div className="trow-sub unclaimed">not claimed</div> : null;
  }
  const parts = [];
  if (pay.settled) parts.push(`${fx.fmt(pay.settled, currency)} paid`);
  if (pay.pending) parts.push(`${fx.fmt(pay.pending, currency)} pending`);
  if (pay.shared) parts.push(`in ${pay.shared} shared reward${pay.shared === 1 ? "" : "s"}`);
  if (pay.cancelled) parts.push(`${pay.cancelled} rejected`);
  return (
    <div className={"trow-sub" + (pay.pending && !pay.settled ? " owed" : " earned")}>
      {parts.join(" · ")}
    </div>
  );
}

/**
 * What a task's state is called on screen.
 *
 * "Rejected" rather than "cancelled": cancelled is how the money is stored,
 * because that is what happens to it, but what happened to the WORK is that
 * somebody turned it down, and the row is about the work.
 */
const STATE_WORD = {
  [TASK.SUBMITTED]: "submitted",
  [TASK.ACCEPTED]: "accepted",
  [TASK.CANCELLED]: "rejected",
};

/** Time and money per task. Idle sits on its own line, never added into the
 *  earned column. An off-clock project has no earned column at all — a row of
 *  zeroes would only invite the reader to treat them as a figure. */
export default function TaskBreakdown({
  rows, currency, active, onPick, onEdit, offClock, piece = false,
  earnings = null, selected = null, onToggleSelect, stageOf = null, paidOf = null,
}) {
  // On work paid per accepted item the hours earn nothing by the hour, so the
  // earned column is a row of zeroes sitting next to the money that was
  // actually paid — the one place a reader would take it for a figure. A row
  // that does hold hourly money, from before the project paid per task or from
  // a task with a rate of its own, still shows it.
  const fx = useMoney();
  const moneyOn = (r) => !offClock && (!piece || r.billedCents !== 0);
  // Whether a batch can be acted on is the caller's question, not this one's.
  // "No task" is never selectable: it is a bucket, not a thing anyone accepted.
  const picking = !!onToggleSelect && !!selected;
  return (
    <div className="panel">
      {rows.map((r) => (
        <div key={r.taskId ?? UNASSIGNED}
             className={"trow" + (r.taskId ? "" : " none")
               + (picking ? " pick" : "")
               + (onPick ? " clickable" : "")
               + (selected?.includes(r.taskId) ? " sel" : "")
               + ((active && active === (r.taskId ?? UNASSIGNED)) ? " on" : "")}
             onClick={() => onPick?.(r.taskId ?? UNASSIGNED)}>
          {picking && (r.taskId ? (
            <input type="checkbox" className="row-check" checked={selected.includes(r.taskId)}
                   aria-label={`Select ${r.label}`}
                   onClick={(e) => e.stopPropagation()}
                   onChange={() => onToggleSelect(r.taskId)} />
          ) : <span className="row-check" aria-hidden="true" />)}
          <div>
            <div className="trow-label">
              {r.label}
              {r.state && (stageOf ? (
                // Handed in reads as done (the accepted colour), in review as waiting.
                <span className={"tag state-" + (stageOf(r) === STAGE.HANDED ? TASK.ACCEPTED : r.state)}>
                  {STAGE_WORD[stageOf(r)]}
                </span>
              ) : (
                <span className={"tag state-" + r.state}>{STATE_WORD[r.state]}</span>
              ))}
              {r.unpaid && !offClock && <span className="tag state-unpaid">unpaid</span>}
              {!r.unpaid && paidOf?.(r) && <span className="tag state-paid">paid</span>}
              {/* The date that goes with the tag beside it: when the answer
                  came back, or when the work went in while there is no answer
                  yet. Printing the handed-in date next to "accepted" read as
                  the day it was accepted, which is the one date it was not. */}
              {(r.answeredAt ?? r.submittedAt) && (
                <span className="trow-when">
                  {new Date(r.answeredAt ?? r.submittedAt).toLocaleDateString(undefined,
                    { weekday: "short", day: "numeric", month: "short" })}
                </span>
              )}
            </div>
            <div className="trow-sub">
              {r.sessions === 0 ? "no time yet" : offClock
                ? `${r.sessions} entr${r.sessions === 1 ? "y" : "ies"}`
                : `${r.sessions} session${r.sessions === 1 ? "" : "s"}`}
              {!offClock && !r.unpaid && r.rate != null
              && ` · priced at ${formatMoney(Math.round(r.rate * 100), currency)}/hr`}
              {onEdit && r.taskId && (
                <>
                  {" · "}
                  <button className="linkish" onClick={(e) => { e.stopPropagation(); onEdit(r.taskId); }}>
                    edit
                  </button>
                </>
              )}
            </div>
            {r.note && <div className="trow-note">{r.note}</div>}
            {/* What it still has to come to, or that it has. */}
            {r.minMs > 0 && (
              <div className="trow-sub">
                {r.billedMs < r.minMs
                  ? `${formatShortDuration(r.minMs - r.billedMs)} to go of ${hoursText(r.minMs)}h minimum`
                  : `${hoursText(r.minMs)}h minimum met`}
              </div>
            )}
            {/* Why the figure on the right is less than the hours at the
                rate: some of them were over the task's time limit. */}
            {!offClock && r.overMs > 0 && (
              <div className="trow-sub over">
                {formatShortDuration(r.billedMs - r.overMs)} in full
                {" + "}{formatShortDuration(r.overMs)} over the limit at {Math.round(r.overFactor * 100)}%
              </div>
            )}
            {earnings && r.taskId && !r.unpaid && (
              <PayLine pay={taskPay(earnings, r.taskId)} currency={currency} hourly={r.billedCents > 0}
                       finished={stageOf ? isDone(stageOf(r)) : Boolean(r.state && r.state !== TASK.CANCELLED)} />
            )}
            {r.idleMs > 0 && (
              <div className="trow-sub idle">
                {formatShortDuration(r.idleMs)} idle
                {!offClock && !r.unpaid && ` · ${fx.fmt(r.idleCents, currency)} unearned`}
              </div>
            )}
          </div>
          <span className="trow-time">
            {r.billedMs > 0 ? formatShortDuration(r.billedMs) : "—"}
          </span>
          {moneyOn(r) && <span className="trow-amt" title={fx.note(r.billedCents, currency) || undefined}>
            {fx.fmt(r.billedCents, currency)}
          </span>}
        </div>
      ))}
    </div>
  );
}
