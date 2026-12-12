import { wordsFor } from "./words.js";
import { useState } from "react";
import { hoursText, readHours } from "../domain/minimum.js";
import { formatMoney } from "../domain/money.js";
import { RATE_PROBLEM, taskPriceProblem, taskRateInput, taskRateProblem } from "../domain/tasks.js";
import { TASK, isUnpaidTask, taskState } from "../domain/taskState.js";

/** What the second date is called, which is what actually happened to the
 *  work. "Cancelled" is how the money is stored; the task was rejected. */
const ANSWER_WORD = {
  [TASK.ACCEPTED]: "Accepted",
  [TASK.CANCELLED]: "Rejected",
};

/** What a rate box that cannot be saved says, given what was typed in it
 *  without any percent sign. */
const RATE_WORDS = {
  [RATE_PROBLEM.UNREADABLE]: (typed) =>
    `“${typed}” isn't a rate. Type an amount such as 12.5, or a share of the base such as 30%.`,
  [RATE_PROBLEM.NEGATIVE]: () => "A rate can't be below zero. Type 0 if this task pays nothing.",
  [RATE_PROBLEM.AMBIGUOUS]: (typed) =>
    `“${typed}” could be ${typed.replace(",", "")} or ${typed.replace(",", ".")}. Type it without `
    + "the comma, or with a point before the decimals.",
};

/** The same for a price box, which takes an amount and never a share. */
const PRICE_WORDS = {
  ...RATE_WORDS,
  [RATE_PROBLEM.UNREADABLE]: (typed) => `“${typed}” isn't a price. Type an amount such as 12.5.`,
  [RATE_PROBLEM.NEGATIVE]: () => "A price can't be below zero. Type 0 if an accepted item pays nothing here.",
};

/** What a pay box that cannot be saved says. `price` for what an accepted
 *  item pays, otherwise a rate, which may also be a share of the base, so its
 *  percent sign is left off what is quoted back. Shared with the box that
 *  prices a task as it is made, so both say it alike. */
export const payProblemWords = (problem, typed, price = false) => {
  const text = String(typed ?? "").trim();
  return price ? PRICE_WORDS[problem](text) : RATE_WORDS[problem](text.replace(/%$/, "").trim());
};

const pad = (n) => String(n).padStart(2, "0");
/** datetime-local speaks local wall clock both ways; epoch integers stay the
 *  storage format either side of this boundary. To the minute, because a pay
 *  period shuts at an hour and a day cannot say which side of it a time fell. */
const toInput = (t) => {
  const d = new Date(t);
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
};
const fromInput = (value) => {
  const t = new Date(value).getTime();
  return Number.isFinite(t) ? t : null;
};

/**
 * Rename, reprice or remove one task. The rate field is deliberately optional:
 * empty means "value each session at the rate it recorded", which is the
 * default and the honest one until you know what you're actually being paid.
 */
export default function TaskEditor({
  task, currency, projectRate, projectPrice = null, sessionCount, byAnswer = true,
  nameTakenBy = () => null, onSave, onDelete, onCancel, words = wordsFor(false),
  projectLimit = null, minimum = null,
}) {
  const [label, setLabel] = useState(task.label);
  // Shown back as it was meant, so "30%" does not reappear as 4.92 and turn a
  // rule into a number the next time anyone opens this.
  const [rate, setRate] = useState(taskRateInput(task));
  const [price, setPrice] = useState(task.price == null ? "" : String(task.price));
  const [note, setNote] = useState(task.note ?? "");
  const [unpaid, setUnpaid] = useState(isUnpaidTask(task));
  // A limit of the task's own, in hours, where the project has one to replace.
  const [ownLimit, setOwnLimit] = useState(task.limitMs > 0 ? String(+(task.limitMs / 3_600_000).toFixed(4)) : "");
  // Its own minimum, in hours: empty follows the project's, 0 is none at all.
  const [ownMin, setOwnMin] = useState(hoursText(task.minMs));
  const minMs = readHours(ownMin);
  /**
   * The day the work went in, correctable because the app used to stamp the
   * moment you ticked the box. A task handed in on Saturday and ticked off on
   * Monday crossed the cutoff and was forecast a whole payday late.
   */
  const handedIn = task.submittedAt ?? task.stateAt ?? null;
  const [went, setWent] = useState(handedIn === null ? "" : toInput(handedIn));
  /**
   * The day the answer came back, which is the date the money follows.
   *
   * Null while a task is only submitted: nothing has been decided, so there
   * is no such day, and `stateAt` there is the submission over again.
   */
  const answered = taskState(task) === TASK.SUBMITTED ? null : task.stateAt ?? null;
  const [back, setBack] = useState(answered === null ? "" : toInput(answered));
  const [confirming, setConfirming] = useState(false);
  const piece = projectPrice !== null;
  /**
   * Boxes that cannot be saved as they stand. Read as "nothing", a "-5" or a
   * stray letter would quietly clear the rate or price the task already
   * holds, so each box says what is wrong and Save waits until it is right.
   */
  const rateIssue = taskRateProblem(rate);
  // Read as the rate box is read. A number box would hand back "" for a
  // decimal comma, which saved as no price at all.
  const priceIssue = piece ? taskPriceProblem(price) : null;
  // Another task already called this. A name is how a typed task is found,
  // so two sharing one would leave the second unreachable by it.
  const clash = label.trim() ? nameTakenBy(label) : null;
  // Read as "none" it would quietly put the task back on the project's limit.
  const limitIssue = projectLimit !== null && ownLimit.trim() !== "" && !(Number(ownLimit) > 0);
  const minIssue = minimum !== null && Number.isNaN(minMs);
  const blocked = Boolean(rateIssue || priceIssue || clash || limitIssue || minIssue);

  const save = () => !blocked && onSave({
    label: label.trim() || task.label,
    rate: rate.trim() === "" ? null : rate,
    price: price.trim() === "" ? null : price,
    note,
    unpaid,
    submittedAt: went ? fromInput(went) : null,
    answeredAt: back ? fromInput(back) : null,
    ...(minimum !== null ? { minMs } : {}),
    ...(projectLimit !== null
      ? { limitMs: ownLimit.trim() === "" ? null : Math.round(Number(ownLimit) * 3_600_000) }
      : {}),
  });

  if (confirming) {
    return (
      <div className="prompt">
        <span className="eyebrow">Delete {task.label}?</span>
        <p className="hint" style={{ marginTop: 10, marginBottom: 0 }}>
          {sessionCount === 0
            ? "Nothing is filed under it."
            : `${sessionCount} session${sessionCount === 1 ? "" : "s"} will move to “No task”. The hours and the
               time recorded stay exactly as they are — only the filing changes.`}
          {" "}You&apos;ll get one chance to undo.
        </p>
        <div className="controls">
          <button className="btn danger" onClick={onDelete}>Yes, delete it</button>
          <button className="btn ghost" onClick={() => setConfirming(false)}>Keep it</button>
        </div>
      </div>
    );
  }

  return (
    <div className="prompt">
      <span className="eyebrow">{words.editTask}</span>
      <label className="field">
        <span className="eyebrow">Name</span>
        <input className="inp" value={label} autoFocus onChange={(e) => setLabel(e.target.value)}
               onKeyDown={(e) => e.key === "Enter" && save()} />
        {clash && (
          <span className="hint warn" role="alert" style={{ marginTop: 8, display: "block" }}>
            Another {words.task} is already called “{clash.label}”. A name is how a typed
            {" "}{words.task} is found, so two can&apos;t share one.
          </span>
        )}
      </label>
      {piece && !unpaid && (
        <label className="field">
          <span className="eyebrow">Per accepted item ({currency})</span>
          <input className="inp" inputMode="decimal" value={price}
                 placeholder={`empty = ${formatMoney(Math.round(projectPrice * 100), currency)}, the project's price`}
                 onChange={(e) => setPrice(e.target.value)}
                 onKeyDown={(e) => e.key === "Enter" && save()} />
          {priceIssue && (
            <span className="hint warn" role="alert" style={{ marginTop: 8, display: "block" }}>
              {payProblemWords(priceIssue, price, true)}
            </span>
          )}
        </label>
      )}
      {!unpaid && (
      <label className="field">
        <span className="eyebrow">Rate for this task ({currency})</span>
        <input className="inp" value={rate}
               placeholder={`empty = as recorded (${formatMoney(Math.round(projectRate * 100), currency)}/hr now) · or 30%`}
               onChange={(e) => setRate(e.target.value)}
               onKeyDown={(e) => e.key === "Enter" && save()} />
        {rateIssue && (
          <span className="hint warn" role="alert" style={{ marginTop: 8, display: "block" }}>
            {payProblemWords(rateIssue, rate)}
          </span>
        )}
      </label>
      )}
      {/* Work done for nothing: onboarding, a trial. Not a zero rate, which
          would still let a hand-in price, a reward or a campaign pay it. */}
      <label className="check unpaid-check">
        <input type="checkbox" checked={unpaid} onChange={(e) => setUnpaid(e.target.checked)} />
        <span>
          <strong>Unpaid work</strong>
          <span className="hint">
            {" "}Its time counts as work and earns nothing: no hours, no price, no reward or
            campaign, and handing it in waits on no review.
            {isUnpaidTask(task) !== unpaid && taskState(task) && (unpaid
              ? " What the app already wrote for it goes; lines you typed stay."
              : " It gets what handing it in and its answer pay, dated when they happened.")}
          </span>
        </span>
      </label>
      {/* Only where the project has a limit: on its own a task's limit has
          no share of the rate to pay the time over it. */}
      {projectLimit !== null && (
        <label className="field">
          <span className="eyebrow">Time limit (hours)</span>
          <input className="inp" inputMode="decimal" value={ownLimit}
                 placeholder={`empty = ${+(projectLimit.ms / 3_600_000).toFixed(2)}h, the project's`}
                 onChange={(e) => setOwnLimit(e.target.value)}
                 onKeyDown={(e) => e.key === "Enter" && save()} />
          {limitIssue && (
            <span className="hint warn" role="alert" style={{ marginTop: 8, display: "block" }}>
              A limit has to be a number of hours above zero. Leave it empty for the project&apos;s.
            </span>
          )}
        </label>
      )}
      {minimum !== null && (
        <label className="field">
          <span className="eyebrow">Minimum time (hours)</span>
          <input className="inp" inputMode="decimal" value={ownMin}
                 placeholder={minimum.project
                   ? `empty = ${hoursText(minimum.project)}h, the project's · 0 = none` : "none"}
                 onChange={(e) => setOwnMin(e.target.value)}
                 onKeyDown={(e) => e.key === "Enter" && save()} />
          {minIssue && (
            <span className="hint warn" role="alert" style={{ marginTop: 8, display: "block" }}>
              A minimum is a number of hours.
            </span>
          )}
        </label>
      )}
      <label className="field">
        <span className="eyebrow">Note</span>
        {/* Enter makes a line here rather than saving: a task that ran across
            eight sittings has eight ids to keep, and they are a list. */}
        <textarea className="inp note-box" rows={3} value={note}
                  placeholder="ids, a link, what it is — one per line"
                  onChange={(e) => setNote(e.target.value)} />
      </label>
      {taskState(task) && (
        <div className="pair">
          <label className="field">
            <span className="eyebrow">Handed in on</span>
            <input className="inp" type="datetime-local" value={went}
                   onChange={(e) => setWent(e.target.value)} />
          </label>
          {/* Only once there is an answer to date. A submitted task has not
              been reviewed, so there is no such day to record and a box
              offering one would invite a guess. */}
          {answered !== null && (
            <label className="field">
              <span className="eyebrow">{ANSWER_WORD[taskState(task)]} on</span>
              <input className="inp" type="datetime-local" value={back}
                     onChange={(e) => setBack(e.target.value)} />
            </label>
          )}
        </div>
      )}
      {taskState(task) && (
        <div className="hint">
          {/* Which of the two times moves money depends on how the project
              pays: the answer where it pays once accepted, the hand-in where
              it pays as worked. The hint says which, since only one does. */}
          {!byAnswer ? (
            answered !== null ? (
              <>
                This project pays as worked, so the first time is the one that matters to
                your money: a task lands in the pay run for the period it was handed in, to
                the minute of the cutoff, answered or not. Correcting it moves the forecast
                and never an amount. The second records when the answer came back.
              </>
            ) : (
              <>
                The day the work actually went in, which is not the day you ticked Submit.
                This project pays as worked, so it is the time that matters to your money: a
                task lands in the pay run for the period it was handed in, to the minute of
                the cutoff. Correcting it moves the forecast and never an amount.
              </>
            )
          ) : answered !== null ? (
            <>
              The second time is the one that matters to your money: the pay run a task
              lands in is the one for the period its answer fell in, to the minute of the
              cutoff, so an acceptance that came in at 1am and was ticked off at noon may
              have crossed one. Correcting it moves the forecast and never an amount. The
              first is the record of when the work was delivered, which is what a bonus
              window turns on. Times recorded before this could hold one read 12:00.
            </>
          ) : (
            <>
              The day the work actually went in, which is not the day you ticked Submit.
              It is the record of when the work was delivered — what a bonus window or a
              query about a slow review turns on. The payday follows the day a task is
              answered, so this one moves no money and no date.
            </>
          )}
        </div>
      )}
      {!unpaid && (
      <div className="hint" style={{ marginBottom: 0 }}>
        Setting a rate reprices every session filed under this task, including ones already
        finished. Useful when the rate you&apos;re actually paid is settled after the work.
        The recorded hours never change. A percentage — <strong>30%</strong> — stays a
        percentage, so it keeps following the base rate instead of going stale when it moves.
        Leave a box empty to use the project&apos;s figure; type <strong>0</strong> to say this
        task pays nothing, which is a different answer.
      </div>
      )}
      <div className="controls">
        <button className="btn primary" disabled={blocked} onClick={save}>Save</button>
        <button className="btn ghost" onClick={onCancel}>Cancel</button>
        <button className="btn danger" onClick={() => setConfirming(true)}>Delete</button>
      </div>
    </div>
  );
}
