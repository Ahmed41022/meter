import { useState } from "react";
import { formatMoney } from "../../domain/money.js";
import { companyOverview } from "../../domain/payHistory.js";
import CurrencySwitch from "../CurrencySwitch.jsx";
import { useApproxTotals } from "./Totals.jsx";

const plural = (n, one, many = `${one}s`) => `${n} ${n === 1 ? one : many}`;

/** What a company's answered paydays came to against what was expected, in words. */
export const runningWords = (run, cur) => {
  if (!run || run.paydays === 0) return "No paydays answered yet";
  const counts = [run.short > 0 && `${plural(run.short, "payday")} short`, run.over > 0 && `${run.over} over`]
    .filter(Boolean).join(", ");
  if (run.short === 0 && run.over === 0) return "Paid as expected";
  const only = run.short === 0 || run.over === 0;
  if (run.cents === 0) return `Paid as expected overall (${counts})`;
  const how = `${formatMoney(Math.abs(run.cents), cur)} ${run.cents < 0 ? "less" : "more"} than expected`;
  return only
    ? `Paid ${how} across ${plural(run.short + run.over, "payday")}`
    : `Paid ${how} overall (${counts})`;
};

/** received / still owed / short as one thin bar; widths are shares of the three. */
function Bar({ t }) {
  const short = t.cancelled;
  const parts = [["got", t.received], ["owed", t.outstanding], ["short", short]].filter(([, c]) => c > 0);
  return (
    <div className="cos-bar" role="img"
         aria-label={`Received ${t.received / 100}, still owed ${t.outstanding / 100}, short ${short / 100}`}>
      {parts.map(([k, c]) => <span key={k} className={`cos-seg cos-${k}`} style={{ flexGrow: c }} />)}
    </div>
  );
}

function Card({ co, open, onToggle, onStatement, extra, tag }) {
  const codes = Object.keys(co.totals).sort();
  return (
    <div className="cos-card" data-company={co.client}>
      <div className={"cos-head" + (open ? " on" : "")} role="button" tabIndex={0} aria-expanded={open}
           onKeyDown={(e) => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); onToggle(); } }}
           onClick={onToggle}>
        <div className="cos-top">
          <div>
            <div className="cos-name">{co.company || "No company"}</div>
            <div className="cos-sub">{plural(co.projectCount, "project")}</div>
          </div>
          {tag && <span className="cos-tag">{tag}</span>}
        </div>
        {codes.map((cur) => {
          const t = co.totals[cur];
          return (
            <div className="cos-cur" key={cur} data-currency={cur}>
              <div className="cos-total">
                <span className="cos-total-amt" data-metric="expected">{formatMoney(t.expected, cur)}</span>
                <span className="cos-sub">expected in this period{codes.length > 1 ? ` · ${cur}` : ""}</span>
              </div>
              <Bar t={t} />
              <div className="cos-sub" data-metric="split">
                Received {formatMoney(t.received, cur)} · owed {formatMoney(t.outstanding, cur)}
              </div>
              <div className="cos-diff" data-metric="running">{runningWords(co.running[cur], cur)}</div>
            </div>
          );
        })}
      </div>
      {open && (
        <div className="cos-more">
          {Object.keys(co.projects).sort().map((cur) => (
            <div className="cos-projects" key={cur} role="group" aria-label={`Projects in ${cur}`}>
              {co.projects[cur].map((p) => (
                <div className="payline" key={p.projectId} data-project={p.projectId}>
                  <span className="payline-name">{p.name || "No project"}</span>
                  <span className="payline-amt">{formatMoney(p.cents, cur)}</span>
                </div>
              ))}
            </div>
          ))}
          {co.projectCount === 0 && <p className="hint" style={{ margin: 0 }}>No lines behind these paydays.</p>}
          <div className="cos-actions">
            <button type="button" className="btn ghost" onClick={() => onStatement(co.client)}>Statement</button>
          </div>
          {/* Where checks go: whatever the caller renders for this company. */}
          {extra}
        </div>
      )}
    </div>
  );
}

/**
 * Every company side by side over the period: the whole, then a card each with
 * what it is expected to pay, what came, what is owed and how its answered
 * paydays compared with what was expected. Tapping a card opens its projects.
 * `renderCompanyExtra(company)` and `companyTag(company)` are for the caller
 * to add to an opened card and to its corner.
 */
export default function Companies({
  history, pay, range, label, projects, onStatement, renderCompanyExtra, companyTag,
}) {
  const [open, setOpen] = useState(() => new Set());
  const ov = companyOverview(history, pay, range, projects);
  const { rows, display } = useApproxTotals(ov.totals);
  const codes = Object.keys(ov.totals).sort();
  const toggle = (k) => setOpen((cur) => {
    const next = new Set(cur);
    if (!next.delete(k)) next.add(k);
    return next;
  });
  if (ov.companyCount === 0) {
    return <p className="hint print-hide" role="status">Nothing from any company in this period.</p>;
  }
  const shown = ["received", "expected", "outstanding"];
  return (
    <div className="print-hide cos">
      <div className="cos-card cos-all" role="group" aria-label="All companies">
        <div className="cos-top">
          <div>
            <div className="cos-name">All companies · {label}</div>
            <div className="cos-sub" data-metric="across">
              Earned across {plural(ov.projectCount, "project")} at {plural(ov.companyCount, "company", "companies")}
            </div>
          </div>
          <CurrencySwitch display={display} />
        </div>
        {rows ? (
          <dl className="cos-figs">
            {rows.filter((r) => shown.includes(r.key)).map((r) => (
              <div key={r.key} className="stmt-fig" title={r.note || undefined}>
                <dt>{r.label}</dt><dd data-metric={r.key}>{r.text}</dd>
              </div>
            ))}
          </dl>
        ) : codes.map((cur) => (
          <dl className="cos-figs" key={cur} aria-label={`Totals in ${cur}`}>
            {[["received", "Received"], ["expected", "Expected"], ["outstanding", "Still owed"]].map(([k, l]) => (
              <div key={k} className="stmt-fig">
                <dt>{l}{codes.length > 1 ? ` · ${cur}` : ""}</dt>
                <dd data-metric={k}>{formatMoney(ov.totals[cur][k], cur)}</dd>
              </div>
            ))}
          </dl>
        ))}
      </div>
      {ov.companies.map((co) => (
        <Card key={co.client} co={co} open={open.has(co.client)} onToggle={() => toggle(co.client)}
              onStatement={onStatement} extra={renderCompanyExtra?.(co) ?? null} tag={companyTag?.(co) ?? null} />
      ))}
    </div>
  );
}
