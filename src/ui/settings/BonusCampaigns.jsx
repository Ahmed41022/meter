import { useState } from "react";
import { formatMoney } from "../../domain/money.js";
import { BONUS_ON, BONUS_PER, MAX_LATER, bonusName, normaliseBonus } from "../../domain/bonuses.js";
import HelpLabel from "../Help.jsx";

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

const blankDraft = (preset) => ({
  id: null, name: "", amount: "", per: preset.per ?? BONUS_PER.TASK, on: preset.on ?? BONUS_ON.ACCEPTANCE,
  later: "0", from: "", until: "", custom: !!preset.custom,
});

export default function BonusCampaigns({
  bonuses = [], onChange, currency, missed = null, onGivePast = null, saved = [], onKey, newId,
}) {
  const [draft, setDraft] = useState(null);
  const [picker, setPicker] = useState("");
  const set = (patch) => setDraft((d) => ({ ...d, ...patch }));

  const amount = Number(draft?.amount);
  const problem = !draft ? null
    : !(draft.amount !== "" && Number.isFinite(amount) && amount > 0) ? "What does it pay? A number above zero."
      : draft.from && draft.until && draft.until < draft.from ? "The last day is before the first."
        : null;
  const preview = draft && !problem ? normaliseBonus({
    id: draft.id ?? "draft", name: draft.name, amount, per: draft.per, on: draft.on,
    later: Number(draft.later), from: draft.from || null, until: draft.until || null,
  }) : null;

  const keep = () => {
    if (!preview) return;
    const kept = { ...preview, id: draft.id ?? newId() };
    onChange(draft.id ? bonuses.map((b) => (b.id === draft.id ? kept : b)) : [...bonuses, kept]);
    setDraft(null);
  };
  const pick = (key) => {
    setPicker("");
    const preset = PRESETS.find((p) => p.key === key);
    if (preset) setDraft(blankDraft(preset));
  };
  const edit = (bonus) => setDraft({
    id: bonus.id, name: bonus.name, amount: String(bonus.amount), per: bonus.per, on: bonus.on,
    later: String(bonus.later), from: bonus.from ?? "", until: bonus.until ?? "", custom: true,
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
            {PRESETS.map((p) => <option key={p.key} value={p.key}>{p.label}</option>)}
          </select>
        </label>
      )}

      {draft && (
        <div className="bonus-form">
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
          <div className="controls">
            <button type="button" className="btn primary" disabled={!preview} onClick={keep}>
              {draft.id ? "Keep changes" : "Add bonus"}
            </button>
            <button type="button" className="btn ghost" onClick={() => setDraft(null)}>Cancel</button>
          </div>
        </div>
      )}
    </div>
  );
}
