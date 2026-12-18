import {
  addCheck, allocateArrived, CHECK, deleteCheck, editCheckNote, restoreCheck,
} from "../../domain/checks.js";
import { formatMoney } from "../../domain/money.js";
import { answerPayouts, largestProject, payoutKey, restorePayment, snapshotPayment } from "../../domain/payouts.js";
import { splitAnswer } from "../../domain/payout.js";
import { uid } from "./shared.js";

/**
 * What the screens do to pay checks (domain/checks.js): record one, with the
 * payday answers an arrived one implies as the same single change, delete one
 * with Undo, and change a note.
 */
export function checkActions({ commit, flash, stateRef }) {
  /** One row's answer with the row's own figures, as the payday notice builds it. */
  const answerFor = (row, fields) => ({
    client: row.company, currency: row.currency, scheduled: row.scheduled,
    expectedCents: row.cents, projectId: largestProject(row), ...fields,
  });

  return {
    /**
     * `rows` are the chosen payday rows of one company and currency (several
     * paydays allowed). Returns the new check's id, or null if refused.
     */
    saveCheck: ({ company, currency, kind, rows, theirCents, meterCents, gapAs = null, note = null, nextPayday = null, receivedOn = null }) => {
      const now = Date.now();
      const id = uid();
      const paydays = [...new Set((rows ?? []).flatMap((r) => (r.parts ?? [r]).map((x) => x.scheduled ?? x.date)))];
      const fields = { id, client: company, currency, kind, paydays, theirCents, meterCents, gapAs, note, at: now, receivedOn };
      const before = stateRef.current;
      if (addCheck(before, fields, now, uid) === before) return null;

      if (kind !== CHECK.ARRIVED) {
        commit((s) => addCheck(s, fields, now, uid));
        flash("Check saved.", "Undo", () => commit((s) => deleteCheck(s, id, Date.now())));
        return id;
      }

      // The payday answers, one per payment (a row of several payments is split
      // among them as the notice does), with what each was before for the Undo.
      const answers = allocateArrived(rows, theirCents, gapAs, nextPayday)
        .flatMap(({ row, fields: own }) => splitAnswer(row, own)
          // Money that came is filed under the day it came; a cancellation brings none.
          .map(([part, f]) => answerFor(part, receivedOn && f.outcome !== "cancelled" ? { ...f, receivedOn } : f)));
      const keyOf = (a) => payoutKey(a.client, a.currency, a.scheduled);
      const snaps = answers.map((a) => snapshotPayment(before, a));
      commit((s) => addCheck(answerPayouts(s, answers, now, uid), fields, now, uid));
      flash(`Checked: ${formatMoney(theirCents, currency)} arrived.`, "Undo", () => commit((s) => {
        const at = Date.now();
        const back = answers.reduce((acc, a, i) => restorePayment(acc, keyOf(a), snaps[i], at), s);
        return deleteCheck(back, id, at);
      }));
      return id;
    },
    deleteCheck: (id) => {
      commit((s) => deleteCheck(s, id, Date.now()));
      flash("Check deleted.", "Undo", () => commit((s) => restoreCheck(s, id, Date.now())));
    },
    editCheckNote: (id, note) => commit((s) => editCheckNote(s, id, note, Date.now())),
  };
}
