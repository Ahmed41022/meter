/**
 * What is coming in, and when.
 *
 * Built from two facts the ledger already holds: when a task was handed in or
 * answered, and the company's schedule. Nothing here is stored — a forecast
 * that was written down would be wrong the moment a schedule changed, and it
 * would be wrong silently.
 *
 * Which moment puts a task's money in a run depends on how its project pays,
 * and it carries the hours and the task's own reward together.
 *
 *   Paid once accepted: the ANSWER. A payout run covers the tasks accepted
 *   during a period, so a task handed in on the Sunday and accepted on the
 *   Wednesday missed the period that shut on the Monday, and rides the next
 *   run. The day it was handed in decides nothing about its own payday.
 *
 *   Paid as worked: the HAND-IN. There is no answer to wait for: the work is
 *   paid in the run for the period it was handed in, answered or not, and a
 *   rejection later takes it off the list along with the money.
 *
 * So the panel reports two different things:
 *
 *   DUE      work with a date: answered, where the project pays once
 *            accepted; handed in, where it pays as worked. As close to a
 *            promise as this app is willing to make.
 *   WAITING  work handed in on a project paid once accepted, hours and reward
 *            together, because both turn on the same decision and splitting
 *            them put half a task's money under a confident date and half
 *            under none. It carries the EARLIEST day it could arrive rather
 *            than no date at all: an answer cannot come before now, so the
 *            period we are in is the soonest it could make, and "not before
 *            Friday" is worth more than silence.
 *
 * A reward shared across several tasks is one payment, and is paid in the run
 * for the period its LAST task got there: the latest acceptance where the
 * project pays once accepted, the latest hand-in where it pays as worked.
 * Until the rest have all got there it waits, like unreviewed work. Rejected
 * tasks are left out of that reckoning.
 *
 * Money naming no task at all — a bonus for being around, a referral, a
 * correction — is dated by when it was ADDED: it rides the next payday after
 * that moment, as a task handed in then would. It has no task whose answer
 * could move it, so nothing else is asked. A person can say otherwise, with a
 * payday of their own choosing, and a payday is always a DATE ("2026-11-25"),
 * never "the next run": two code paths computing the same vague word is how
 * a picker once put two different choices on one day. Money marked received
 * has already landed and is not forecast; a task's own money and a shared
 * reward honour both of those too, so a bonus moved to another payday is on
 * that payday whether or not it names a task. Where a company has no
 * schedule there is nothing to date, and none of this applies: the money
 * simply counts in the earnings.
 *
 * Rejected work appears nowhere. It earns nothing, so there is nothing to
 * date — and a cancelled reward is not coming either.
 *
 * A deduction is money too, in the other direction. A negative earning, usually
 * an adjustment ("the first hour paid $100, not $135"), is a line of its own
 * on the payday its positive money would be on, with a negative amount, and
 * the payday's figure is the NET. A forecast that listed only what comes in
 * showed more than would land. A payday whose lines net to nothing or less is
 * built here like any other, but `upcomingPay` does not list it as a payment,
 * because nothing comes; the history keeps it, with its lines, once it has
 * passed (payHistory.js). What an answer wrote as its own adjustment is the
 * difference that answer already accounts for and is received, so it is never
 * a line: counting it again would double it.
 *
 * A payday is a DATE on the client's own clock, carried as one all the way to
 * the screen, and it has passed once that clock has moved past it; read on
 * this device's clock it can land on the day before. Rows are one per client,
 * day and currency, a client being its folded name, so "Northwind" and
 * "northwind" are the one payment they are.
 *
 * Each row carries what makes it up — its tasks, and any shared reward — so a
 * figure can be opened and accounted for rather than taken on trust. A task's
 * money is spread over a line for each KIND of it: what the clock earned, what
 * it was paid per accepted item, its bonuses, its adjustments. A bonus is a
 * different thing from an hour, and "where did that $40 come from" is the
 * question an opened row is there to answer. The split is only how the same
 * figure is shown: lines add up to the row's cents exactly, and nothing about
 * when the money arrives depends on it.
 *
 * A payment is a row, and what the owner has said about one is kept in
 * `payouts` (see payouts.js): that it was paid, which takes it off the list, or
 * that it moved to another date. A dated row whose day has passed with no word
 * is OVERDUE and listed as such, rather than dropped to look like it arrived.
 * Money still waiting on a review has no date to be late for, and a waiting
 * row whose floor has passed is left out as it always was.
 *
 * A single LINE can be marked too, on the record it is made of (paylines.js):
 * an earning's `received` and `payday`, as above, and for a task's hours the
 * task's own `hoursReceived` and `hoursPayday`. Hours moved that way leave the
 * task's other money on the task's payday. So that marking can find its
 * records, a task's line names the earnings it adds up (`earningIds`), and a
 * shared reward or task-less line the one it is (`earningId`).
 */
import { isBilled, sessionCents } from "./sessions.js";
import { fold, isOffClock } from "./projects.js";
import { tasksFor } from "./tasks.js";
import { pricer } from "./terms.js";
import { liveCampaigns } from "./campaigns.js";
import { TASK, taskState } from "./taskState.js";
import {
  COMPLETION_PART, EARNING, isCancelled, isPending, partOf, paysOnAcceptance, tasksOf,
} from "./earnings.js";
import { OUTCOME, answersByPayment, livePayouts, payoutKey } from "./payouts.js";
import { dayOnClock, isDay, payHistoryFor, payPeriodFor, paydayOn, paydayThrough } from "./payPeriod.js";
import { shiftPayday } from "./bonuses.js";

/** What the clock earned under one task, at whatever rate each sitting is
 *  valued at, time over a limit at its share. Idle time is left out, as it
 *  is from every earnings figure, and so is work a rejection cancelled —
 *  there is no payday for money that is never coming. */
const hourlyCents = (byTask, project, taskId, now, campaigns = []) => {
  const mine = byTask.get(`${project.id}|${taskId}`) ?? [];
  const price = pricer([project], mine, campaigns);
  return mine
    .filter((s) => isBilled(s) && !isCancelled(s))
    .reduce((total, s) => total + sessionCents(s, -Infinity, Infinity, now, price), 0);
};

/**
 * Sums into a keyed bucket, so several tasks landing on one payday read as
 * one payment — which is what the platform will actually send.
 *
 * A task's money is added up by kind before it gets here and arrives as one
 * line per kind and currency, so however many records it is written on, a
 * kind is one line and the task is still one task.
 */
const into = (map, key, seed) => {
  if (!map.has(key)) map.set(key, { ...seed, key, cents: 0, tasks: [] });
  return map.get(key);
};

/** Where a task's own lines sit among themselves: the clock first, then the
 *  kinds of earning in the order Earnings lists them, anything else last. */
const PARTS = ["hours", COMPLETION_PART, EARNING.PIECE, EARNING.BONUS, EARNING.ADJUSTMENT];
const partRank = (part) => {
  const at = PARTS.indexOf(part);
  return at === -1 ? PARTS.length : at;
};

/**
 * The buckets as the panel reads them.
 *
 * Inside a row, a task's lines stay TOGETHER, and the groups run biggest
 * first — a task by everything it is owed, a shared reward by its own amount.
 * Sorting every line by its own size would scatter one task's hours and
 * bonus between other tasks' lines, and the point of opening a row is to read
 * a task's money as one thing. Within a task the order is fixed, hours then
 * item, bonus, adjustment, so the same task reads the same way every time.
 *
 * The key is prefixed with which list it came from, because a dated row and a
 * not-before row can agree on company, day and currency — which is the common
 * case, not a corner one — and anything keying off it would then treat the
 * two as the same row.
 *
 * `items` counts tasks and `rewards` the shared rewards beside them: a reward
 * covering six tasks is one payment, and counting it as a task, or as six,
 * would misreport what the row is made of. A task with three kinds of money
 * is three lines and one item. Money named for no task is `extras`, a count
 * of its own, because it is neither.
 */
const rows = (map, kind) => [...map.values()]
  .map((row) => {
    const group = (line) => (line.kind === "task" ? `task:${line.taskId}` : line.key);
    const worth = new Map();
    for (const line of row.tasks) worth.set(group(line), (worth.get(group(line)) ?? 0) + line.cents);
    return {
      ...row,
      key: `${kind}|${row.key}`,
      items: new Set(row.tasks.filter((line) => line.kind === "task").map((line) => line.taskId)).size,
      rewards: row.tasks.filter((line) => line.kind === "reward").length,
      extras: row.tasks.filter((line) => line.kind === "extra").length,
      tasks: [...row.tasks].sort((a, b) =>
        worth.get(group(b)) - worth.get(group(a))
        || (group(a) < group(b) ? -1 : group(a) > group(b) ? 1 : 0)
        || partRank(a.part) - partRank(b.part)),
    };
  })
  .sort((a, b) => a.at - b.at || a.company.localeCompare(b.company));

/**
 * When a task got as far as its money waits for, or null while it has not:
 * accepted, where the project pays once accepted; handed in, where it pays as
 * worked. An accepted task was handed in too, whether or not it was ever
 * marked so — answering stamps the hand-in where there was none.
 */
const reachedAt = (project, task) => {
  const status = taskState(task);
  if (paysOnAcceptance(project)) {
    return status === TASK.ACCEPTED && Number.isFinite(task.stateAt) ? task.stateAt : null;
  }
  return (status === TASK.SUBMITTED || status === TASK.ACCEPTED)
    && Number.isFinite(task.submittedAt) ? task.submittedAt : null;
};

/** Money that moves a payday's figure either way. Zero says nothing and makes
 *  no line; a deduction is as much a line as a payment. */
const moves = (cents) => Number.isFinite(cents) && cents !== 0;

/** A stored day, or null: the field is absent on everything written before
 *  it existed, and absent means "not recorded". */
const dayOrNull = (value) => (isDay(value) ? value : null);

/**
 * The forecast's rows, before any answer is applied: the one place a payday is
 * worked out, shared by `upcomingPay` and the history (payHistory.js) so the
 * two can never date the same money differently.
 *
 * With `settled` false, the money still to come: lines marked received are left
 * out, as they always were. With `settled` true, the opposite set and nothing
 * else: ONLY the lines somebody marked paid one by one, dated exactly as they
 * would have been had they not been, which is how the history knows which
 * payday they belonged to. Those lines carry `receivedOn`, the day recorded when
 * they were marked, or null where none was (a line marked before dates were
 * kept). Money an answer wrote as its own adjustment is received too, but it
 * is the answer's difference and not a line anybody paid, so it is not one.
 */
export const forecastRows = (state, now, settled = false) => {
  const due = new Map();
  const waiting = new Map();
  /*
   * Live sittings by project and task, gathered in one pass. Now that a past
   * payday is listed as overdue rather than skipped, every task in the ledger
   * is priced on every call, and searching the whole session list once per
   * task made that a pause of most of a second on a ledger a few years deep.
   */
  const byTask = new Map();
  const adjustments = settled
    ? new Set(livePayouts(state).map((p) => p.adjustmentId).filter(Boolean)) : null;
  for (const s of state.sessions ?? []) {
    if (s.deletedAt) continue;
    const key = `${s.projectId}|${s.taskId}`;
    if (!byTask.has(key)) byTask.set(key, []);
    byTask.get(key).push(s);
  }
  // Lines naming one task, by that task; lines naming several, by project;
  // lines with a date of their own, or naming nothing, by project too. The
  // number of tasks a line names is what tells a task's own reward from one
  // shared across a batch, and the two are dated differently.
  const sole = new Map();
  const shared = new Map();
  const loose = new Map();
  const file = (map, key, earning) => {
    if (!map.has(key)) map.set(key, []);
    map.get(key).push(earning);
  };
  for (const earning of state.earnings ?? []) {
    if (earning.deletedAt || isCancelled(earning) || (earning.received === true) !== settled) continue;
    if (settled && adjustments.has(earning.id)) continue;
    const named = tasksOf(earning);
    if (named.length === 0) {
      if (moves(earning.cents)) file(loose, earning.projectId, earning);
    } else if (named.length === 1) {
      // Moved to a payday by hand, it leaves its task and stands on its own.
      if (!isDay(earning.payday)) file(sole, named[0], earning);
      else if (moves(earning.cents)) file(loose, earning.projectId, earning);
    } else {
      file(shared, earning.projectId, earning);
    }
  }

  /*
   * One client however its name was typed. The schedule is already found by
   * the folded name — "Northwind" and "northwind " share one payday — so rows
   * keyed by the spelling split one payment into two lines on the same day.
   * Rows are keyed by the folded name and show the first spelling met.
   */
  const spelling = new Map();
  // Each client's rule and today on its clock, for dating the answers below.
  const clocks = new Map();

  for (const project of state.projects ?? []) {
    if (project.deletedAt || isOffClock(project)) continue;
    const rule = payPeriodFor(state, project);
    if (!rule) continue;
    // Schedules this client used to have: a payday that had passed under one
    // of them when it was replaced stays where it was (payPeriod.js).
    const history = payHistoryFor(state, project);
    const paydayFor = (r, at) => paydayThrough(history, r, at);
    const named = (project.company ?? "").trim();
    const client = fold(named);
    if (!spelling.has(client)) spelling.set(client, named);
    const company = spelling.get(client);
    const currency = project.currency;
    // Today on the client's clock, which is the one its paydays are named on.
    // This device's clock disagrees for hours either side of midnight.
    const today = dayOnClock(rule, now);
    clocks.set(client, { rule, today });

    const byAnswer = paysOnAcceptance(project);
    for (const task of tasksFor(project)) {
      const status = taskState(task);
      if (status === null) continue;
      /*
       * A rejected task's money is not coming, all but what it earned by
       * being handed in (bonuses.js): that lands on the payday its answer
       * would have paid on, as an acceptance's would.
       */
      const rejected = status === TASK.CANCELLED;
      const mine = (sole.get(task.id) ?? []).filter((e) => !rejected || e.onCompletion === true);
      if (rejected && mine.length === 0) continue;
      const pendingReview = byAnswer && status === TASK.SUBMITTED;

      /*
       * Where the project pays once accepted, the payday is the one for the
       * period the ANSWER fell in.
       *
       * Not the period the work was handed in during, which is the mistake
       * that rule replaced. A task submitted on the Sunday and accepted on the
       * Wednesday missed its own period: that period shut on the Monday, and
       * the run it pays belongs to the batch that was already closed. Dating
       * it from submission put the money on a payday that had been and gone,
       * so it dropped off this panel as though it had already arrived.
       *
       * Nobody has answered a submitted task yet, so there is no such period
       * to find. The earliest one there could be is the period we are in now,
       * which makes its payday a floor — the soonest the money could land,
       * never a date it is expected on.
       *
       * Where it pays as worked, nothing waits on an answer: the period the
       * work was HANDED IN pays it, accepted or not yet answered alike. An
       * answer to a task never marked submitted stamps the hand-in, so the
       * answer itself only stands in where a ledger somehow lacks one.
       */
      const handedIn = Number.isFinite(task.submittedAt) ? task.submittedAt : task.stateAt;
      const anchor = pendingReview ? now : byAnswer ? task.stateAt : handedIn;
      const pay = paydayFor(rule, anchor);
      if (pay === null) continue;

      /*
       * What this task is owed, by currency and then by kind, because a reward
       * recorded in one currency cannot be added to hours in another. Hours
       * and reward together in the row's figure: under a single per-accepted
       * payment they are one piece of money that happens to be written down in
       * two places, and they land on the same day for the same reason. Kept
       * apart as lines, because an hour and a bonus are not the same thing.
       *
       * A deduction is a line like any other, on the same payday as the money
       * it belongs with, so the payday's figure is what will actually land.
       * Only a line that nets to nothing is left out: "+$3 and -$3" says
       * nothing a $0.00 line would not only clutter.
       */
      const owed = new Map();
      // Settled lines are kept apart by the day they were marked on, so that
      // one line never claims two dates; for money still to come that is
      // always null and the key is the part alone.
      const add = (when, cur, part, cents, earningId, receivedOn = null) => {
        if (when === null || !moves(cents)) return;
        const at = `${when.date}|${cur}`;
        if (!owed.has(at)) owed.set(at, { when, cur, parts: new Map() });
        const parts = owed.get(at).parts;
        const pk = `${part}|${receivedOn ?? ""}`;
        if (!parts.has(pk)) parts.set(pk, { part, receivedOn, cents: 0, earningIds: [] });
        const line = parts.get(pk);
        line.cents += cents;
        if (earningId) line.earningIds.push(earningId);
      };
      /*
       * The hours as one line of their own may have been marked (paylines.js):
       * already paid, which leaves them off, or moved to a day of their own,
       * which dates them there and leaves the rest of the task where it was.
       */
      if (!rejected && (task.hoursReceived === true) === settled) {
        const hoursPay = isDay(task.hoursPayday) ? paydayOn(rule, task.hoursPayday) : pay;
        add(hoursPay, currency, "hours", hourlyCents(byTask, project, task.id, now, liveCampaigns(state)), null,
            dayOrNull(task.hoursReceivedOn));
      }
      // Only lines naming this task alone. A reward shared across many tasks
      // is not this one's to date, and is dated on its own below.
      for (const earning of mine) {
        // A campaign's money can land paydays behind the task's own.
        add(earning.later > 0 ? shiftPayday(rule, pay, anchor, earning.later) : pay, earning.currency, partOf(earning), earning.cents, earning.id,
            dayOrNull(earning.receivedOn));
      }

      for (const { when, cur, parts } of owed.values()) {
        // Work under review has a floor, not a date; one moved to a day that
        // has since gone is left out, as a waiting floor that passed always was.
        if (pendingReview && when.date < today) continue;
        // Added up by kind, so a bonus and a deduction of the same size in
        // one kind can cancel; a kind that did leaves no line, and no row.
        const lines = [...parts.values()].filter((l) => l.cents !== 0);
        if (lines.length === 0) continue;
        const row = into(pendingReview ? waiting : due, `${client}|${when.date}|${cur}`,
                         { client, company, at: when.at, date: when.date, currency: cur });
        for (const { part, receivedOn, cents, earningIds } of lines) {
          row.cents += cents;
          row.tasks.push({
            key: `task:${task.id}:${part}`, kind: "task", part,
            taskId: task.id, label: task.label, project: project.name, projectId: project.id,
            cents, status, ...(earningIds.length ? { earningIds } : {}),
            ...(settled ? { receivedOn } : {}),
          });
        }
      }
    }

    /*
     * A reward shared across several tasks: "finish six and we pay you X".
     *
     * It is paid in the run for the period its LAST task got there — the
     * latest acceptance where the project pays once accepted, the latest
     * hand-in where it pays as worked — because that is when it was earned.
     * A rejected task is left out of the reckoning: it will never get there,
     * and the reward is still owed for the rest. Until every other task has
     * got there it has no date, only the same floor as work under review.
     * Ids naming no task this project still has are left out the same way.
     * A cancelled reward is not coming at all, and was dropped above. A
     * negative one, a deduction shared across a batch, is dated the same way
     * and comes off that payday.
     */
    for (const earning of shared.get(project.id) ?? []) {
      if (!moves(earning.cents)) continue;
      const counted = tasksOf(earning)
        .map((id) => tasksFor(project).find((t) => t.id === id))
        .filter((task) => task && taskState(task) !== TASK.CANCELLED);
      if (counted.length === 0) continue;
      const times = counted.map((task) => reachedAt(project, task));
      // A payday chosen by hand settles the date, and with it the question of
      // whether the tasks have all got there. Only a pending reward still waits.
      const chosen = isDay(earning.payday);
      const earned = chosen ? !isPending(earning) : times.every((t) => t !== null);
      const pay = chosen ? paydayOn(rule, earning.payday)
        : paydayFor(rule, earned ? Math.max(...times) : now);
      // A dated payment whose day has gone stays, as overdue, until somebody
      // answers it. Waiting money has no date to be late for, only a floor.
      if (pay === null || (!earned && pay.date < today)) continue;

      const row = into(earned ? due : waiting, `${client}|${pay.date}|${earning.currency}`,
                       { client, company, at: pay.at, date: pay.date, currency: earning.currency });
      row.cents += earning.cents;
      row.tasks.push({
        key: `reward:${earning.id}`, kind: "reward", earningId: earning.id,
        label: earning.note || "Reward", covers: tasksOf(earning).length,
        project: project.name, projectId: project.id, cents: earning.cents,
        ...(settled ? { receivedOn: dayOrNull(earning.receivedOn) } : {}),
      });
    }

    /*
     * Money with no task to ride with: named for none, or moved to a payday of
     * its own. One line each, because each is a payment somebody chose to
     * record, and none of them is a task.
     *
     * It is dated from when it was ADDED unless a payday was picked, and a
     * pending one waits, with the date as a floor, like work under review. A
     * correction is as likely to take money off as to add it, and when it
     * does it comes off that payday, as a task's deduction does.
     */
    for (const earning of loose.get(project.id) ?? []) {
      const pay = isDay(earning.payday) ? paydayOn(rule, earning.payday) : paydayFor(rule, earning.at);
      if (pay === null || (isPending(earning) && pay.date < today)) continue;
      const task = tasksOf(earning).length === 1
        ? tasksFor(project).find((t) => t.id === tasksOf(earning)[0]) : null;
      // Moved to a payday of its own, a task's bonus still goes with the
      // task's answer: a rejected task's money is not coming, whatever date
      // it was given.
      if (task && taskState(task) === TASK.CANCELLED && earning.onCompletion !== true) continue;
      const row = into(isPending(earning) ? waiting : due, `${client}|${pay.date}|${earning.currency}`,
                       { client, company, at: pay.at, date: pay.date, currency: earning.currency });
      row.cents += earning.cents;
      row.tasks.push({
        key: `extra:${earning.id}`, kind: "extra", part: partOf(earning),
        earningId: earning.id, label: earning.note || "", project: project.name,
        projectId: project.id, cents: earning.cents,
        ...(task ? { taskId: task.id, taskLabel: task.label } : {}),
        ...(settled ? { receivedOn: dayOrNull(earning.receivedOn) } : {}),
      });
    }
  }

  return { due: rows(due, "due"), waiting: rows(waiting, "wait"), clocks };
};

/** Closed, whatever came: the money is in the earnings, or never will be. */
export const isClosed = (answer) =>
  answer?.outcome === OUTCOME.PAID || answer?.outcome === OUTCOME.CANCELLED;

/**
 * A due row as it is listed once its answer is applied: a moved or partly paid
 * one is the same row, under the same key, on the date it was moved to, and a
 * partly paid one carries only the rest. `scheduled` is the date the forecast
 * gave it, which is what an answer is filed under. Shared with the history so
 * a moved payment is on the same date in both places.
 */
export const listRow = (row, answer, rule) => {
  const away = answer?.outcome === OUTCOME.MOVED || answer?.outcome === OUTCOME.PARTIAL;
  const moved = away ? paydayOn(rule, answer.movedTo) : null;
  // Part of it paid early leaves the rest on the day it was always due, which
  // is not a move.
  let listed = moved
    ? { ...row, scheduled: row.date, moved: moved.date !== row.date, date: moved.date, at: moved.at }
    : { ...row, scheduled: row.date };
  // Partly received: only the rest is still coming, and the row says so. The
  // figure is worked from what was expected on the day it was first
  // answered, which is what the amount received was measured against. One
  // saved as partial with nothing received (as older versions did) is only a
  // move, and is listed as one.
  if (moved && answer.outcome === OUTCOME.PARTIAL && (answer.receivedCents ?? 0) > 0) {
    const expected = answer.expectedCents ?? row.cents;
    const got = answer.receivedCents ?? 0;
    listed = { ...listed, cents: Math.max(0, expected - got), partial: { expectedCents: expected, receivedCents: got } };
  }
  return listed;
};

/**
 * Money with a date, and money still waiting on somebody.
 *
 * Both are sorted soonest first and carry one row per company, day and
 * currency, and only paydays that bring something: a payday netting to nothing
 * or less, once its deductions are taken off, is not listed. A row's `date` is its payday as the client's own clock names it
 * ("2026-10-07"), which is what to print; `at` is that day's midnight on the
 * same clock, for ordering only. A `waiting` row's date is the earliest the
 * money could arrive, never a date it is expected on.
 */
/**
 * Upcoming payments as they are shown: one row for each client, currency and
 * day. A payment moved onto a day that already has one of that client's, or
 * three moved onto the same day, are money arriving together, and three rows
 * dated alike read as three payments.
 *
 * Each payment is still its own: answers stay filed under the day each was
 * first due, so a row made of several keeps them as `parts`, oldest first,
 * with their lines in one list. `movedFrom` is the days the moved ones were
 * due on. A row of one payment is returned as it was.
 */
export const byPayday = (list) => {
  const days = new Map();
  for (const row of list) {
    const key = `${row.client}|${row.currency}|${row.date}`;
    if (!days.has(key)) days.set(key, []);
    days.get(key).push(row);
  }
  return [...days.entries()].map(([key, parts]) => {
    if (parts.length === 1) return parts[0];
    const oldest = [...parts].sort((a, b) => (a.scheduled < b.scheduled ? -1 : a.scheduled > b.scheduled ? 1 : 0));
    // Keyed by their payment as well: a task can have a line in two of them.
    const tasks = oldest.flatMap((p) => p.tasks.map((t) => ({ ...t, key: `${p.key}|${t.key}`, of: p.key, locked: Boolean(p.partial) })));
    const partly = oldest.filter((p) => p.partial);
    const sum = (f) => oldest.reduce((total, p) => total + f(p), 0);
    return {
      ...oldest[0],
      key: `day|${key}`,
      parts: oldest,
      cents: sum((p) => p.cents),
      tasks,
      items: new Set(tasks.filter((t) => t.kind === "task").map((t) => t.taskId)).size,
      rewards: sum((p) => p.rewards ?? 0),
      extras: sum((p) => p.extras ?? 0),
      moved: oldest.some((p) => p.moved),
      movedFrom: [...new Set(oldest.filter((p) => p.moved).map((p) => p.scheduled))],
      partial: partly.length ? {
        expectedCents: partly.reduce((t, p) => t + p.partial.expectedCents, 0),
        receivedCents: partly.reduce((t, p) => t + p.partial.receivedCents, 0),
      } : null,
    };
  });
};

/**
 * One answer about a row made of several payments, as an answer for each:
 * `[row, fields]` pairs, oldest payment first. Cancelled and moved are said of
 * every one. Money received goes to the oldest first, each taking up to what
 * it is owed: paid in full, the last takes whatever is left over, more or
 * less; partly, a payment covered in full is paid and the rest wait for the
 * day given. One that gets nothing of it and is already on that day is left
 * unanswered, as nothing about it has changed. A row of one payment answers
 * for itself.
 */
export const splitAnswer = (row, fields) => {
  if (!row.parts) return [[row, fields]];
  const { outcome, receivedNow } = fields;
  if ((outcome !== "paid" && outcome !== "partial") || receivedNow == null) {
    return row.parts.map((p) => [p, fields]);
  }
  let left = receivedNow;
  return row.parts.map((p, i) => {
    const last = i === row.parts.length - 1;
    const give = outcome === "paid" && last ? left : Math.min(left, p.cents);
    left -= give;
    if (outcome === "partial" && give >= p.cents) {
      return [p, { outcome: "paid", receivedNow: give, ...(fields.receivedOn ? { receivedOn: fields.receivedOn } : {}) }];
    }
    if (outcome === "partial" && give === 0 && !p.partial && p.date === fields.movedTo) return null;
    return [p, { ...fields, receivedNow: give }];
  }).filter(Boolean);
};

export const upcomingPay = (state, now) => {
  const { due, waiting, clocks } = forecastRows(state, now);

  /*
   * The answers, applied last, to the rows exactly as they were built. A row
   * is a payment, and an answer is about the whole of it: `paid` takes it off
   * the list; `moved` keeps it as the same row, under the same key, on the date
   * it was moved to, so it is never folded into another payment that happens
   * to fall there. `scheduled` is the date the forecast gave it, which is what
   * an answer is filed under, and `date` is where it is listed now.
   *
   * What is dated before today on its client's clock, answered or not, is
   * OVERDUE: it should have arrived and nobody has said it did. It is listed,
   * oldest first, instead of dropped, because a payment that quietly vanishes
   * when its day passes is indistinguishable from one that was paid.
   */
  const answers = answersByPayment(state);
  const upcoming = [];
  const late = [];
  for (const row of due) {
    const { rule, today } = clocks.get(row.client);
    const answer = answers.get(payoutKey(row.client, row.currency, row.date));
    if (isClosed(answer)) continue;
    const listed = listRow(row, answer, rule);
    // A payday whose lines net to nothing or less brings nothing, so it is not
    // a payment to wait for or to answer. A partly received one is different:
    // its figure is the rest of what was expected, not its lines' net.
    if (listed.cents <= 0 && !listed.partial) continue;
    (listed.date < today ? late : upcoming).push(listed);
  }
  const byDay = (a, b) => a.at - b.at || a.company.localeCompare(b.company);
  return {
    due: upcoming.sort(byDay),
    waiting: waiting.filter((row) => row.cents > 0).map((row) => ({ ...row, scheduled: row.date })),
    overdue: late.sort(byDay),
  };
};
