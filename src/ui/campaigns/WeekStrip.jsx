import { useState } from "react";
import { CAMPAIGN, boostWeek } from "../../domain/campaigns.js";

/**
 * The week at the top of the Bonuses tab: Monday to Sunday, each rate boost
 * that touches it as a band over the hours it runs, one row each so two that
 * overlap are both seen, and a line at now. ‹ and › step a week back or on, to
 * plan around a boost that is coming. Nothing at all when there are no rate
 * boosts, as task bonuses and targets have days, not hours, to show.
 */
const DAY_NAMES = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"];

const stamp = (at) => new Date(at).toLocaleString(undefined, { weekday: "short", hour: "numeric", minute: "2-digit" });
const short = (day) => {
  const [y, m, d] = day.split("-").map(Number);
  return new Date(y, m - 1, d).toLocaleDateString(undefined, { day: "numeric", month: "short" });
};

export default function WeekStrip({ campaigns = [], now }) {
  const [offset, setOffset] = useState(0);
  if (!campaigns.some((c) => c.kind === CAMPAIGN.RATE)) return null;
  const week = boostWeek(campaigns, now, offset);
  const title = offset === 0 ? "This week" : offset === 1 ? "Next week" : offset === -1 ? "Last week"
    : `${short(week.days[0])} – ${short(week.days[6])}`;
  const todayAt = DAY_NAMES.findIndex((_, i) => week.now !== null && week.now >= i / 7 && week.now < (i + 1) / 7);
  return (
    <section className="sec cmp-week" aria-label="Rate boosts this week">
      <div className="cmp-week-head">
        <button type="button" className="cmp-week-step" aria-label="Week before" onClick={() => setOffset(offset - 1)}>‹</button>
        <span className="eyebrow">{title}</span>
        <button type="button" className="cmp-week-step" aria-label="Week after" onClick={() => setOffset(offset + 1)}>›</button>
      </div>
      <div className="cmp-week-days" aria-hidden="true">
        {DAY_NAMES.map((name, i) => <span key={name} className={i === todayAt ? "is-today" : undefined}>{name}</span>)}
      </div>
      <div className="cmp-week-lanes">
        {week.boosts.length === 0 && <div className="cmp-week-none">No rate boosts this week</div>}
        {week.boosts.map(({ campaign: c, start, end }, i) => (
          <div className="cmp-week-lane" key={c.id}>
            <div className={`cmp-week-band lane-${i % 3}`} style={{ left: `${start * 100}%`, width: `${Math.max(0.6, (end - start) * 100)}%` }}
                 title={`${c.name}: ${stamp(c.from)} to ${c.until === null ? "no end" : stamp(c.until)}`} />
          </div>
        ))}
        {week.now !== null && <div className="cmp-week-now" style={{ left: `${week.now * 100}%` }} aria-hidden="true" />}
      </div>
      {week.boosts.length > 0 && (
        <ul className="cmp-week-key">
          {week.boosts.map(({ campaign: c }, i) => (
            <li key={c.id}>
              <span className={`cmp-week-dot lane-${i % 3}`} aria-hidden="true" />
              <span className="cmp-week-name">{c.name}</span>
              <span className="cmp-week-when">{stamp(c.from)} – {c.until === null ? "no end" : stamp(c.until)}</span>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
