import { useState } from "react";
import { STAGE } from "../../domain/taskStage.js";
import { lastSittingOn } from "../app/boardActions.js";
import { fromInput, toInput } from "../TaskSettle.jsx";

/**
 * Moving tasks along from the Tasks tab, the same in every style: a box to
 * tick on each card, the card's next move as a button, and a bar for all the
 * ticked ones at once. Every move that records a time asks for it first, the
 * box showing the default the project page uses (handing in: when the task's
 * last sitting ended; an answer: now). Reopening records none, and is undone
 * from its toast.
 */
export const MOVE = { SUBMIT: "submit", ACCEPT: "accept", REJECT: "reject", REOPEN: "reopen" };
const WORD = { submit: "Hand in", accept: "Accept", reject: "Reject", reopen: "Reopen" };

/** The moves a card offers, by where its task stands. */
export const cardMoves = (stage) => (stage === STAGE.OPEN ? [MOVE.SUBMIT]
  : stage === STAGE.REVIEW ? [MOVE.ACCEPT, MOVE.REJECT]
    : [MOVE.REOPEN]);

/** Whether `move` applies to a task at `stage`. Anything handed in can be
 *  answered, or answered again, and reopened; only an open task handed in. */
const fits = (move, stage) => (move === MOVE.SUBMIT ? stage === STAGE.OPEN : stage !== STAGE.OPEN);

const pickOf = (r) => ({ projectId: r.project.id, taskId: r.task.id });
const keyOf = (r) => `${r.project.id}:${r.task.id}`;

/** The default time a move records for these rows, as of `now`. */
const defaultAt = (move, rows, sessions, now) => {
  if (move !== MOVE.SUBMIT) return now;
  const last = rows.reduce((at, r) => Math.max(at, lastSittingOn(sessions, r.project.id, r.task.id, now) ?? 0), 0);
  return last || now;
};

/** Which cards are ticked. Keys of tasks no longer listed drop out. */
export function usePicks(rows) {
  const [keys, setKeys] = useState([]);
  const picked = rows.filter((r) => keys.includes(keyOf(r)));
  return {
    picked,
    has: (r) => keys.includes(keyOf(r)),
    toggle: (r) => setKeys((k) => (k.includes(keyOf(r)) ? k.filter((x) => x !== keyOf(r)) : [...k, keyOf(r)])),
    clear: () => setKeys([]),
  };
}

/** A card's tick box. Clicks stop here, so ticking does not open the project. */
export function PickBox({ row, picks }) {
  return (
    <input type="checkbox" className="tm-check" checked={picks.has(row)}
           aria-label={`Select ${row.task.label}`}
           onClick={(e) => e.stopPropagation()} onChange={() => picks.toggle(row)} />
  );
}

/** The time box: what will be recorded, editable. Emptying it goes back to the default. */
function When({ value, onChange }) {
  return (
    <label className="tm-when selbar-when">
      <span className="eyebrow">On</span>
      <input className="inp" type="datetime-local" value={value} aria-label="When this happened"
             onChange={(e) => onChange(e.target.value || null)} />
    </label>
  );
}

/** A card's next move, asking the time before it is made. */
export function CardMoves({ row, sessions, now, onMove }) {
  const [asking, setAsking] = useState(null);
  const [typed, setTyped] = useState(null);
  const stop = (e) => e.stopPropagation();
  const cancel = () => { setAsking(null); setTyped(null); };
  if (asking) {
    const at = typed === null ? null : fromInput(typed, null);
    return (
      <div className="tm-moves tm-asking" onClick={stop} role="group" aria-label={`${WORD[asking]} ${row.task.label}`}>
        <When value={typed ?? toInput(defaultAt(asking, [row], sessions, now))} onChange={setTyped} />
        <button className="btn primary tm-btn" onClick={() => { onMove([pickOf(row)], asking, at); cancel(); }}>
          {WORD[asking]}
        </button>
        <button className="btn ghost tm-btn" onClick={cancel}>Cancel</button>
      </div>
    );
  }
  return (
    <div className="tm-moves" onClick={stop}>
      {cardMoves(row.stage).map((m) => (
        <button key={m} className="btn ghost tm-btn"
                onClick={() => (m === MOVE.REOPEN ? onMove([pickOf(row)], m, null) : setAsking(m))}>
          {WORD[m]}
        </button>
      ))}
    </div>
  );
}

/** The bar over the ticked cards: every move that fits some of them, with the time. */
export function MovesBar({ picks, sessions, now, onMove }) {
  const [typed, setTyped] = useState(null);
  const rows = picks.picked;
  if (rows.length === 0) return null;
  const at = typed === null ? null : fromInput(typed, null);
  const of = (m) => rows.filter((r) => fits(m, r.stage));
  const open = of(MOVE.SUBMIT);
  const shown = typed ?? toInput(defaultAt(open.length ? MOVE.SUBMIT : MOVE.ACCEPT, open, sessions, now));
  const go = (m) => { onMove(of(m).map(pickOf), m, at); picks.clear(); setTyped(null); };
  return (
    <div className="tm-bar" role="group" aria-label="Selected tasks">
      <div className="selbar">
        <span className="selbar-count">{rows.length} selected</span>
        {[MOVE.SUBMIT, MOVE.ACCEPT, MOVE.REJECT, MOVE.REOPEN].map((m) => of(m).length > 0 && (
          <button key={m} className={"btn " + (m === MOVE.SUBMIT || m === MOVE.ACCEPT ? "primary" : "ghost")}
                  onClick={() => go(m)}>
            {WORD[m]} {of(m).length}
          </button>
        ))}
        {(open.length > 0 || of(MOVE.ACCEPT).length > 0) && <When value={shown} onChange={setTyped} />}
        <button className="btn ghost" onClick={() => { picks.clear(); setTyped(null); }}>Clear</button>
      </div>
      <p className="hint tm-hint">
        {at !== null
          ? "Every button records the time in the box."
          : `${open.length ? "Hand in records when each task's last sitting ended; " : ""}`
            + "Accept and Reject record the minute you press them. Type a time and every button records that."}
      </p>
    </div>
  );
}
