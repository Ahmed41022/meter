import { formatMoney } from "../../domain/money.js";
import { SETTING, saveSetting } from "../../storage/settings.js";
import { clockFor } from "../../domain/payouts.js";
import { byPayday } from "../../domain/payout.js";
import { dayKey } from "../../domain/objectives.js";
import PaymentAnswer, { payDay } from "../PaymentAnswer.jsx";

/**
 * The prompt for the oldest payday that has passed with no answer. It is shown
 * on every tab, so it lives with the other App-level banners rather than in the
 * Payments tab that owns the one-time question about past paydays.
 */
export default function PaydayNotice({ pay, state, now, answerPayment, setLaterDay }) {
  // Payments of one client's on the same day are asked about together.
  const [row] = byPayday(pay.overdue);
  return (
    <div className="banner" role="status">
      <span className="eyebrow">A payday has passed</span>
      <p>
        {row.company}&apos;s payday on {payDay(row.date)}
        {" "}({formatMoney(row.cents, row.currency)}) has passed.
        What happened?
      </p>
      <PaymentAnswer key={row.key} row={row}
                     clock={clockFor(state, row, now)}
                     choices={["paid", "partial", "cancelled"]} dismissLabel="Later"
                     onSave={(fields) => answerPayment(row, fields)}
                     onCancel={() => {
                       saveSetting(SETTING.PAYOUT_LATER, dayKey(now));
                       setLaterDay(dayKey(now));
                     }} />
    </div>
  );
}
