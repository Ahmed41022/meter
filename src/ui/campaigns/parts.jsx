/** Small pieces the Campaigns tab shares. */

const ICON = {
  rate: <path d="M13 2L4 14h7l-1 8 9-12h-7z" />,
  task: <><circle cx="12" cy="12" r="9" /><path d="M8 12.5l2.7 2.7L16 9.5" /></>,
  target: <><circle cx="12" cy="12" r="9" /><circle cx="12" cy="12" r="5" /><circle cx="12" cy="12" r="1" /></>,
};

/**
 * How far a target has got: "32h 10m of 40h" or "7 of 10 tasks accepted",
 * with a bar, and the day it was reached once it was. `p` is targetProgress's.
 */
const hm = (ms) => {
  const m = Math.floor(ms / 60_000);
  const h = Math.floor(m / 60);
  if (!h) return `${m % 60}m`;
  return m % 60 ? `${h}h ${m % 60}m` : `${h}h`;
};

export const TargetBar = ({ p, measure, reached }) => {
  const doneText = p.hours ? `${hm(p.done)} of ${hm(p.goal)}`
    : `${p.done} of ${p.goal} tasks ${measure === "accepted" ? "accepted" : "handed in"}`;
  return (
    <div className={"cmp-target" + (p.reachedAt !== null ? " is-reached" : "")}>
      <div className="cmp-target-top">
        <span>{doneText}</span>
        <span className="cmp-target-pct">{reached ? `Reached ${reached}` : `${Math.floor(p.share * 100)}%`}</span>
      </div>
      <div className="bar" role="progressbar" aria-label="Target progress" aria-valuemin={0} aria-valuemax={100}
           aria-valuenow={Math.floor(p.share * 100)}>
        <div className={"bar-fill" + (p.reachedAt !== null ? " done" : "")} style={{ width: `${p.share * 100}%` }} />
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
