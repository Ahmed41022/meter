/** Small pieces the Bonuses tab shares. */

const ICON = {
  rate: <path d="M13 2L4 14h7l-1 8 9-12h-7z" />,
  task: <><circle cx="12" cy="12" r="9" /><path d="M8 12.5l2.7 2.7L16 9.5" /></>,
  target: <><circle cx="12" cy="12" r="9" /><circle cx="12" cy="12" r="5" /><circle cx="12" cy="12" r="1" /></>,
};

/**
 * How far a target has got: a ring filling up, with a tick where a steady
 * pace would have it by now, beside "32h 10m of 40h" (or "7 of 10 tasks
 * accepted"), whether that is ahead of the pace or behind it, and what it
 * pays; once reached, the day it was. `p` is targetProgress's, `pace`
 * targetPace's.
 */
const hm = (ms) => {
  const m = Math.floor(Math.abs(ms) / 60_000);
  const h = Math.floor(m / 60);
  if (!h) return `${m % 60}m`;
  return m % 60 ? `${h}h ${m % 60}m` : `${h}h`;
};

const R = 28;
const ROUND = 2 * Math.PI * R;

export const paceWords = (p, pace) => {
  if (p.reachedAt !== null) return null;
  if (pace.share <= 0) return "not started yet";
  const n = pace.ahead;
  if (p.hours ? Math.abs(n) < 60_000 : n === 0) return "on pace";
  const size = p.hours ? hm(n) : `${Math.abs(n)} task${Math.abs(n) === 1 ? "" : "s"}`;
  return `${size} ${n > 0 ? "ahead of" : "behind"} pace`;
};

export const TargetRing = ({ p, pace, measure, reached, pays = null, small = false, title = null }) => {
  const doneText = p.hours ? `${hm(p.done)} of ${hm(p.goal)}`
    : `${p.done} of ${p.goal} tasks ${measure === "accepted" ? "accepted" : "handed in"}`;
  const pct = Math.floor(p.share * 100);
  const isReached = p.reachedAt !== null;
  const words = paceWords(p, pace);
  // The tick: where the goal spread evenly over the days would have it now.
  const tick = isReached || pace.share <= 0 || pace.share >= 1 ? null : pace.share * 360;
  return (
    <div className={"cmp-target" + (isReached ? " is-reached" : "") + (small ? " is-small" : "")}>
      <svg className="cmp-ring" viewBox="0 0 72 72" role="progressbar" aria-label="Target progress"
           aria-valuemin={0} aria-valuemax={100} aria-valuenow={pct}>
        <circle className="cmp-ring-track" cx="36" cy="36" r={R} />
        <circle className="cmp-ring-fill" cx="36" cy="36" r={R} transform="rotate(-90 36 36)"
                strokeDasharray={`${ROUND * p.share} ${ROUND}`} />
        {tick !== null && <line className="cmp-ring-pace" x1="36" y1="3" x2="36" y2="15" transform={`rotate(${tick} 36 36)`} />}
        <text className="cmp-ring-pct" x="36" y="40" textAnchor="middle">{isReached ? "✓" : `${pct}%`}</text>
      </svg>
      <div className="cmp-target-text">
        {title && <span className="cmp-target-title">{title}</span>}
        <span className="cmp-target-done">{doneText}</span>
        {reached ? <span className="cmp-target-pace is-ahead">Reached {reached}</span>
          : words && <span className={"cmp-target-pace" + (pace.ahead > 0 || words === "on pace" ? " is-ahead" : pace.share > 0 ? " is-behind" : "")}>{words}</span>}
        {pays && <span className="cmp-target-pays">{pays}</span>}
      </div>
    </div>
  );
};

/** The kind's mark: a bolt for a rate boost, a tick in a ring for a task bonus,
 *  rings for a target. */
export const KindIcon = ({ kind }) => (
  <svg className="cmp-ico" viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor"
       strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
    {ICON[kind] ?? ICON.task}
  </svg>
);

/** One line of a Manage list: a checkbox with its label, what it adds, and the figure. */
export const CheckRow = ({ checked, onChange, label, sub = null, note = null, amount, disabled = false }) => (
  <div className={"cmp-row" + (checked ? "" : " is-off")}>
    <label className="cmp-check">
      <input type="checkbox" checked={checked} disabled={disabled} onChange={(e) => onChange(e.target.checked)} />
      <span className="cmp-check-text">
        <span className="cmp-check-label">{label}</span>
        {sub && <span className="cmp-sub">{sub}</span>}
      </span>
    </label>
    {note && <span className="cmp-note">{note}</span>}
    <span className="cmp-amt">{amount}</span>
  </div>
);
