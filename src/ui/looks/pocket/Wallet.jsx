import { formatMoney } from "../../../domain/money.js";

/** Per currency, never summed across them: 100 EGP and 100 USD are not 200. */
const sumOf = (rows) => {
  const by = {};
  for (const r of rows) by[r.currency] = (by[r.currency] ?? 0) + r.cents;
  return Object.entries(by).filter(([, c]) => c > 0).map(([cur, c]) => formatMoney(c, cur)).join(" · ");
};

const dayParts = (at) => {
  const d = new Date(at);
  return {
    dow: d.toLocaleDateString(undefined, { weekday: "short" }),
    day: d.toLocaleDateString(undefined, { day: "numeric" }),
    mon: d.toLocaleDateString(undefined, { month: "short" }),
  };
};

const inDays = (at, now) => {
  const days = Math.round((new Date(at).setHours(0, 0, 0, 0) - new Date(now).setHours(0, 0, 0, 0)) / 86_400_000);
  return days <= 0 ? "today" : days === 1 ? "tomorrow" : `in ${days} days`;
};

/**
 * Pocket's money card: what is coming in, for sure and if the work under review
 * is accepted, and the next payday. Read from the same `pay` the Payments
 * screen lists, so the two never disagree.
 */
export default function Wallet({ pay, now, onOpen }) {
  const sure = sumOf(pay.due);
  const maybe = sumOf(pay.waiting);
  const next = pay.due[0] ?? null;
  const late = pay.overdue.length;
  if (!sure && !maybe && !late) return null;
  return (
    <div className="pk-wallet">
      <div className="pk-wallet-main">
        <span className="pk-label">Coming your way</span>
        <div className="pk-big num">{sure || "—"}</div>
        {maybe && <div className="pk-wallet-sub">+ {maybe} if the work in review is accepted</div>}
        {late > 0 && (
          <div className="pk-wallet-sub">{late} past payday{late === 1 ? "" : "s"} still to answer</div>
        )}
      </div>
      {next && (() => {
        const d = dayParts(next.at);
        return (
          <button className="pk-next" onClick={onOpen}>
            <span className="pk-cal"><small>{d.dow}</small><b>{d.day}</b><small>{d.mon}</small></span>
            <span className="pk-next-what">
              <span className="pk-next-when">Next payday</span>
              <span className="pk-next-co">{inDays(next.at, now)} · {next.company}</span>
            </span>
            <span className="pk-next-amt num">{formatMoney(next.cents, next.currency)}</span>
          </button>
        );
      })()}
    </div>
  );
}
