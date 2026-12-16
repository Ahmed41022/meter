import { leftWords, perHourWords } from "./settings/campaignWords.js";

/**
 * "Bonus rate $150/h · 2d 1h left": the rate boost (domain/campaigns.js
 * `boostNow`) counting for the sitting on a running meter. `compact` is for the
 * strip above each screen, which already holds the project, the task, the time
 * and the money: there it is only the rate, with the rest on hover, so it never
 * squeezes the project's name. The part after the rate is also dropped on a
 * phone.
 */
export default function BoostBadge({ boost, currency, className = "tag boost-tag", compact = false }) {
  if (!boost) return null;
  const name = boost.campaign.name && boost.campaign.name !== "Rate boost" ? `${boost.campaign.name}: ` : "";
  const left = boost.leftMs === null ? "no end" : `${leftWords(boost.leftMs)} left`;
  return (
    <span className={className}
          title={`${name}${perHourWords(boost.rate, currency)} ${boost.onHandIn ? "for tasks handed in" : "while this rate boost runs"}, ${left}`}>
      {compact ? perHourWords(boost.rate, currency) : <>Bonus rate {perHourWords(boost.rate, currency)}
        {/* Counting hand-ins, the running task earns it once handed in in time. */}
        {boost.onHandIn && " if handed in"}
        <span className="boost-left"> · {left}</span></>}
    </span>
  );
}
