import { formatMoney } from "../../../domain/money.js";

/** Per currency, never summed across them: 100 EGP and 100 USD are not 200. */
export const sumOf = (rows) => {
  const by = {};
  for (const r of rows) by[r.currency] = (by[r.currency] ?? 0) + r.cents;
  return Object.entries(by).filter(([, c]) => c > 0).map(([cur, c]) => formatMoney(c, cur)).join(" · ");
};

const day = (at, opts) => new Date(at).toLocaleDateString(undefined, opts);

/**
 * The front page's money box: what is due next and what follows it. Read from
 * the same `pay` the Money tab lists.
 */
export function PaydayBox({ pay, onOpen }) {
  const [next, ...rest] = pay.due;
  const maybe = sumOf(pay.waiting);
  if (!next && !maybe && !pay.overdue.length) return null;
  return (
    <aside className="al-box">
      <span className="al-sc">The next payday</span>
      {next ? (
        <>
          <div className="al-box-date">{day(next.at, { weekday: "long", day: "numeric", month: "long" })}</div>
          <div className="al-box-amt num">{formatMoney(next.cents, next.currency)}</div>
          <div className="al-box-from">from {next.company}</div>
        </>
      ) : <div className="al-box-date">None is scheduled yet.</div>}
      {rest.length > 0 && (
        <div className="al-box-lines">
          {rest.slice(0, 3).map((r) => (
            <div key={r.key}>
              <span>{day(r.at, { weekday: "short", day: "numeric", month: "short" })} · {r.company}</span>
              <b className="num">{formatMoney(r.cents, r.currency)}</b>
            </div>
          ))}
        </div>
      )}
      {maybe && <p className="al-box-note">And {maybe} more if the work in review is accepted.</p>}
      {pay.overdue.length > 0 && (
        <p className="al-box-note al-red">
          {pay.overdue.length} past payday{pay.overdue.length === 1 ? "" : "s"} still to answer.
        </p>
      )}
      <button className="al-link" onClick={onOpen}>The money pages →</button>
    </aside>
  );
}

/** The Money tab's strip: the next four paydays side by side. */
export function PaydayStrip({ pay }) {
  const rows = pay.due.slice(0, 4);
  if (!rows.length) return null;
  return (
    <div className="al-strip">
      {rows.map((r, i) => (
        <div key={r.key} className={"al-pd" + (i === 0 ? " next" : "")}>
          <div className="al-pd-d">
            {day(r.at, { weekday: "short" })}
            <b>{day(r.at, { day: "numeric", month: "short" })}</b>
          </div>
          <div className="al-pd-a num">{formatMoney(r.cents, r.currency)}</div>
          <div className="al-pd-co">{r.company}</div>
        </div>
      ))}
    </div>
  );
}
