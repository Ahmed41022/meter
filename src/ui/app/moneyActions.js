import {
  EARNING, PAY, addEarning, removeEarning, restoreEarning, setEarningKind, setEarningTasks,
  setPayState, setPayStateMany,
} from "../../domain/earnings.js";
import { formatMoney } from "../../domain/money.js";
import {
  OUTCOME, answerPayout, answerPayouts, answersByPayment, largestProject, payoutKey, restorePayment, snapshotPayment,
} from "../../domain/payouts.js";
import { fold } from "../../domain/projects.js";
import { splitAnswer } from "../../domain/payout.js";
import { lineRefs, linesDifference, markLines, readMarks, writeMarks } from "../../domain/paylines.js";
import { payDay } from "../PaymentAnswer.jsx";
import { uid } from "./shared.js";

/**
 * What the project page does to money: recording what a piece earned, adding
 * and removing earnings, marking them paid, and a reward across a batch.
 */
export function moneyActions({ commit, flash, stateRef, project }) {
  return {
    onSettle: (sessionId, lines) => commit((s) => lines.reduce(
      // Pending, not paid. The work is submitted; whether it is
      // accepted is somebody else's decision and days away.
      (acc, line) => addEarning(acc, project, {
        cents: line.cents, kind: EARNING.PIECE, units: line.units,
        taskIds: line.taskId ? [line.taskId] : [], sessionId, status: PAY.PENDING,
      }, Date.now(), uid()),
      s,
    )),
    onAddEarning: (entry) =>
      commit((s) => addEarning(s, project, entry, Date.now(), uid())),
    onRemoveEarning: (id) => {
      commit((s) => removeEarning(s, id, Date.now()));
      flash("Removed.", "Undo", () => commit((s) => restoreEarning(s, id)));
    },
    onSetPayState: (id, status) => commit((s) => setPayState(s, id, status)),
    onSetEarningTasks: (id, taskIds) => commit((s) => setEarningTasks(s, id, taskIds)),
    onSetEarningKind: (id, kind) => commit((s) => setEarningKind(s, id, kind)),
    onSetPayStateMany: (ids, status) => {
      if (!ids.length) return;
      const snapshot = stateRef.current;
      commit((s) => setPayStateMany(s, ids, status));
      flash(`${ids.length} marked ${status === PAY.PAID ? "paid" : status}.`, "Undo",
            () => commit(() => snapshot));
    },
    /* One payment for the whole batch — "finish fifty and we pay you
       X". It names every task without giving any of them a share:
       splitting it would invent a per-task price nobody quoted. */
    onRewardTasks: (taskIds, { cents, note }) => {
      const snapshot = stateRef.current;
      commit((s) => addEarning(s, project, {
        cents, kind: EARNING.BONUS, units: taskIds.length, taskIds,
        status: PAY.PENDING, note,
      }, Date.now(), uid()));
      flash(`Reward recorded across ${taskIds.length} tasks.`, "Undo",
            () => commit(() => snapshot));
    },
  };
}

/**
 * Answering paydays, from the notice and from the Overview. Kept apart from
 * the project page's money handlers because they act on payments across every
 * project, not on one.
 */
export function paymentActions({ commit, flash, stateRef }) {
  /**
   * Records what was said about one or many payments, as ONE change, with an
   * Undo that is itself an edit: a payment that had an answer before gets that
   * answer back, and one that had none has the new one tombstoned. Putting an
   * old copy of the list back instead would drop records without a stamp, and
   * the next sync would bring them back from the other device.
   */
  const recordAnswers = (answers, message) => {
    const keyOf = (a) => payoutKey(a.client, a.currency, a.scheduled);
    // What each payment's answer, and the adjustment it wrote, were before.
    const before = answers.map((a) => snapshotPayment(stateRef.current, a));
    commit((s) => answerPayouts(s, answers, Date.now(), uid));
    flash(message, "Undo", () => commit((s) => {
      const at = Date.now();
      return answers.reduce((acc, a, i) => restorePayment(acc, keyOf(a), before[i], at), s);
    }));
  };
  /** One row's answer, with the row's own figures: what it said was coming,
   *  and the project a difference is booked to. */
  const answerFor = (row, fields) => ({
    client: row.company, currency: row.currency, scheduled: row.scheduled,
    expectedCents: row.cents, projectId: largestProject(row), ...fields,
  });
  const answerPayment = (row, fields) => {
    const money = (c) => formatMoney(c, row.currency);
    const message = fields.outcome === OUTCOME.CANCELLED ? `Cancelled. ${money(row.cents)} off your earnings.`
      : fields.outcome === OUTCOME.PARTIAL && !fields.receivedNow ? `Moved to ${payDay(fields.movedTo)}.`
      : fields.outcome === OUTCOME.PARTIAL ? `Received ${money(fields.receivedNow)}. The rest is on ${payDay(fields.movedTo)}.`
        : fields.receivedNow !== undefined && fields.receivedNow !== row.cents
          ? `Recorded ${money(fields.receivedNow)} received.` : "Marked as paid.";
    // A row of several payments answers for each of them, as one change.
    recordAnswers(splitAnswer(row, fields).map(([part, own]) => answerFor(part, own)), message);
  };
  const answerPayments = (rows, outcome, movedTo, message) =>
    recordAnswers(rows.flatMap((row) => row.parts ?? [row]).map((row) => answerFor(row, { outcome, movedTo })), message);

  /**
   * Some lines of a payment, not the whole of it: marked paid, `{ received:
   * true, receivedCents }` with what came for them (left out, exactly what
   * they list), or moved to a day of their own, `{ payday }`. The Undo writes
   * the marks back as they were, as an edit, and takes back the difference. A move onto a day this client's
   * payment was already answered for is refused, because the lines would join
   * that answered payment and vanish with it; false says it was refused.
   */
  const markPaymentLines = (row, lines, change) => {
    if (change.payday) {
      const there = answersByPayment(stateRef.current).get(payoutKey(row.company, row.currency, change.payday));
      if (there) {
        flash(`The ${payDay(change.payday)} payment is already answered. Pick another day.`);
        return false;
      }
    }
    const before = readMarks(stateRef.current, lineRefs(lines));
    // Marked paid, a line is stamped with its row's scheduled payday: the one
    // it was part of however the row has since been moved, and the one the
    // payment history files it under. On a row of several payments, each
    // line's own.
    const stamped = (of) => (change.received ? { ...change, on: of.scheduled ?? of.date } : change);
    const parts = row.parts ?? [row];
    const partOf = (line) => parts.find((p) => p.key === line.of) ?? row;
    // What came for them, said when it was not what they list: the difference
    // is booked to the project most of them are on, on the payday the first
    // of them was part of.
    const listed = lines.reduce((total, line) => total + line.cents, 0);
    const extra = change.received && Number.isFinite(change.receivedCents) ? change.receivedCents - listed : 0;
    const projectId = extra ? largestProject({ tasks: lines }) : null;
    const project = projectId ? (stateRef.current.projects ?? []).find((p) => p.id === projectId && !p.deletedAt) : null;
    if (extra && !project) {
      flash("These lines are on no project to book the difference to.");
      return false;
    }
    const money = (c) => formatMoney(c, row.currency);
    const on = stamped(partOf(lines[0])).on;
    const adjustmentId = extra ? uid() : null;
    commit((s) => {
      const next = parts.reduce((acc, part) => {
        const mine = lines.filter((line) => partOf(line) === part);
        return mine.length ? markLines(acc, mine, stamped(part)) : acc;
      }, s);
      return extra ? linesDifference(next, project, {
        cents: extra, currency: row.currency, on, at: Date.now(),
        note: `Received ${money(change.receivedCents)} for lines listed at ${money(listed)} · ${row.company}, ${payDay(on)}`,
      }, adjustmentId) : next;
    });
    const what = lines.length === 1 ? "1 line" : `${lines.length} lines`;
    const said = !change.received ? `${what} moved to ${payDay(change.payday)}.`
      : extra ? `${what} marked as paid: ${money(change.receivedCents)} received, ${money(Math.abs(extra))} ${extra > 0 ? "more" : "less"} than listed.`
        : `${what} marked as paid.`;
    flash(said, "Undo", () => commit((s) => {
      const back = writeMarks(s, before);
      return adjustmentId ? removeEarning(back, adjustmentId, Date.now()) : back;
    }));
    return true;
  };

  /**
   * A payday already answered, said again from its row in the history: all
   * that came, the day it came, or that it is not all paid after all. It
   * replaces the answer and the adjustment it wrote, with an Undo that puts
   * both back. A difference is booked to the project most of its lines are on;
   * failing lines, the project its old difference was on, or any of the
   * company's. False, with a word why, when it could not be saved.
   */
  const changePayment = (row, fields) => {
    const state = stateRef.current;
    const answer = answersByPayment(state).get(payoutKey(row.client, row.currency, row.scheduled));
    if (!answer) return false;
    const live = (state.projects ?? []).filter((p) => !p.deletedAt);
    const adjusted = answer.adjustmentId ? (state.earnings ?? []).find((e) => e.id === answer.adjustmentId) : null;
    const projectId = largestProject({ tasks: [...(row.lines ?? []), ...(row.paidLines ?? [])] })
      ?? adjusted?.projectId ?? live.find((p) => fold(p.company ?? "") === fold(answer.client))?.id ?? null;
    const change = {
      client: answer.client, currency: answer.currency, scheduled: answer.scheduled,
      expectedCents: answer.expectedCents, projectId, ...fields, replace: true,
    };
    const now = Date.now();
    if (answerPayout(state, change, now, uid) === state) {
      flash("That change could not be saved. Check the amount and the days.");
      return false;
    }
    const before = snapshotPayment(state, answer);
    const key = payoutKey(answer.client, answer.currency, answer.scheduled);
    commit((s) => answerPayout(s, change, now, uid));
    flash("Payment changed.", "Undo", () => commit((s) => restorePayment(s, key, before, Date.now())));
    return true;
  };

  return { answerPayment, answerPayments, markPaymentLines, changePayment };
}
