/** Small pieces the Campaigns tab shares. */

const ICON = {
  rate: <path d="M13 2L4 14h7l-1 8 9-12h-7z" />,
  task: <><circle cx="12" cy="12" r="9" /><path d="M8 12.5l2.7 2.7L16 9.5" /></>,
};

/** The kind's mark: a bolt for a rate boost, a tick in a ring for a task bonus. */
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
