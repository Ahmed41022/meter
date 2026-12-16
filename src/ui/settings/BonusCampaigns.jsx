import { useState } from "react";
import { formatMoney } from "../../domain/money.js";
import { BONUS_ON, BONUS_PER, MAX_LATER, bonusName, normaliseBonus } from "../../domain/bonuses.js";
import { BASIS, BOOST, CAMPAIGN, appliesTo } from "../../domain/campaigns.js";
import { companyOf } from "../../domain/projects.js";
import { EditForm } from "../campaigns/Manage.jsx";
import TargetForm from "./TargetForm.jsx";
import HelpLabel from "../Help.jsx";
import {
  ZONES, campaignLine, campaignName, instantOf, stampOf, whenWords,
} from "./campaignWords.js";

/**
 * The bonuses a project pays on top of its prices: none to begin with, and
 * any number after, running side by side. Picked from a list of the usual
 * kinds, or set up from scratch with Custom.
 *
 * Works on the list it is given and hands back a new one through `onChange`;
 * saving it is the panel's business. On a project already saved, a campaign
 * whose days reach back past tasks it missed says how many, and
 * `onGivePast` pays it to them (`missed` counts them).
 */
const PRESETS = [
  { key: "accepted", label: "Flat amount per accepted task", per: BONUS_PER.TASK, on: BONUS_ON.ACCEPTANCE },
  { key: "hourly", label: "Extra per hour once accepted", per: BONUS_PER.HOUR, on: BONUS_ON.ACCEPTANCE },
  { key: "completed", label: "Flat amount per task handed in", per: BONUS_PER.TASK, on: BONUS_ON.COMPLETION },
  { key: "custom", label: "Custom…", custom: true },
];
// Only offered where campaigns can be kept (a saved project's settings).
const RATE_PRESET = { key: "rate", label: "Rate boost", rate: true };
const TARGET_PRESET = { key: "target", label: "Target bonus", target: true };

const day = (date) => new Date(`${date}T00:00:00Z`).toLocaleDateString(undefined, {
  timeZone: "UTC", day: "numeric", month: "short", year: "numeric",
});

const laterWords = (n) => (n === 0 ? "with the task's pay" : `${n} payday${n === 1 ? "" : "s"} after the task's`);

/** A campaign in words: "$250 for every task accepted, 1 payday after the task's." */
export const bonusWords = (bonus, currency) => {
  const amount = formatMoney(Math.round(bonus.amount * 100), currency);
  const what = bonus.per === BONUS_PER.HOUR
    ? `${amount} an hour on every task ${bonus.on === BONUS_ON.COMPLETION ? "handed in" : "accepted"}`
    : `${amount} for every task ${bonus.on === BONUS_ON.COMPLETION ? "handed in, accepted or not" : "accepted"}`;
  const when = bonus.from && bonus.until ? `, ${day(bonus.from)} to ${day(bonus.until)}`
    : bonus.from ? `, from ${day(bonus.from)}` : bonus.until ? `, until ${day(bonus.until)}` : "";
  return `${what}${when}, ${laterWords(bonus.later)}.`;
};

const blankDraft = (preset, now) => ({
  id: null, name: "", amount: "", per: preset.per ?? BONUS_PER.TASK, on: preset.on ?? BONUS_ON.ACCEPTANCE,
  later: "0", from: "", until: "", custom: !!preset.custom,
  // What a bonus is for: a task bonus (kept with the project, or for the
  // company) or a rate boost, which is always kept in the campaigns list.
  type: preset.rate ? CAMPAIGN.RATE : preset.target ? CAMPAIGN.TARGET : CAMPAIGN.TASK, applies: "project",
  mode: BOOST.REPLACE, basis: BASIS.WORKED, zone: "local", starts: stampOf(now, "local"), ends: "",
});

/** "This project" or "All <Company> projects" for a new bonus. */
const AppliesTo = ({ draft, set, company }) => (
  <label className="field">
    <span className="eyebrow">Applies to</span>
    <select className="inp" aria-label="Applies to" value={draft.applies}
            onChange={(e) => set({ applies: e.target.value })}>
      <option value="project">This project</option>
      <option value="company">All {company} projects</option>
    </select>
  </label>
);

export default function BonusCampaigns({
  bonuses = [], onChange, currency, missed = null, onGivePast = null, saved = [], onKey, newId,
  // Campaigns kept in the ledger's own list (domain/campaigns.js): all rate
  // boosts, and task bonuses for a whole company. Without `campaignActions`
  // (the create card) only the project's own bonuses are offered.
  project = null, campaigns = [], campaignActions = null, onOpenCampaigns = null, now = Date.now(), projects = [],
}) {
  const [draft, setDraft] = useState(null);
  const [picker, setPicker] = useState("");
  // The campaign being changed in place, by id.
  const [editingId, setEditingId] = useState(null);
  const set = (patch) => setDraft((d) => ({ ...d, ...patch }));
  const company = project ? companyOf(project) : null;
  const canKeep = Boolean(project && campaignActions);
  const reaching = canKeep ? campaigns.filter((c) => appliesTo(c, project)) : [];

  const isRate = draft?.type === CAMPAIGN.RATE;
  const isTarget = draft?.type === CAMPAIGN.TARGET;
  const isCampaign = Boolean(draft && !draft.id && canKeep && (isRate || draft.applies === "company"));
  const scope = draft?.applies === "company" && company ? { company } : { project: project?.id };

  const amount = Number(draft?.amount);
  const from = isRate ? instantOf(draft.starts, draft.zone) : null;
  const until = isRate && draft.ends ? instantOf(draft.ends, draft.zone) : null;
  const amountBad = draft && !(draft.amount !== "" && Number.isFinite(amount) && amount > 0);
  const problem = !draft ? null
    : amountBad ? (isRate ? "What does it pay an hour? A number above zero." : "What does it pay? A number above zero.")
      : isRate && from === null ? "When does it start?"
        : isRate && draft.ends && until === null ? "That end is not a date and time."
          : isRate && until !== null && until <= from ? "The end is before the start."
            : !isRate && draft.from && draft.until && draft.until < draft.from ? "The last day is before the first."
              : null;
  const preview = draft && !problem && !isRate ? normaliseBonus({
    id: draft.id ?? "draft", name: draft.name, amount, per: draft.per, on: draft.on,
    later: Number(draft.later), from: draft.from || null, until: draft.until || null,
  }) : null;
  const boost = draft && !problem && isRate ? {
    kind: CAMPAIGN.RATE, name: draft.name.trim() || "Rate boost", amount, mode: draft.mode, basis: draft.basis,
    currency: project?.currency ?? currency, from, until, zone: draft.zone, scope,
  } : null;
  const ready = Boolean(isRate ? boost : preview);

  const keep = () => {
    if (!ready) return;
    if (isCampaign) {
      const made = isRate ? boost : {
        kind: CAMPAIGN.TASK, name: preview.name, amount: preview.amount, per: preview.per, on: preview.on,
        later: preview.later, from: preview.from, until: preview.until, scope,
      };
      if (campaignActions.onAddCampaign(made) !== null) setDraft(null);
      return;
    }
    const kept = { ...preview, id: draft.id ?? newId() };
    onChange(draft.id ? bonuses.map((b) => (b.id === draft.id ? kept : b)) : [...bonuses, kept]);
    setDraft(null);
  };
  const pick = (key) => {
    setPicker("");
    const preset = [...PRESETS, RATE_PRESET, TARGET_PRESET].find((p) => p.key === key);
    if (preset) setDraft(blankDraft(preset, now));
  };
  // The same instants on the other clock.
  const changeZone = (zone) => {
    const at = (text) => { const t = instantOf(text, draft.zone); return t === null ? text : stampOf(t, zone); };
    set({ zone, starts: at(draft.starts), ends: draft.ends ? at(draft.ends) : "" });
  };
  const edit = (bonus) => setDraft({
    id: bonus.id, name: bonus.name, amount: String(bonus.amount), per: bonus.per, on: bonus.on,
    later: String(bonus.later), from: bonus.from ?? "", until: bonus.until ?? "", custom: true,
    type: CAMPAIGN.TASK, applies: "project",
  });
  const enter = (e) => {
    if (e.key !== "Enter") return;
    e.preventDefault();
    keep();
  };
  // Only a campaign as it is saved can be paid to the past: one being typed
  // could still change.
  const isSaved = (bonus) => saved.some((b) => JSON.stringify(b) === JSON.stringify(bonus));

  return (
    <div className="bonuses">
      <HelpLabel head label="Bonuses" style={{ marginTop: 18 }}>
        Optional. A bonus is paid on top of the task&apos;s price, for each task accepted, or each
        task handed in whatever its answer, while the bonus runs. Several can run at once. Each
        line is the task&apos;s own: a rejection cancels a bonus paid on acceptance, and leaves
        one paid on completion. Its money can arrive with the task&apos;s pay or up to {MAX_LATER}{" "}
        paydays after it. Changing or removing a bonus leaves what it already paid.
      </HelpLabel>

      {bonuses.length > 0 && (
        <div className="bonus-list">
          {bonuses.map((bonus) => {
            const count = missed && isSaved(bonus) ? missed(bonus.id) : 0;
            return (
              <div className="bonus-row" key={bonus.id}>
                <div className="bonus-what">
                  <div className="bonus-name">{bonusName(bonus)}</div>
                  <div className="bonus-sub">{bonusWords(bonus, currency)}</div>
                  {count > 0 && onGivePast && (
                    <div className="bonus-past">
                      {count} task{count === 1 ? "" : "s"} {bonus.on === BONUS_ON.COMPLETION ? "handed in" : "accepted"}{" "}
                      while it ran {count === 1 ? "doesn't" : "don't"} have it.{" "}
                      <button type="button" className="linkish" onClick={() => onGivePast(bonus.id)}>
                        Give it to {count === 1 ? "it" : "them"}
                      </button>
                    </div>
                  )}
                </div>
                <div className="bonus-acts">
                  <button type="button" className="linkbtn" onClick={() => edit(bonus)}>Edit</button>
                  <button type="button" className="linkbtn" aria-label={`Remove ${bonusName(bonus)}`}
                          onClick={() => {
                            if (draft?.id === bonus.id) setDraft(null);
                            onChange(bonuses.filter((b) => b.id !== bonus.id));
                          }}>
                    Remove
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {!draft && (
        <label className="field" style={{ marginTop: bonuses.length ? 10 : 0 }}>
          <span className="eyebrow">{bonuses.length ? "Add another" : "Add a bonus"}</span>
          <select className="inp" aria-label="Add a bonus" value={picker} onKeyDown={onKey}
                  onChange={(e) => pick(e.target.value)}>
            <option value="">{bonuses.length ? "Choose a kind…" : "No bonus"}</option>
            {(canKeep ? [...PRESETS, RATE_PRESET, TARGET_PRESET] : PRESETS).map((p) => (
              <option key={p.key} value={p.key}>{p.label}</option>
            ))}
          </select>
        </label>
      )}

      {draft && isTarget && (
        <TargetForm project={project} company={company} currency={currency} now={now}
                    onAdd={campaignActions.onAddCampaign} onCancel={() => setDraft(null)} />
      )}

      {draft && !isRate && !isTarget && (
        <div className="bonus-form">
          {!draft.id && canKeep && company && <AppliesTo draft={draft} set={set} company={company} />}
          <div className="pair">
            <label className="field">
              <span className="eyebrow">
                Amount {draft.per === BONUS_PER.HOUR ? "an hour" : "a task"} ({currency})
              </span>
              <input className="inp" type="number" min="0" step="any" autoFocus value={draft.amount}
                     aria-label="Bonus amount" onKeyDown={enter}
                     onChange={(e) => set({ amount: e.target.value })} />
            </label>
            <label className="field">
              <span className="eyebrow">Arrives</span>
              <select className="inp" aria-label="Bonus arrives" value={draft.later}
                      onChange={(e) => set({ later: e.target.value })}>
                {Array.from({ length: MAX_LATER + 1 }, (_, n) => (
                  <option key={n} value={String(n)}>
                    {n === 0 ? "With the task's pay" : `${n} payday${n === 1 ? "" : "s"} later`}
                  </option>
                ))}
              </select>
            </label>
          </div>
          {draft.custom && (
            <div className="pair">
              <label className="field">
                <span className="eyebrow">Paid for</span>
                <select className="inp" aria-label="Bonus paid for" value={draft.per}
                        onChange={(e) => set({ per: e.target.value })}>
                  <option value={BONUS_PER.TASK}>Each task</option>
                  <option value={BONUS_PER.HOUR}>Each hour of the task</option>
                </select>
              </label>
              <label className="field">
                <span className="eyebrow">Paid when</span>
                <select className="inp" aria-label="Bonus paid when" value={draft.on}
                        onChange={(e) => set({ on: e.target.value })}>
                  <option value={BONUS_ON.ACCEPTANCE}>It is accepted</option>
                  <option value={BONUS_ON.COMPLETION}>It is handed in</option>
                </select>
              </label>
            </div>
          )}
          <div className="pair">
            <label className="field">
              <span className="eyebrow">From</span>
              <input className="inp" type="date" aria-label="Bonus from" value={draft.from}
                     onChange={(e) => set({ from: e.target.value })} />
            </label>
            <label className="field">
              <span className="eyebrow">Until</span>
              <input className="inp" type="date" aria-label="Bonus until" value={draft.until}
                     onChange={(e) => set({ until: e.target.value })} />
            </label>
          </div>
          <label className="field">
            <span className="eyebrow">Name</span>
            <input className="inp" placeholder="optional, such as December campaign" value={draft.name}
                   aria-label="Bonus name" onKeyDown={enter}
                   onChange={(e) => set({ name: e.target.value })} />
          </label>
          {problem && draft.amount !== "" && <div className="hint warn" role="alert">{problem}</div>}
          {preview && <div className="hint">{bonusWords(preview, currency)}</div>}
          {isCampaign && (
            <div className="hint">
              A bonus for all {company} projects is saved the moment you add it, not with Save changes.
            </div>
          )}
          <div className="controls">
            <button type="button" className="btn primary" disabled={!preview} onClick={keep}>
              {draft.id ? "Keep changes" : isCampaign ? "Add campaign" : "Add bonus"}
            </button>
            <button type="button" className="btn ghost" onClick={() => setDraft(null)}>Cancel</button>
          </div>
        </div>
      )}

      {draft && isRate && (
        <div className="bonus-form">
          {company && <AppliesTo draft={draft} set={set} company={company} />}
          {/* Platforms announce both: a rate for the time worked during the
              offer, or for the tasks handed in during it. */}
          <label className="field">
            <span className="eyebrow">Counts</span>
            <select className="inp" aria-label="Boost counts" value={draft.basis}
                    onChange={(e) => set({ basis: e.target.value })}>
              <option value={BASIS.WORKED}>Hours worked while it runs</option>
              <option value={BASIS.SUBMITTED}>Tasks handed in while it runs</option>
            </select>
          </label>
          {draft.basis === BASIS.SUBMITTED && (
            <div className="hint">Every hour of a task handed in while it runs gets the boost, whenever it was worked. Until it is handed in, a task shows what it would earn if handed in now; if the boost ends first, it is back to its normal rate.</div>
          )}
          <div className="pair">
            <label className="field">
              <span className="eyebrow">Rate</span>
              <select className="inp" aria-label="Boost rate mode" value={draft.mode}
                      onChange={(e) => set({ mode: e.target.value })}>
                <option value={BOOST.REPLACE}>Replace with</option>
                <option value={BOOST.ADD}>Add per hour</option>
              </select>
            </label>
            <label className="field">
              <span className="eyebrow">
                {draft.mode === BOOST.ADD ? "Extra" : "New rate"} per hour ({project?.currency ?? currency})
              </span>
              <input className="inp" type="number" min="0" step="any" autoFocus value={draft.amount}
                     aria-label="Boost amount" onKeyDown={enter}
                     onChange={(e) => set({ amount: e.target.value })} />
            </label>
          </div>
          <div className="pair">
            <label className="field">
              <span className="eyebrow">Starts</span>
              <input className="inp" type="datetime-local" aria-label="Boost starts" value={draft.starts}
                     onChange={(e) => set({ starts: e.target.value })} />
            </label>
            <label className="field">
              <span className="eyebrow">Ends (optional)</span>
              <input className="inp" type="datetime-local" aria-label="Boost ends" value={draft.ends}
                     onChange={(e) => set({ ends: e.target.value })} />
            </label>
          </div>
          <label className="field">
            <span className="eyebrow">Times are in</span>
            <select className="inp" aria-label="Boost time zone" value={draft.zone}
                    onChange={(e) => changeZone(e.target.value)}>
              {ZONES.map(([id, label]) => <option key={id} value={id}>{label}</option>)}
            </select>
          </label>
          <label className="field">
            <span className="eyebrow">Name</span>
            <input className="inp" placeholder="optional, defaults to Rate boost" value={draft.name}
                   aria-label="Boost name" onKeyDown={enter}
                   onChange={(e) => set({ name: e.target.value })} />
          </label>
          {problem && draft.amount !== "" && <div className="hint warn" role="alert">{problem}</div>}
          {boost && (
            <div className="hint" aria-live="polite">
              {campaignLine({ ...boost, offDays: [] }, boost.currency)}.
              {boost.until !== null && ` Ends ${whenWords(boost.until).replace(/ (\d\d:\d\d)$/, " at $1")} your time.`}
              {" "}It pays for the hours worked inside it; a sitting that crosses the start or end is split there.
            </div>
          )}
          <div className="hint">
            A rate boost is saved the moment you add it, not with Save changes.
          </div>
          <div className="controls">
            <button type="button" className="btn primary" disabled={!boost} onClick={keep}>Add campaign</button>
            <button type="button" className="btn ghost" onClick={() => setDraft(null)}>Cancel</button>
          </div>
        </div>
      )}

      {canKeep && (reaching.length > 0 || onOpenCampaigns) && (
        <div className="camp-list">
          {reaching.length > 0 && <div className="eyebrow" style={{ marginTop: 16 }}>Campaigns for this project</div>}
          {reaching.map((c) => editingId === c.id ? (
            <EditForm key={c.id} item={c} cur={c.currency ?? project.currency}
                      projects={projects.length ? projects : [project]}
                      onSave={(patch) => { campaignActions.onUpdateCampaign(c.id, patch); setEditingId(null); }}
                      onCancel={() => setEditingId(null)} />
          ) : (
            <div className="camp-row" key={c.id}>
              <div className="bonus-what">
                <div className="bonus-name">{campaignName(c)}</div>
                <div className="bonus-sub">{campaignLine(c, project.currency)}</div>
              </div>
              <div className="bonus-acts">
                <button type="button" className="linkbtn" aria-label={`Edit ${campaignName(c)}`}
                        onClick={() => setEditingId(c.id)}>
                  Edit
                </button>
                <button type="button" className="linkbtn" aria-label={`Delete ${campaignName(c)}`}
                        onClick={() => campaignActions.onRemoveCampaign(c.id)}>
                  Delete
                </button>
              </div>
            </div>
          ))}
          {onOpenCampaigns && (
            <button type="button" className="linkbtn" onClick={onOpenCampaigns}>Manage in Campaigns</button>
          )}
        </div>
      )}
    </div>
  );
}
