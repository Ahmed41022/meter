import { useState } from "react";
import { CAMPAIGN, MEASURE, localDay } from "../../domain/campaigns.js";
import { targetWords } from "./campaignWords.js";

/**
 * A new target bonus (domain/targets.js): one sum once a target of hours or
 * tasks is reached over a stretch of days. It goes in the campaigns list the
 * moment it is added, like a rate boost.
 */

const pad = (n) => String(n).padStart(2, "0");
const dayOf = (d) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;

/** The days of a period around `now`, on the owner's calendar: this week
 *  (Monday to Sunday) or this month. */
export const periodDays = (period, now) => {
  const d = new Date(now);
  if (period === "month") {
    return [dayOf(new Date(d.getFullYear(), d.getMonth(), 1)), dayOf(new Date(d.getFullYear(), d.getMonth() + 1, 0))];
  }
  const monday = new Date(d.getFullYear(), d.getMonth(), d.getDate() - ((d.getDay() + 6) % 7));
  return [dayOf(monday), dayOf(new Date(monday.getFullYear(), monday.getMonth(), monday.getDate() + 6))];
};

export const MEASURES = [
  [MEASURE.HOURS, "Hours worked"],
  [MEASURE.ACCEPTED, "Tasks accepted"],
  [MEASURE.HANDED_IN, "Tasks handed in"],
];

export default function TargetForm({ project, company, currency, now, onAdd, onCancel }) {
  const [week0, week1] = periodDays("week", now);
  const [d, setD] = useState({
    name: "", amount: "", goal: "", measure: MEASURE.HOURS, period: "week", countRejected: false,
    from: week0, until: week1, applies: "project",
  });
  const set = (patch) => setD((x) => ({ ...x, ...patch }));
  const pickPeriod = (period) => {
    if (period === "custom") return set({ period });
    const [from, until] = periodDays(period, now);
    return set({ period, from, until });
  };
  const amount = Number(d.amount);
  const goal = Number(d.goal);
  const problem = !(d.goal !== "" && Number.isFinite(goal) && goal > 0) ? "What is the target? A number above zero."
    : d.measure !== MEASURE.HOURS && !Number.isInteger(goal) ? "A target of tasks is a whole number."
      : !(d.amount !== "" && Number.isFinite(amount) && amount > 0) ? "What does reaching it pay? A number above zero."
        : !d.from || !d.until ? "Which days does it run?"
          : d.until < d.from ? "The last day is before the first."
            : null;
  const campaign = problem ? null : {
    kind: CAMPAIGN.TARGET, name: d.name.trim() || "Target bonus", amount, goal, measure: d.measure,
    countRejected: d.measure === MEASURE.HANDED_IN && d.countRejected,
    currency: project.currency ?? currency, projectId: project.id,
    scope: d.applies === "company" && company ? { company } : { project: project.id },
    from: d.from, until: d.until,
  };
  const add = () => { if (campaign && onAdd(campaign) !== null) onCancel(); };
  const enter = (e) => { if (e.key === "Enter") { e.preventDefault(); add(); } };
  const touched = d.goal !== "" || d.amount !== "";
  return (
    <div className="bonus-form">
      {company && (
        <label className="field">
          <span className="eyebrow">Applies to</span>
          <select className="inp" aria-label="Target applies to" value={d.applies}
                  onChange={(e) => set({ applies: e.target.value })}>
            <option value="project">This project</option>
            <option value="company">All {company} projects</option>
          </select>
        </label>
      )}
      <div className="pair">
        <label className="field">
          <span className="eyebrow">Target</span>
          <input className="inp" type="number" min="0" step={d.measure === MEASURE.HOURS ? "any" : "1"} autoFocus
                 aria-label="Target goal" placeholder={d.measure === MEASURE.HOURS ? "40" : "10"} value={d.goal}
                 onKeyDown={enter} onChange={(e) => set({ goal: e.target.value })} />
        </label>
        <label className="field">
          <span className="eyebrow">Of</span>
          <select className="inp" aria-label="Target counts" value={d.measure}
                  onChange={(e) => set({ measure: e.target.value })}>
            {MEASURES.map(([id, label]) => <option key={id} value={id}>{label}</option>)}
          </select>
        </label>
      </div>
      {d.measure === MEASURE.HANDED_IN && (
        <label className="check-line">
          <input type="checkbox" aria-label="Count rejected tasks too" checked={d.countRejected}
                 onChange={(e) => set({ countRejected: e.target.checked })} />
          <span>Count rejected tasks too</span>
        </label>
      )}
      <div className="pair">
        <label className="field">
          <span className="eyebrow">Pays once reached ({project.currency ?? currency})</span>
          <input className="inp" type="number" min="0" step="any" aria-label="Target amount" value={d.amount}
                 onKeyDown={enter} onChange={(e) => set({ amount: e.target.value })} />
        </label>
        <label className="field">
          <span className="eyebrow">Over</span>
          <select className="inp" aria-label="Target period" value={d.period}
                  onChange={(e) => pickPeriod(e.target.value)}>
            <option value="week">This week</option>
            <option value="month">This month</option>
            <option value="custom">Days I choose</option>
          </select>
        </label>
      </div>
      <div className="pair">
        <label className="field">
          <span className="eyebrow">First day</span>
          <input className="inp" type="date" aria-label="Target first day" value={d.from}
                 onChange={(e) => set({ from: e.target.value, period: "custom" })} />
        </label>
        <label className="field">
          <span className="eyebrow">Last day</span>
          <input className="inp" type="date" aria-label="Target last day" value={d.until}
                 onChange={(e) => set({ until: e.target.value, period: "custom" })} />
        </label>
      </div>
      <label className="field">
        <span className="eyebrow">Name</span>
        <input className="inp" placeholder="optional, defaults to Target bonus" value={d.name}
               aria-label="Target name" onKeyDown={enter} onChange={(e) => set({ name: e.target.value })} />
      </label>
      {problem && touched && <div className="hint warn" role="alert">{problem}</div>}
      {campaign && (
        <div className="hint" aria-live="polite">
          {targetWords({ ...campaign, offDays: [] }, campaign.currency)}.
          {" "}It is paid once, on the day it is reached{d.from <= localDay(now) ? ", counting what is already done in its days" : ""}.
        </div>
      )}
      <div className="hint">A target is saved the moment you add it, not with Save changes.</div>
      <div className="controls">
        <button type="button" className="btn primary" disabled={!campaign} onClick={add}>Add campaign</button>
        <button type="button" className="btn ghost" onClick={onCancel}>Cancel</button>
      </div>
    </div>
  );
}
