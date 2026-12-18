import { useState } from "react";
import { formatMoney } from "../../domain/money.js";
import ChangePayment, { useCanChange } from "./ChangePayment.jsx";
import { LineName } from "../dashboard/PayLines.jsx";
import { payDay } from "../PaymentAnswer.jsx";
import { STATUS_WORD, differenceWords, earlierWords, figuresOf, shownCents } from "./words.js";

/**
 * One payday of one company in the history: who, what became of it, what was
 * expected, what came and the difference, and, opened, the lines it is made
 * of. Answering is the Upcoming list's job; an answered payday opened here has
 * a Change button, where the Payments tab provides one. A line paid one by one
 * is marked as such and looks the same whether its day was recorded or worked
 * out, because from the owner's side the payday rules gave it that day. A
 * payday still to come is the same row, read-only, with what is expected.
 */
export default function HistoryRow({ row, open, onToggle, showCompany = true }) {
  // What was said about it can be changed, from the opened row.
  const canChange = useCanChange(row);
  const [changing, setChanging] = useState(false);
  const { expected, received } = figuresOf(row);
  const money = (c) => formatMoney(c, row.currency);
  const diff = row.status === "paid" ? differenceWords(row.differenceCents, row.currency) : "";
  const movedFrom = row.moved && row.scheduled !== row.date ? payDay(row.scheduled) : "";
  // Money is on the day it came, which need not be its payday.
  const forPayday = !row.moved && row.scheduled && row.scheduled !== row.date ? payDay(row.scheduled) : "";
  const part = row.status === "part";
  const earlier = earlierWords(row, payDay);
  const rest = row.status === "partial" && row.earlierCents > 0;
  const empty = row.lines.length === 0 && row.paidLines.length === 0;
  // Lines from two or more projects go under their project, largest first.
  const all = [...row.lines.map((t) => ({ t, paid: false })), ...row.paidLines.map((t) => ({ t, paid: true }))];
  const byProject = new Map();
  for (const item of all) {
    const id = item.t.projectId ?? `name:${item.t.project ?? ""}`;
    if (!byProject.has(id)) byProject.set(id, { id, name: item.t.project ?? "", cents: 0, count: 0, lines: [] });
    const g = byProject.get(id);
    g.cents += Number.isFinite(item.t.cents) ? item.t.cents : 0;
    g.count += 1;
    g.lines.push(item);
  }
  const groups = byProject.size >= 2 ? [...byProject.values()].sort((a, b) => b.cents - a.cents) : null;
  const renderLine = ({ t, paid }, i) => (paid ? (
    <div className="payline paid" key={`${t.key}|${i}`}>
      <LineName t={t} />
      {!t.worked && <span className="payline-tag">paid line by line</span>}
      <span className="payline-amt">{money(t.cents)}</span>
    </div>
  ) : (
    <div className="payline" key={t.key}>
      <LineName t={t} />
      <span className="payline-amt">{money(t.cents)}</span>
    </div>
  ));
  return (
    <div className="hist-row" data-status={row.status}>
      <div className={"trow clickable" + (open ? " on" : "")} role="button" tabIndex={0}
           aria-expanded={open}
           onKeyDown={(e) => { if (e.key === "Enter" || e.key === " ") onToggle(); }}
           onClick={onToggle}>
        <div>
          <div className="trow-label">
            {showCompany && <span className="hist-co">{row.company || "No company"}</span>}
            <span className={`stat stat-${row.status}`}>{STATUS_WORD[row.status]}</span>
          </div>
          <div className="trow-sub">
            {part ? (
              <span>Part of the {payDay(row.scheduled)} payday{row.restOn !== row.date ? ` · the rest is on ${payDay(row.restOn)}` : ""}</span>
            ) : rest ? (
              <><span>{earlier}</span>{" · "}<span>{money(Math.max(0, expected - received))} still owed</span></>
            ) : (
              <>
                <span>Expected {money(expected + (row.earlierCents ?? 0))}</span>
                {earlier && <>{" · "}<span>{earlier}</span></>}
                {/* Nothing has come of a payday that has not happened yet. */}
                {row.status !== "coming" && <>{" · "}<span>Received {money(received)}{earlier ? " this day" : ""}</span></>}
              </>
            )}
            {diff && <>{" · "}<span className="hist-diff">{diff}</span></>}
            {movedFrom && <>{" · "}<span>moved from {movedFrom}</span></>}
            {forPayday && !part && <>{" · "}<span>for the {forPayday} payday</span></>}
          </div>
        </div>
        <span className="trow-amt">{money(shownCents(row))}</span>
      </div>
      {open && (
        <div className="paylist">
          {groups ? groups.map((g) => (
            <div className="payproj" key={g.id} data-project={g.id}>
              <div className="payproj-head">
                <span className="payproj-name">{g.name || "No project"}</span>
                <span className="payproj-sum">{money(g.cents)} · {g.count} {g.count === 1 ? "line" : "lines"}</span>
              </div>
              {g.lines.map(renderLine)}
            </div>
          )) : all.map(renderLine)}
          {empty && part && (
            <p className="hint" style={{ margin: 0 }}>
              Its lines are with the rest of the payment, on {payDay(row.restOn)}.
            </p>
          )}
          {empty && !part && (
            <p className="hint" style={{ margin: 0 }}>
              No lines are left behind this payment: its work was removed after it was answered.
            </p>
          )}
          {canChange && !changing && (
            <div className="payact">
              <button type="button" className="btn ghost" onClick={() => setChanging(true)}>Change</button>
            </div>
          )}
          {canChange && changing && <ChangePayment row={row} onDone={() => setChanging(false)} />}
        </div>
      )}
    </div>
  );
}
