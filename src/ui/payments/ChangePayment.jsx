import { createContext, useContext } from "react";
import { answerReceipts, answersByPayment, clockFor, payoutKey } from "../../domain/payouts.js";
import { findCompany, normalisePeriod } from "../../domain/payPeriod.js";
import PaymentAnswer from "../PaymentAnswer.jsx";

/**
 * Changing what was said about a payday after the fact, from its row in the
 * history: how much came, the day it came, or that it did not all come after
 * all. Provided by the Payments tab; a history without it is read-only.
 *
 * `{ ledger, now, onChange(row, fields) }`, `onChange` returning false when
 * the change could not be saved.
 */
export const ChangeContext = createContext(null);

/** Rows that stand for an answer somebody gave, and so can be changed: not a
 *  payday nobody answered, nor lines paid one by one, nor one still to come. */
const ANSWERED = new Set(["paid", "cancelled", "partial", "part"]);

/** The live answer a history row stands for, or null. */
export const answerOf = (ledger, row) => (ANSWERED.has(row.status) && !row.inferred
  ? answersByPayment(ledger).get(payoutKey(row.client, row.currency, row.scheduled)) ?? null : null);

/** Whether this row has a Change button: there is a way to change it, and an answer to change. */
export const useCanChange = (row) => {
  const ctx = useContext(ChangeContext);
  return Boolean(ctx && answerOf(ctx.ledger, row));
};

/**
 * The payday form, filled in with the answer as it stands: what came in all,
 * the last day it came, and for one partly paid, the day the rest is due.
 * Saving replaces the answer, whatever it was.
 */
export default function ChangePayment({ row, onDone }) {
  const ctx = useContext(ChangeContext);
  const answer = ctx ? answerOf(ctx.ledger, row) : null;
  if (!answer) return null;
  const rule = normalisePeriod(findCompany(ctx.ledger, answer.client)?.payPeriod);
  const clock = clockFor(ctx.ledger, { company: answer.client }, ctx.now);
  const receipts = answerReceipts(answer, rule);
  const expected = answer.expectedCents ?? row.expectedCents + (row.earlierCents ?? 0);
  const came = answer.receivedCents ?? (answer.outcome === "paid" ? expected : 0);
  // The day it came: the last one recorded, or the payday for an answer from
  // before days were kept.
  const lastDay = receipts.at(-1)?.on ?? (answer.scheduled < clock.today ? answer.scheduled : clock.today);
  const start = answer.outcome === "partial" ? "partial" : answer.outcome === "cancelled" ? "cancelled" : "paid";
  return (
    <div className="hist-change" role="group" aria-label="Change this payment">
      <PaymentAnswer
        row={{ cents: expected, currency: answer.currency, date: answer.scheduled }}
        clock={clock} choices={["paid", "partial", "cancelled"]} start={start} saveLabel="Save change"
        initial={{
          amount: String((answer.outcome === "paid" ? came : expected) / 100),
          soFar: String((answer.outcome === "partial" ? came : 0) / 100),
          date: answer.movedTo && answer.movedTo >= clock.today ? answer.movedTo : clock.next,
          on: lastDay,
        }}
        onSave={(fields) => { if (ctx.onChange(row, fields) !== false) onDone(); }}
        onCancel={onDone}
      />
    </div>
  );
}
