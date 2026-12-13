import { isRunning } from "../domain/time.js";
import { formatMoney, formatShortDuration } from "../domain/money.js";
import { companyOf, isDone as projectDone, isPaused } from "../domain/projects.js";
import { isCancelled, isPending, isPieceOnly, perTask } from "../domain/earnings.js";
import {
  agoWords, dailyStrip, lastWorkedAt, owedTo, taskCounts,
} from "../domain/projectCard.js";
import { displayMoney } from "../domain/fxDisplay.js";
import { moneyText, rateNote } from "./fxMoney.js";
import { openCard } from "./looks/taskBoard.js";

/** What the button on a card does: nothing, start the meter here, start it
 *  here and stop the one going elsewhere, or stop the one going here. */
export const GO = { START: "start", SWITCH: "switch", STOP: "stop" };

/** A payday, "2026-12-17", as "Thu 17 Dec": the client's own date, read through
 *  UTC so no device moves it a day (see PaymentAnswer.jsx). */
const shortDay = (date) => new Date(`${date}T00:00:00Z`).toLocaleDateString(undefined, {
  timeZone: "UTC", weekday: "short", day: "numeric", month: "short",
});

const GO_WORD = { [GO.START]: "Start", [GO.SWITCH]: "Switch", [GO.STOP]: "Stop" };

/**
 * One project on the Work or Life tab: what it earned and how long it took, as
 * before, and now also where its tasks stand, what it is still owed and when,
 * how lately it was worked, and a button that starts or stops its meter
 * without opening it.
 *
 * The same markup in every style; each style lays it out (styles.js and the
 * looks' css). A finished project reads exactly like a live one: it is filed
 * away, not diminished.
 */
export default function ProjectCard({
  project: p, life, mine, earnings, pay, now, whole, fxSettings, toDo, go, onOpen, onGo,
}) {
  const ms = mine.reduce((a, s) => a + whole.ms(s), 0);
  const running = mine.some(isRunning);
  // Money is kept per currency: a project can hold sessions at one rate and a
  // bonus in another currency, and adding them printed one number in the
  // project's currency that was neither.
  const figures = (pred) => {
    if (life) return {};
    const acc = {};
    mine.filter(pred).forEach((s) => { acc[s.currency] = (acc[s.currency] || 0) + whole.cents(s); });
    earnings.filter((e) => e.projectId === p.id && pred(e))
      .forEach((e) => { acc[e.currency] = (acc[e.currency] || 0) + e.cents; });
    return Object.fromEntries(Object.entries(acc).filter(([, c]) => c !== 0));
  };
  // The project's own currency leads, then the rest, biggest first.
  const cardOrder = (f) => Object.entries(f).sort((x, y) =>
    (y[0] === p.currency) - (x[0] === p.currency) || y[1] - x[1]);
  const cardMoney = (f) => displayMoney(f, fxSettings, cardOrder);
  const shows = (d) => d.mode === "converted" || d.entries.length > 0;
  const settled = (s) => !isPending(s) && !isCancelled(s);
  const earned = figures(settled);
  // A card always says what it earned, even when that is nothing at all.
  const cents = cardMoney(Object.keys(earned).length ? earned : { [p.currency]: 0 });
  const waiting = cardMoney(figures(isPending));
  /**
   * What was earned here and then taken back. In no total — it never
   * arrived. But hours against a smaller figure than they imply read as a bug
   * in the app rather than as a batch that was turned down.
   */
  const voided = cardMoney(figures(isCancelled));
  const said = (d) => moneyText(d);
  const tip = (d) => rateNote(d) || undefined;

  const company = life ? null : companyOf(p);
  const stopped = isPaused(p) || projectDone(p);
  const tasks = life ? null : taskCounts(p, earnings);
  const money = life ? null : owedTo(pay, p.id);
  const owed = money && cardMoney(money.owed);
  const overdue = money && cardMoney(money.overdue);
  const strip = dailyStrip(mine, now);
  const tallest = Math.max(...strip);
  const fortnight = strip.reduce((a, b) => a + b, 0);
  const last = lastWorkedAt(mine);
  // With no payday still to come, all of what is owed is late: the figure is
  // the overdue one, and is said once.
  const lateToo = Boolean(overdue && shows(overdue));
  const allLate = lateToo && !money.next;
  const partLate = lateToo && !allLate;

  return (
    <div className={"card pcard" + (life ? " off" : "") + (stopped ? " stopped" : "")
                    + (running ? " live" : "")}
         {...openCard(() => onOpen(p.id))}>
      <div className="pc-head">
        <div className="pc-id">
          <span className="card-name">
            {running && <span className="dot" />}
            {p.name}
            {isPaused(p) && <span className="tag">Paused</span>}
          </span>
          <span className="card-meta">
            {company && `${company} · `}
            {life
              ? `${mine.length} entr${mine.length === 1 ? "y" : "ies"}`
              // A project paid per accepted item has no hourly rate, and
              // printing currentRate gave it a confident $0.00/hr.
              : `${isPieceOnly(p)
                ? `${formatMoney(Math.round(perTask(p) * 100), p.currency)} per task`
                : `${formatMoney(Math.round(p.currentRate * 100), p.currency)}/hr`} · ${
                  mine.length} session${mine.length === 1 ? "" : "s"}`}
            {toDo > 0 && !stopped && ` · ${toDo} to do`}
          </span>
        </div>
        {go && (
          <button className={`pc-go pc-${go}`} type="button"
                  aria-label={`${GO_WORD[go]} ${p.name}`}
                  title={go === GO.SWITCH ? "Stops the meter that is going, and starts this one" : undefined}
                  onClick={(e) => { e.stopPropagation(); onGo(p, go); }}
                  onKeyDown={(e) => e.stopPropagation()}>
            <span className="pc-go-icon" aria-hidden="true">{go === GO.STOP ? "■" : "▶"}</span>
            <span className="pc-go-word">{GO_WORD[go]}</span>
          </button>
        )}
      </div>

      <div className="pc-body">
        <div className="pc-earned">
          {!life && <span className="pc-label">Earned</span>}
          <span className="card-amt" title={life ? undefined : tip(cents)}>
            {life ? (ms ? formatShortDuration(ms) : "—") : said(cents)}
          </span>
          <span className="card-dur">
            {life ? "tracked" : (ms ? formatShortDuration(ms) : "no time yet")}
            {shows(waiting) ? ` · ${said(waiting)} pending` : ""}
            {shows(voided) ? ` · ${said(voided)} cancelled` : ""}
          </span>
        </div>
        {owed && shows(owed) && (
          <div className={"pc-owed" + (allLate ? " late" : "")} title={tip(owed)}>
            <span className="pc-label">{allLate ? "Overdue" : "Owed"}</span>
            <span className="pc-owed-amt">{said(owed)}</span>
            {(partLate || money.next) && (
              <span className="pc-owed-note">
                {partLate && <b className="pc-late">{said(overdue)} overdue</b>}
                {partLate && money.next && " · "}
                {money.next && `next ${shortDay(money.next.date)}`}
              </span>
            )}
          </div>
        )}
      </div>

      {tasks && tasks.total > 0 && (
        <div className="pc-tasks" aria-label="Tasks">
          {tasks.open > 0 && <span className="pc-chip pc-open">{tasks.open} open</span>}
          {tasks.review > 0 && <span className="pc-chip pc-review">{tasks.review} in review</span>}
          {tasks.done > 0 && <span className="pc-chip pc-done">{tasks.done} done</span>}
          {tasks.rejected > 0 && <span className="pc-chip pc-rejected">{tasks.rejected} rejected</span>}
        </div>
      )}

      <div className="pc-act">
        <span className="pc-last">
          {running ? "Running now"
            : last ? `${life ? "Last tracked" : "Last worked"} ${agoWords(last, now)}`
              : "Not started yet"}
        </span>
        <span className="pc-fortnight"
              title={`Last 14 days: ${fortnight ? formatShortDuration(fortnight) : "nothing"}`}>
          <span className="pc-spark" aria-hidden="true">
            {strip.map((d, i) => (
              <i key={i} className={(d ? "on" : "") + (i === strip.length - 1 ? " today" : "")}
                 style={d ? { height: `${Math.max(16, Math.round((d / tallest) * 100))}%` } : undefined} />
            ))}
          </span>
          <span className="pc-fortnight-word">
            {fortnight ? `${formatShortDuration(fortnight)} · 14 days` : "14 days"}
          </span>
        </span>
      </div>
    </div>
  );
}
