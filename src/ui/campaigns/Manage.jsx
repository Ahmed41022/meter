import { useMemo, useState } from "react";
import { formatMoney } from "../../domain/money.js";
import { CAMPAIGN, STATUS, boostBreakdown, localDay, statusOf, taskKey } from "../../domain/campaigns.js";
import { dayText, hoursText } from "../../domain/campaignView.js";
import { taskLabel } from "../../domain/tasks.js";
import { CheckRow } from "./parts.jsx";

/**
 * A campaign opened up: its terms to edit, end or delete, and what is counted
 * in it, to untick. Left-out days, tasks and projects keep their hours and
 * their ordinary pay; only the bonus is taken off.
 */

const pad = (n) => String(n).padStart(2, "0");
const toInput = (at) => { const d = new Date(at); return `${localDay(at)}T${pad(d.getHours())}:${pad(d.getMinutes())}`; };

function EditForm({ item, cur, onSave, onCancel }) {
  const isRate = item.kind === CAMPAIGN.RATE;
  const [name, setName] = useState(item.name);
  const [amount, setAmount] = useState(String(item.amount));
  const [end, setEnd] = useState(isRate ? (item.until === null ? "" : toInput(item.until)) : item.until ?? "");
  const value = Number(amount);
  const until = !end ? null : isRate ? new Date(end).getTime() : end;
  const problem = !(amount !== "" && Number.isFinite(value) && value > 0) ? "What does it pay? A number above zero."
    : isRate && until !== null && !(until > item.from) ? "The end is before the start."
      : !isRate && until && item.from && until < item.from ? "The last day is before the first."
        : null;
  const save = (e) => {
    e.preventDefault();
    if (!problem) onSave({ name: name.trim(), amount: value, until });
  };
  return (
    <form className="cmp-edit" onSubmit={save}>
      <label className="cmp-field">Name
        <input value={name} onChange={(e) => setName(e.target.value)} placeholder="Campaign name" />
      </label>
      <label className="cmp-field">{isRate ? `Amount per hour (${cur})` : `Amount (${cur})`}
        <input type="number" step="any" min="0" value={amount} onChange={(e) => setAmount(e.target.value)} />
      </label>
      <label className="cmp-field">{isRate ? "Ends (your time, empty for no end)" : "Last day (empty for no end)"}
        <input type={isRate ? "datetime-local" : "date"} value={end} onChange={(e) => setEnd(e.target.value)} />
      </label>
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

export default function Manage({ item, state, now, price, acts, cur, fmt, onOpenProject, onClose }) {
  const [editing, setEditing] = useState(false);
  const isRate = item.kind === CAMPAIGN.RATE;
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
        <EditForm item={item} cur={cur}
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
        : <TaskLists item={item} state={state} acts={acts} />}

      <p className="cmp-foot">
        {isRate
          ? "Left-out days and tasks keep their hours and their normal pay; only the bonus is taken off. New tasks are counted unless you untick them."
          : "Unticking a task takes its bonus away and ticking it again pays it back. The task keeps its normal pay. New tasks are counted unless you untick them."}
      </p>
    </div>
  );
}
