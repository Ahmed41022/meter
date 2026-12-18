import { useState } from "react";
import { CHECK, checkReasons } from "../../domain/checks.js";
import { formatMoney } from "../../domain/money.js";
import { STATUS, projectSplit } from "../../domain/payHistory.js";
import { byPayday } from "../../domain/payout.js";
import { clockFor, defaultReceivedOn, nextPaydayAfter } from "../../domain/payouts.js";
import { payDay, toCents } from "../PaymentAnswer.jsx";
import { shortPayday } from "./checkWords.js";

const same = (row, client) => row.client === client;

/** A forecast row or an answered history row, as one shape the form reads. */
const fromForecast = (row, late) => ({
  key: row.key, row, scheduled: row.scheduled ?? row.date, date: row.date, currency: row.currency,
  cents: row.cents, late, answered: false,
  norm: { ...row, lines: row.tasks ?? [] },
});
const fromHistory = (row) => {
  const cents = row.expectedCents + (row.earlierCents ?? 0) + (row.paidLinesCents ?? 0);
  return {
    key: row.key, row: row, scheduled: row.scheduled, date: row.date, currency: row.currency,
    cents, late: false, answered: true, norm: { ...row, cents },
  };
};

/**
 * Checking one company: what arrived, or the total it showed, against what
 * Meter expects for the paydays picked. An arrived check answers those
 * paydays as it saves; a shown figure only records the comparison.
 */
export default function CheckForm({ company, pay, history, ledger, projects, now, onSave, onCancel }) {
  const { client } = company;
  const ahead = [
    ...byPayday(pay.overdue.filter((r) => same(r, client))).map((r) => fromForecast(r, true)),
    ...byPayday(pay.due.filter((r) => same(r, client))).map((r) => fromForecast(r, false)),
  ];
  const answered = history
    .filter((r) => same(r, client) && !r.inferred && (r.status === STATUS.PAID || r.status === STATUS.CANCELLED))
    .slice(0, 4).map(fromHistory);
  const [kind, setKind] = useState(ahead.length > 0 ? CHECK.ARRIVED : CHECK.SHOWN);
  const [sel, setSel] = useState(null);
  const [amount, setAmount] = useState("");
  const [note, setNote] = useState("");
  const [gap, setGap] = useState("owed");
  const [arrivedOn, setArrivedOn] = useState(null);

  if (ahead.length === 0 && answered.length === 0) {
    return (
      <div className="chk-form">
        <p className="hint" style={{ margin: 0 }}>Nothing from {company.company} is waiting to be paid.</p>
        <div className="payact"><button type="button" className="btn ghost" onClick={onCancel}>Cancel</button></div>
      </div>
    );
  }

  const candidates = kind === CHECK.ARRIVED ? ahead
    : [...ahead, ...answered.filter((a) => !ahead.some((c) => c.scheduled === a.scheduled && c.currency === a.currency))];
  const sorted = [...candidates].sort((a, b) => (a.scheduled < b.scheduled ? -1 : a.scheduled > b.scheduled ? 1 : 0));
  const fallback = ahead.find((c) => c.late) ?? ahead[0];
  const wanted = sel ?? (fallback ? [fallback.key] : []);
  const picked = sorted.filter((c) => wanted.includes(c.key));
  const currency = picked[0]?.currency ?? null;
  const toggle = (c) => {
    const keep = picked.filter((p) => p.currency === c.currency).map((p) => p.key);
    setSel(keep.includes(c.key) ? keep.filter((k) => k !== c.key) : [...keep, c.key]);
  };

  const meter = picked.reduce((n, c) => n + c.cents, 0);
  const their = toCents(amount);
  const diff = their === null ? null : their - meter;
  const arrived = kind === CHECK.ARRIVED;
  const money = (c) => formatMoney(c, currency);
  const normRows = picked.map((c) => c.norm);
  const names = new Map((projects ?? []).filter((p) => !p.deletedAt).map((p) => [p.id, p.name]));
  const split = currency ? projectSplit(normRows, names)[currency] ?? [] : [];
  const reasons = diff !== null && diff !== 0 ? checkReasons(ledger, normRows, pay, now) : [];
  // The rest of a short payment is expected on the first payday after the
  // last one checked: paid early, the next payday from now can be that one.
  const latest = picked.reduce((d, c) => (c.date > d ? c.date : d), "");
  const nextOf = (at) => (picked[0] ? nextPaydayAfter({ companies: ledger.companies }, picked[0].row, latest, at) : null);
  const next = nextOf(now);
  const short = arrived && diff !== null && diff < 0;
  // The day the money came, on the company's clock: the last payday picked
  // when that has passed, otherwise today, until another is picked.
  const today = picked[0] ? clockFor({ companies: ledger.companies }, picked[0].row, now).today : null;
  const on = arrivedOn ?? defaultReceivedOn(today, latest) ?? "";
  const badDay = arrived && (!/^\d{4}-\d{2}-\d{2}$/.test(on) || (today && on > today));
  const valid = picked.length > 0 && their !== null && !badDay;

  const save = () => {
    if (!valid) return;
    const at = Date.now();
    onSave({
      company: company.company, currency, kind,
      rows: picked.map((c) => (arrived ? c.row : c.norm)),
      theirCents: their, meterCents: meter, gapAs: short ? gap : null,
      note: note.trim() || null, nextPayday: nextOf(at), ...(arrived ? { receivedOn: on } : {}),
    });
  };
  const them = arrived ? "Arrived" : `${company.company} shows`;
  const verdict = diff === null ? null : diff === 0 ? "Matches"
    : `Off by ${money(Math.abs(diff))}`;
  const which = diff === null || diff === 0 ? null
    : arrived ? (diff < 0 ? "They paid less" : "They paid more")
      : `${company.company} shows ${diff < 0 ? "less" : "more"}`;

  return (
    <div className="chk-form" role="group" aria-label={`Check ${company.company}`}>
      <div className="segmented chk-kind" role="tablist" aria-label="Check kind">
        {[[CHECK.ARRIVED, "Money that arrived"], [CHECK.SHOWN, "Their total"]].map(([k, text]) => (
          <button key={k} type="button" role="tab" aria-selected={kind === k}
                  className={"seg" + (kind === k ? " on" : "")} onClick={() => setKind(k)}>{text}</button>
        ))}
      </div>
      <div className="chk-paydays" role="group" aria-label="Paydays to check">
        {sorted.map((c) => (
          <button key={c.key} type="button" className={"chk-chip" + (picked.includes(c) ? " on" : "")}
                  aria-pressed={picked.includes(c)} data-scheduled={c.scheduled} onClick={() => toggle(c)}>
            {shortPayday(c.date)} · {formatMoney(c.cents, c.currency)}
          </button>
        ))}
        {sorted.length === 0 && <p className="hint" style={{ margin: 0 }}>Nothing is waiting to be paid. Try their total before paying.</p>}
      </div>
      <label className="field">
        <span className="eyebrow">{arrived ? `Money that arrived (${currency ?? "…"})` : `Their total (${currency ?? "…"})`}</span>
        <input className="inp" type="number" step="any" min="0" value={amount} inputMode="decimal"
               aria-label="Check amount" onChange={(e) => setAmount(e.target.value)} />
      </label>
      {arrived && (
        <label className="field">
          <span className="eyebrow">Arrived on</span>
          <input className="inp" type="date" value={on} max={today ?? undefined}
                 aria-label="Arrived on" onChange={(e) => setArrivedOn(e.target.value)} />
          {badDay && <span className="hint warn" role="alert">Pick the day it came: today or earlier.</span>}
        </label>
      )}
      <label className="field">
        <span className="eyebrow">Note (optional)</span>
        <input className="inp" type="text" value={note} placeholder="from the weekly email"
               aria-label="Check note" onChange={(e) => setNote(e.target.value)} />
      </label>
      {currency && their !== null && (
        <div className="chk-result" role="status">
          <div className={"chk-verdict " + (diff === 0 ? "chk-ok" : diff < 0 ? "chk-short" : "chk-over")}>
            {verdict}{which ? ` · ${which}` : ""}
          </div>
          <div className="chk-figs">
            <div><span className="eyebrow">{them}</span><b>{money(their)}</b></div>
            <div><span className="eyebrow">Meter expects</span><b>{money(meter)}</b></div>
          </div>
        </div>
      )}
      {currency && split.length > 0 && (
        <div className="chk-split" role="group" aria-label="Meter's figure, by project">
          <span className="eyebrow">{"Meter\u2019s figure, by project"}</span>
          {split.map((p) => (
            <div className="payline" key={p.projectId ?? p.name}>
              <span className="payline-name">{p.name || "No project"}</span>
              <span className="payline-amt">{money(p.cents)}</span>
            </div>
          ))}
        </div>
      )}
      {reasons.length > 0 && (
        <div className="chk-why" role="group" aria-label="What could explain it">
          <span className="eyebrow">What could explain it</span>
          <ul>{reasons.map((r) => <li key={r.kind}>{r.words}</li>)}</ul>
        </div>
      )}
      {short && (
        <div className="chk-gap" role="group" aria-label="What the rest is">
          <button type="button" className={"btn " + (gap === "owed" ? "primary" : "ghost")}
                  aria-pressed={gap === "owed"} onClick={() => setGap("owed")}>
            Still owed{next ? `: the rest is expected on ${payDay(next)}` : ""}
          </button>
          <button type="button" className={"btn " + (gap === "final" ? "primary" : "ghost")}
                  aria-pressed={gap === "final"} onClick={() => setGap("final")}>
            Final: the rest won&rsquo;t come
          </button>
        </div>
      )}
      <div className="payact">
        <button type="button" className="btn primary" disabled={!valid} onClick={save}>Save check</button>
        <button type="button" className="btn ghost" onClick={onCancel}>Cancel</button>
      </div>
    </div>
  );
}
