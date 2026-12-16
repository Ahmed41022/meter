import { leftWords, perHourWords } from "./settings/campaignWords.js";

/**
 * "Bonus rate $150/h · 2d 1h left": the rate boost (domain/campaigns.js
 * `boostNow`) counting for the sitting on a running meter. `compact` is for the
 * strip above each screen, which already holds the project, the task, the time
 * and the money: there it is only the rate, with the rest on hover, so it never
 * squeezes the project's name. The part after the rate is also dropped on a
 * phone.
 */
export default function BoostBadge({ boost, currency, className = "tag boost-tag", compact = false, withLeft = true }) {
  if (!boost) return null;
  const name = boost.campaign.name && boost.campaign.name !== "Rate boost" ? `${boost.campaign.name}: ` : "";
  const left = boost.leftMs === null ? "no end" : `${leftWords(boost.leftMs)} left`;
  return (
    <span className={className}
          title={`${name}${perHourWords(boost.rate, currency)} ${boost.onHandIn ? "for tasks handed in" : "while this rate boost runs"}, ${left}`}>
      {compact ? perHourWords(boost.rate, currency) : <>Bonus rate {perHourWords(boost.rate, currency)}
        {/* Counting hand-ins, the running task earns it once handed in in time. */}
        {boost.onHandIn && " if handed in"}
        {withLeft && <span className="boost-left"> · {left}</span>}</>}
    </span>
  );
}

/** The last hour of a boost, when its bar turns coral, as the reminder does. */
const ENDING_MS = 60 * 60_000;

/**
 * A boost with an end, running down: a bar that empties as the boost does,
 * with its name and the time left over it, turning coral in its last hour.
 * Nothing for a boost with no end, which has nothing to run down. Shown under
 * the timer, on Now's big card and on the project's page.
 */
export function BoostBar({ boost }) {
  if (!boost || boost.leftMs === null) return null;
  const c = boost.campaign;
  const whole = Math.max(1, c.until - c.from);
  const share = Math.min(1, Math.max(0, boost.leftMs / whole));
  const ending = boost.leftMs <= ENDING_MS;
  return (
    <div className={"boost-run" + (ending ? " is-ending" : "")}>
      <div className="boost-run-top">
        <span className="boost-run-name">{c.name || "Rate boost"}</span>
        <span className="boost-run-left">{leftWords(boost.leftMs)} left</span>
      </div>
      <div className="boost-run-bar" role="progressbar" aria-label="Rate boost time left"
           aria-valuemin={0} aria-valuemax={100} aria-valuenow={Math.round(share * 100)}>
        <div className="boost-run-fill" style={{ width: `${share * 100}%` }} />
      </div>
    </div>
  );
}
