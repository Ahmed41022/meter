import { RESULT, checkResult, checkSummary, checkWords, checksOf } from "../../domain/checks.js";
import { formatMoney } from "../../domain/money.js";

/** "Tue 15 Dec", on the UTC calendar a payday is named on. */
export const shortPayday = (date) => new Date(`${date}T00:00:00Z`).toLocaleDateString(undefined, {
  timeZone: "UTC", weekday: "short", day: "numeric", month: "short",
});
/** "16 Dec", the day an instant falls on for this device. */
export const shortDate = (at) => new Date(at).toLocaleDateString(undefined, { day: "numeric", month: "short" });

/** The class a result is shown in. */
export const resultClass = (status) =>
  status === RESULT.MATCHED ? "chk-ok" : status === RESULT.SHORT ? "chk-short" : "chk-over";

/** A company's latest check as a tag: text and class. */
export const latestTag = (checks) => {
  const last = checkSummary(checks).last;
  return last
    ? { text: checkWords(last), cls: resultClass(checkResult(last).status) }
    : { text: "Never checked", cls: "chk-none" };
};

/** "Last check 16 Dec · matched · 8 checks, 7 matched", or null with none. */
export const summaryLine = (checks) => {
  const s = checkSummary(checks);
  if (!s.last) return null;
  const word = checkWords(s.last);
  const count = `${s.count} ${s.count === 1 ? "check" : "checks"}, ${s.matched} matched`;
  return `Last check ${shortDate(s.last.at)} · ${word.charAt(0).toLowerCase()}${word.slice(1)} · ${count}`;
};

/** How a gap reads, for a check or an answered payday. */
export const gapWords = (diffCents, currency) => {
  if (diffCents === 0) return { text: "Matched", cls: "chk-ok" };
  const money = formatMoney(Math.abs(diffCents), currency);
  return diffCents < 0 ? { text: `${money} short`, cls: "chk-short" } : { text: `${money} over`, cls: "chk-over" };
};

export { checksOf };
