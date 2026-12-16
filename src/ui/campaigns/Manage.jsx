import { useMemo, useState } from "react";
import { formatMoney } from "../../domain/money.js";
import { BASIS, BOOST, CAMPAIGN, MEASURE, STATUS, boostBreakdown, statusOf, taskKey } from "../../domain/campaigns.js";
import { BONUS_ON, BONUS_PER, MAX_LATER } from "../../domain/bonuses.js";
import { companyOf } from "../../domain/projects.js";
import { ZONES, instantOf, stampOf } from "../settings/campaignWords.js";
import { dayText, hoursText } from "../../domain/campaignView.js";
import { taskLabel } from "../../domain/tasks.js";
import { CheckRow } from "./parts.jsx";
import { targetProgress } from "../../domain/targets.js";
import { MEASURES } from "../settings/TargetForm.jsx";

/**
 * A campaign opened up: its terms to edit, end or delete, and what is counted
 * in it, to untick. Left-out days, tasks and projects keep their hours and
 * their ordinary pay; only the bonus is taken off.
 */

/**
 * Everything a campaign was made with, to change after the fact: its name and
 * amount; for a rate boost, Replace or Add, what it counts, its start and end
 * and the clock they are typed on; for a task bonus, per task or per hour, on
 * acceptance or hand-in, when it pays and its days; and for either, whether it
 * is for one project or the whole company. What is left out stays left out.
 */
export function EditForm({ item, cur, projects, onSave, onCancel }) {
  const isRate = item.kind === CAMPAIGN.RATE;
  const isTarget = item.kind === CAMPAIGN.TARGET;
  // The projects it could be for: the one it is for, or its company's.
  const own = item.scope.project ? projects.find((p) => p.id === item.scope.project) : null;
  const company = item.scope.company ?? (own ? companyOf(own) : null);
  const choices = company
    ? projects.filter((p) => companyOf(p) && companyOf(p).toLowerCase() === company.toLowerCase())
    : own ? [own] : [];
  const [d, setD] = useState(() => ({
    name: item.name, amount: String(item.amount),
    scope: item.scope.company ? "company" : item.scope.project,
    mode: item.mode ?? BOOST.REPLACE, basis: item.basis ?? BASIS.WORKED, zone: item.zone ?? "local",
    starts: isRate ? stampOf(item.from, item.zone ?? "local") : item.from ?? "",
    ends: isRate ? (item.until === null ? "" : stampOf(item.until, item.zone ?? "local")) : item.until ?? "",
    per: item.per ?? BONUS_PER.TASK, on: item.on ?? BONUS_ON.ACCEPTANCE, later: String(item.later ?? 0),
    goal: String(item.goal ?? ""), measure: item.measure ?? MEASURE.HOURS, countRejected: Boolean(item.countRejected),
  }));
  const set = (patch) => setD((x) => ({ ...x, ...patch }));
  const value = Number(d.amount);
  const from = isRate ? instantOf(d.starts, d.zone) : (d.starts || null);
  const until = !d.ends ? null : isRate ? instantOf(d.ends, d.zone) : d.ends;
  const goal = Number(d.goal);
  const problem = isTarget && !(d.goal !== "" && Number.isFinite(goal) && goal > 0) ? "What is the target? A number above zero."
    : isTarget && d.measure !== MEASURE.HOURS && !Number.isInteger(goal) ? "A target of tasks is a whole number."
    : isTarget && (!from || !until) ? "Which days does it run?"
    : !(d.amount !== "" && Number.isFinite(value) && value > 0) ? "What does it pay? A number above zero."
    : isRate && from === null ? "When does it start?"
      : isRate && until !== null && !(until > from) ? "The end is before the start."
        : !isRate && until && from && until < from ? "The last day is before the first."
          : null;
  // The same instants on the other clock, so switching it moves nothing.
  const changeZone = (zone) => {
    const at = (text) => { const t = instantOf(text, d.zone); return t === null ? text : stampOf(t, zone); };
    set({ zone, starts: at(d.starts), ends: d.ends ? at(d.ends) : "" });
  };
  const save = (e) => {
    e.preventDefault();
    if (problem) return;
    const scope = d.scope === "company" ? { company } : { project: d.scope };
    const common = { name: d.name.trim(), amount: value, scope, from, until };
    onSave(isRate
      ? { ...common, mode: d.mode, basis: d.basis, zone: d.zone }
      : isTarget ? { ...common, goal, measure: d.measure, countRejected: d.measure === MEASURE.HANDED_IN && d.countRejected }
        : { ...common, per: d.per, on: d.on, later: Number(d.later) || 0 });
  };
  return (
    <form className="cmp-edit" onSubmit={save}>
      <label className="cmp-field">Name
        <input value={d.name} onChange={(e) => set({ name: e.target.value })} placeholder="Bonus name" />
      </label>
      {(company || choices.length > 1) && (
        <label className="cmp-field">Applies to
          <select aria-label="Bonus edit: applies to" value={d.scope} onChange={(e) => set({ scope: e.target.value })}>
            {company && <option value="company">All {company} projects</option>}
            {choices.map((p) => <option key={p.id} value={p.id}>{p.name} only</option>)}
          </select>
        </label>
      )}
      {isTarget ? (
        <>
          <label className="cmp-field">Target
            <input type="number" min="0" step="any" aria-label="Bonus edit: goal" value={d.goal}
                   onChange={(e) => set({ goal: e.target.value })} />
          </label>
          <label className="cmp-field">Of
            <select aria-label="Bonus edit: target counts" value={d.measure} onChange={(e) => set({ measure: e.target.value })}>
              {MEASURES.map(([id, label]) => <option key={id} value={id}>{label}</option>)}
            </select>
          </label>
          {d.measure === MEASURE.HANDED_IN && (
            <label className="check-line">
              <input type="checkbox" aria-label="Count rejected tasks too" checked={d.countRejected}
                     onChange={(e) => set({ countRejected: e.target.checked })} />
              <span>Count rejected tasks too</span>
            </label>
          )}
          <label className="cmp-field">Pays once reached ({cur})
            <input type="number" step="any" min="0" value={d.amount} onChange={(e) => set({ amount: e.target.value })} />
          </label>
          <label className="cmp-field">First day
            <input type="date" value={d.starts} onChange={(e) => set({ starts: e.target.value })} />
          </label>
          <label className="cmp-field">Last day
            <input type="date" value={d.ends} onChange={(e) => set({ ends: e.target.value })} />
          </label>
        </>
      ) : isRate ? (
        <>
          <label className="cmp-field">Counts
            <select aria-label="Bonus edit: counts" value={d.basis} onChange={(e) => set({ basis: e.target.value })}>
              <option value={BASIS.WORKED}>Hours worked while it runs</option>
              <option value={BASIS.SUBMITTED}>Tasks handed in while it runs</option>
            </select>
          </label>
          <label className="cmp-field">Rate
            <select aria-label="Bonus edit: rate mode" value={d.mode} onChange={(e) => set({ mode: e.target.value })}>
              <option value={BOOST.REPLACE}>Replace with</option>
              <option value={BOOST.ADD}>Add per hour</option>
            </select>
          </label>
          <label className="cmp-field">{d.mode === BOOST.ADD ? "Extra" : "New rate"} per hour ({cur})
            <input type="number" step="any" min="0" value={d.amount} onChange={(e) => set({ amount: e.target.value })} />
          </label>
          <label className="cmp-field">Times are in
            <select aria-label="Bonus edit: time zone" value={d.zone} onChange={(e) => changeZone(e.target.value)}>
              {ZONES.map(([id, label]) => <option key={id} value={id}>{label}</option>)}
            </select>
          </label>
          <label className="cmp-field">Starts
            <input type="datetime-local" value={d.starts} onChange={(e) => set({ starts: e.target.value })} />
          </label>
          <label className="cmp-field">Ends (empty for no end)
            <input type="datetime-local" value={d.ends} onChange={(e) => set({ ends: e.target.value })} />
          </label>
        </>
      ) : (
        <>
          <label className="cmp-field">Pays
            <select aria-label="Bonus edit: pays per" value={d.per} onChange={(e) => set({ per: e.target.value })}>
              <option value={BONUS_PER.TASK}>Each task</option>
              <option value={BONUS_PER.HOUR}>Each hour of the task</option>
            </select>
          </label>
          <label className="cmp-field">When
            <select aria-label="Bonus edit: pays when" value={d.on} onChange={(e) => set({ on: e.target.value })}>
              <option value={BONUS_ON.ACCEPTANCE}>Once accepted</option>
              <option value={BONUS_ON.COMPLETION}>Once handed in</option>
            </select>
          </label>
          <label className="cmp-field">Amount ({cur})
            <input type="number" step="any" min="0" value={d.amount} onChange={(e) => set({ amount: e.target.value })} />
          </label>
          <label className="cmp-field">Arrives
            <select aria-label="Bonus edit: arrives" value={d.later} onChange={(e) => set({ later: e.target.value })}>
              {Array.from({ length: MAX_LATER + 1 }, (_, n) => (
                <option key={n} value={String(n)}>{n === 0 ? "On the task's payday" : `${n} payday${n === 1 ? "" : "s"} later`}</option>
              ))}
            </select>
          </label>
          <label className="cmp-field">First day (empty for none)
            <input type="date" value={d.starts} onChange={(e) => set({ starts: e.target.value })} />
          </label>
          <label className="cmp-field">Last day (empty for no end)
            <input type="date" value={d.ends} onChange={(e) => set({ ends: e.target.value })} />
          </label>
        </>
      )}
      {!isRate && !isTarget && (
        <p className="hint">Bonuses already written keep their amount. To pay one again at the new terms, untick its task in Manage and tick it back.</p>
      )}
      {problem && <p className="hint warn" role="alert">{problem}</p>}
      <div className="cmp-actions">
        <button type="submit" className="btn primary" disabled={Boolean(problem)}>Save</button>
        <button type="button" className="btn ghost" onClick={onCancel}>Cancel</button>
      </div>
    </form>
  );
}

function BoostLists({ item, state, now, price, acts, cur, fmt }) {
  const minute = Math.floor(now / 60_000);
  // eslint-disable-next-line react-hooks/exhaustive-deps -- `now` as the minute: a figure per second is not needed.
  const b = useMemo(() => boostBreakdown(state, item, now, price), [state.sessions, state.projects, item, price, minute]);
  const nameOf = (id) => state.projects.find((p) => p.id === id);
  const company = Boolean(item.scope.company);
  return (
    <>
      <div className="cmp-block">
        <span className="eyebrow">{item.basis === "submitted" ? "Days handed in" : "Days"}</span>
        {b.days.map((d) => (
          <CheckRow key={d.day} checked={!d.off} onChange={(on) => acts.onSetDayCounted(item.id, d.day, on)}
                    label={dayText(d.day)} sub={d.ms > 0 ? hoursText(d.ms) : null}
                    note={d.off ? "left out" : d.future ? "not yet" : null}
                    amount={d.future && !d.off ? "" : fmt(d.off ? 0 : d.cents, cur)} />
        ))}
      </div>
      <div className="cmp-block">
        <span className="eyebrow">Tasks</span>
        {b.tasks.length === 0 && <p className="cmp-sub">{item.basis === "submitted"
          ? "No task handed in while it runs yet." : "No task worked in the window yet."}</p>}
        {b.tasks.map((t) => {
          const project = nameOf(t.projectId);
          return (
            <CheckRow key={t.key} checked={!t.off}
                      onChange={(on) => acts.onSetTaskCounted(item.id, t.projectId, t.taskId, on)}
                      label={t.taskId ? taskLabel(project, t.taskId) : "No task"}
                      sub={`${company && project ? `${project.name} · ` : ""}${hoursText(t.ms)}`}
                      note={t.off ? "left out" : null} amount={fmt(t.off ? 0 : t.cents, cur)} />
          );
        })}
      </div>
      {company && (
        <div className="cmp-block">
          <span className="eyebrow">Projects</span>
          {b.projects.map((p) => (
            <CheckRow key={p.id} checked={!p.off} onChange={(on) => acts.onSetProjectCounted(item.id, p.id, on)}
                      label={p.name} note={p.off ? "left out" : null} amount="" />
          ))}
        </div>
      )}
    </>
  );
}

/**
 * A target opened up: the days and tasks that counted toward it, each to
 * leave out or count again, the tasks already left out, and for a company's
 * its projects. A day's figure is its hours, or the tasks it counted.
 */
function TargetLists({ item, state, now, acts }) {
  const minute = Math.floor(now / 60_000);
  // eslint-disable-next-line react-hooks/exhaustive-deps -- `now` as the minute.
  const p = useMemo(() => targetProgress(state, item, now), [state.sessions, state.projects, item, minute]);
  const figure = (amount) => (p.hours ? hoursText(amount) : `${amount} task${amount === 1 ? "" : "s"}`);
  const nameOf = (id) => state.projects.find((x) => x.id === id);
  const company = Boolean(item.scope.company);
  // Days left out count nothing, so they are listed from the campaign itself.
  const days = [...p.days.map((d) => ({ ...d, off: false })),
    ...item.offDays.map((day) => ({ day, amount: 0, off: true }))].sort((a, b) => (a.day < b.day ? -1 : 1));
  const tasks = [...p.tasks.map((t) => ({ ...t, off: false })),
    ...item.offTasks.map((key) => {
      const at = key.indexOf("|");
      return { key, projectId: key.slice(0, at), taskId: key.slice(at + 1) || null, amount: 0, off: true };
    })];
  return (
    <>
      <div className="cmp-block">
        <span className="eyebrow">Days</span>
        {days.length === 0 && <p className="cmp-sub">Nothing has counted toward it yet.</p>}
        {days.map((d) => (
          <CheckRow key={d.day} checked={!d.off} onChange={(on) => acts.onSetDayCounted(item.id, d.day, on)}
                    label={dayText(d.day)} note={d.off ? "left out" : null} amount={d.off ? "" : figure(d.amount)} />
        ))}
      </div>
      <div className="cmp-block">
        <span className="eyebrow">Tasks</span>
        {tasks.length === 0 && <p className="cmp-sub">No task has counted toward it yet.</p>}
        {tasks.map((t) => {
          const project = nameOf(t.projectId);
          return (
            <CheckRow key={t.key} checked={!t.off}
                      onChange={(on) => acts.onSetTaskCounted(item.id, t.projectId, t.taskId, on)}
                      label={t.taskId ? taskLabel(project, t.taskId) : "No task"}
                      sub={company && project ? project.name : null}
                      note={t.off ? "left out" : null} amount={t.off ? "" : figure(t.amount)} />
          );
        })}
      </div>
      {company && (
        <div className="cmp-block">
          <span className="eyebrow">Projects</span>
          {p.projects.map((x) => (
            <CheckRow key={x.id} checked={!x.off} onChange={(on) => acts.onSetProjectCounted(item.id, x.id, on)}
                      label={x.name} note={x.off ? "left out" : null} amount="" />
          ))}
        </div>
      )}
    </>
  );
}

function TaskLists({ item, state, acts }) {
  // What the campaign paid, task by task, then the tasks left out of it.
  const rows = useMemo(() => {
    const paid = new Map();
    for (const e of state.earnings ?? []) {
      if (e.deletedAt || e.bonusId !== item.id || e.status === "cancelled") continue;
      const key = taskKey(e.projectId, e.taskIds?.[0]);
      const row = paid.get(key) ?? { key, projectId: e.projectId, taskId: e.taskIds?.[0] ?? null, cents: {}, off: false };
      row.cents[e.currency] = (row.cents[e.currency] ?? 0) + (e.cents ?? 0);
      paid.set(key, row);
    }
    for (const key of item.offTasks) {
      if (paid.has(key)) continue;
      const at = key.indexOf("|");
      paid.set(key, { key, projectId: key.slice(0, at), taskId: key.slice(at + 1) || null, cents: {}, off: true });
    }
    for (const row of paid.values()) row.off = item.offTasks.includes(row.key);
    return [...paid.values()];
  }, [state.earnings, item.id, item.offTasks]);
  const company = Boolean(item.scope.company);
  return (
    <div className="cmp-block">
      <span className="eyebrow">Tasks</span>
      {rows.length === 0 && <p className="cmp-sub">No task has been paid this bonus yet.</p>}
      {rows.map((r) => {
        const project = state.projects.find((p) => p.id === r.projectId);
        const total = Object.entries(r.cents).map(([cur, c]) => formatMoney(c, cur)).join(" · ");
        return (
          <CheckRow key={r.key} checked={!r.off}
                    onChange={(on) => acts.onSetTaskCounted(item.id, r.projectId, r.taskId, on)}
                    label={r.taskId ? taskLabel(project, r.taskId) : "No task"}
                    sub={company && project ? project.name : null}
                    note={r.off ? "left out" : null}
                    amount={r.off ? "" : total} />
        );
      })}
    </div>
  );
}

export default function Manage({ item, state, now, price, acts, cur, fmt, onOpenProject, onClose, startEditing = false }) {
  const [editing, setEditing] = useState(startEditing);
  const isRate = item.kind === CAMPAIGN.RATE;
  const isTarget = item.kind === CAMPAIGN.TARGET;
  const status = statusOf(item, now);
  return (
    <div className="cmp-manage" role="region" aria-label={`Manage ${item.name}`}>
      {item.own ? (
        <p className="cmp-sub">
          This bonus belongs to the project.{" "}
          <button type="button" className="linkish" onClick={() => onOpenProject(item.scope.project)}>
            Change it in the project&apos;s settings
          </button>
        </p>
      ) : editing ? (
        <EditForm item={item} cur={cur} projects={state.projects ?? []}
                  onSave={(patch) => { acts.onUpdateCampaign(item.id, patch); setEditing(false); }}
                  onCancel={() => setEditing(false)} />
      ) : (
        <div className="cmp-actions">
          <button type="button" className="btn" onClick={() => setEditing(true)}>Edit</button>
          {status === STATUS.ACTIVE && (
            <button type="button" className="btn" onClick={() => acts.onEndCampaign(item.id)}>End now</button>
          )}
          <button type="button" className="btn danger" onClick={() => { acts.onRemoveCampaign(item.id); onClose(); }}>
            Delete
          </button>
        </div>
      )}

      {isRate
        ? <BoostLists item={item} state={state} now={now} price={price} acts={acts} cur={cur} fmt={fmt} />
        : isTarget ? <TargetLists item={item} state={state} now={now} acts={acts} />
          : <TaskLists item={item} state={state} acts={acts} />}

      <p className="cmp-foot">
        {isRate
          ? "Left-out days and tasks keep their hours and their normal pay; only the bonus is taken off. New tasks are counted unless you untick them."
          : isTarget
            ? "Left-out days, tasks and projects don't count toward the target; their own pay is untouched. Its bonus is paid on the day the target is reached, and taken back if it stops being reached."
            : "Unticking a task takes its bonus away and ticking it again pays it back. The task keeps its normal pay. New tasks are counted unless you untick them."}
      </p>
    </div>
  );
}
