import { useState } from "react";
import { checkResult } from "../../domain/checks.js";
import { formatMoney } from "../../domain/money.js";
import { STATUS } from "../../domain/payHistory.js";
import { gapWords, resultClass, shortDate, shortPayday } from "./checkWords.js";

const SHOWN = 8;

/**
 * One company's checks and its other answered paydays, newest first. Paydays
 * a check answered are not repeated: the check stands for them.
 */
export default function CheckHistory({ checks, paydays, onDelete }) {
  const [all, setAll] = useState(false);
  const covered = new Set(checks.filter((c) => c.kind === "arrived")
    .flatMap((c) => c.paydays.map((d) => `${c.currency}|${d}`)));
  const items = [
    ...checks.map((c) => ({ id: c.id, time: c.at ?? 0, check: c })),
    ...paydays.filter((r) => !covered.has(`${r.currency}|${r.scheduled}`)).map((r) => ({
      id: r.key, time: r.answeredAt ?? Date.parse(`${r.scheduled}T00:00:00Z`), payday: r,
    })),
  ].sort((a, b) => b.time - a.time);
  if (items.length === 0) return null;
  const list = all ? items : items.slice(0, SHOWN);
  return (
    <div className="chk-hist" role="list" aria-label="Check history">
      {list.map((it) => it.check ? (
        <CheckItem key={it.id} check={it.check} onDelete={onDelete} />
      ) : (
        <PaydayItem key={it.id} row={it.payday} />
      ))}
      {!all && items.length > SHOWN && (
        <button type="button" className="btn ghost chk-more" onClick={() => setAll(true)}>
          Show all {items.length}
        </button>
      )}
    </div>
  );
}

const when = (check) => (check.paydays.length === 1
  ? shortPayday(check.paydays[0]) : `${check.paydays.length} paydays, ${shortPayday(check.paydays[0])} on`);

function CheckItem({ check, onDelete }) {
  const r = checkResult(check);
  const gap = gapWords(r.diffCents, check.currency);
  const money = (c) => formatMoney(c, check.currency);
  const label = `${shortDate(check.at)}, ${money(check.theirCents)}`;
  return (
    <div className="chk-item" role="listitem" data-kind={check.kind}>
      <div className="chk-line">
        <span className="chk-when">{when(check)}</span>
        <span className={"chk-tag " + resultClass(r.status)}>{gap.text}</span>
      </div>
      <div className="chk-fig">
        {check.kind === "arrived" ? "Arrived" : "They showed"} {money(check.theirCents)} · Meter {money(check.meterCents)}
      </div>
      <div className="chk-sub">
        {check.receivedOn ? `Arrived ${shortPayday(check.receivedOn)} · checked ${shortDate(check.at)}` : `Checked ${shortDate(check.at)}`}
        {check.gapAs === "owed" && r.diffCents < 0 ? " · rest still owed" : ""}
        {check.gapAs === "final" && r.diffCents < 0 ? " · final" : ""}
      </div>
      {check.note && <div className="chk-note">{check.note}</div>}
      <button type="button" className="btn ghost chk-del" aria-label={`Delete check ${label}`}
              onClick={() => onDelete(check.id)}>Delete</button>
    </div>
  );
}

function PaydayItem({ row }) {
  const money = (c) => formatMoney(c, row.currency);
  const gap = gapWords(row.differenceCents ?? 0, row.currency);
  return (
    <div className="chk-item" role="listitem" data-kind="payday">
      <div className="chk-line">
        <span className="chk-when">Payday {shortPayday(row.scheduled)} · answered</span>
        <span className={"chk-tag " + gap.cls}>{row.status === STATUS.CANCELLED && row.receivedCents === 0 ? "Cancelled" : gap.text}</span>
      </div>
      <div className="chk-fig">
        Received {money(row.receivedCents + (row.earlierCents ?? 0))} of {money(row.expectedCents + (row.earlierCents ?? 0))}
      </div>
    </div>
  );
}
