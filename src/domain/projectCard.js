/**
 * What a project card says beyond its totals: where its tasks stand, what it
 * is still owed and when that comes, and how lately it was worked.
 *
 * Each of these is read from what the rest of the app already decides, never
 * worked out a second way: a task's stage is `taskStage`'s, the money owed is
 * the Payments tab's forecast (`upcomingPay`), and a day's hours are counted
 * by overlap, as every other figure counts them. A card that disagreed with
 * the Tasks tab or the Payments tab would be one more thing to doubt.
 *
 * Like the rest of `domain/`, nothing here reads the clock or storage.
 */
import { clockMs, isRunning, lastActivityAt } from "./time.js";
import { STAGE, isDone, taskStage } from "./taskStage.js";
import { tasksFor } from "./tasks.js";

/**
 * How many of a project's tasks stand where: open, in review, done (handed in
 * or accepted, as the Tasks tab groups them) and rejected.
 */
export const taskCounts = (project, earnings = []) => {
  const counts = { open: 0, review: 0, done: 0, rejected: 0, total: 0 };
  for (const task of tasksFor(project)) {
    const stage = taskStage(project, task, earnings);
    counts.total += 1;
    if (stage === STAGE.OPEN) counts.open += 1;
    else if (stage === STAGE.REVIEW) counts.review += 1;
    else if (stage === STAGE.REJECTED) counts.rejected += 1;
    else if (isDone(stage)) counts.done += 1;
  }
  return counts;
};

/** A payday row's money that is this project's, in the row's currency. A
 *  partly paid row lists every line but owes only the rest, so the project's
 *  share is taken of what is still owed. */
const shareOf = (row, projectId) => {
  const lines = row.tasks ?? [];
  const mine = lines.filter((l) => l.projectId === projectId).reduce((a, l) => a + l.cents, 0);
  if (mine === 0) return 0;
  if (!row.partial) return mine;
  const all = lines.reduce((a, l) => a + l.cents, 0);
  return all > 0 ? Math.round((mine * row.cents) / all) : 0;
};

const add = (into, currency, cents) => {
  if (cents) into[currency] = (into[currency] || 0) + cents;
};

/**
 * What a project is still owed, from the Payments tab's forecast `pay`
 * (`upcomingPay`): `owed` is everything dated, overdue or coming, per
 * currency, the same "still owed" the Payments tab totals; `overdue` the part
 * whose day has passed; `next` the soonest payday still to come that brings
 * some of it, `{ date, cents }`, or null. Money still waiting on a decision
 * has no date and is not here: the card already calls it pending.
 */
export const owedTo = (pay, projectId) => {
  const owed = {};
  const overdue = {};
  for (const row of pay?.overdue ?? []) {
    const cents = shareOf(row, projectId);
    add(owed, row.currency, cents);
    add(overdue, row.currency, cents);
  }
  let next = null;
  for (const row of pay?.due ?? []) {
    const cents = shareOf(row, projectId);
    if (cents <= 0) continue;
    add(owed, row.currency, cents);
    // Rows come soonest first; one day can hold a row per currency.
    if (next === null) next = { date: row.date, cents: {} };
    if (row.date === next.date) add(next.cents, row.currency, cents);
  }
  const positive = (f) => Object.fromEntries(Object.entries(f).filter(([, c]) => c > 0));
  return { owed: positive(owed), overdue: positive(overdue), next };
};

/** Local midnight of the day `t` falls in. */
const midnight = (t) => {
  const d = new Date(t);
  d.setHours(0, 0, 0, 0);
  return d.getTime();
};

/** The midnight `days` calendar days after the one `t` falls in, on this
 *  device's clock, so a day with a clock change in it is still one day. */
const daysAfter = (t, days) => {
  const d = new Date(midnight(t));
  d.setDate(d.getDate() + days);
  return d.getTime();
};

/**
 * The time worked on each of the last `days` days, today last, by overlap: a
 * sitting across midnight puts its halves in the two days it touched.
 */
export const dailyStrip = (sessions, now, days = 14) =>
  Array.from({ length: days }, (_, i) => {
    const from = daysAfter(now, i - days + 1);
    return clockMs(sessions, from, daysAfter(from, 1), now);
  });

/** When any of `sessions` was last worked, or null if none ever was. */
export const lastWorkedAt = (sessions) =>
  sessions.length ? Math.max(...sessions.map((s) => lastActivityAt(s))) : null;

/**
 * How long ago `at` was, in words, by calendar day on this device's clock:
 * "today", "yesterday", "3 days ago", "2 weeks ago", "5 months ago".
 */
export const agoWords = (at, now) => {
  const d0 = new Date(midnight(at));
  const d1 = new Date(midnight(now));
  const days = Math.round((d1 - d0) / 86_400_000);
  if (days <= 0) return "today";
  if (days === 1) return "yesterday";
  if (days < 14) return `${days} days ago`;
  if (days < 60) return `${Math.floor(days / 7)} weeks ago`;
  const months = (d1.getFullYear() - d0.getFullYear()) * 12 + d1.getMonth() - d0.getMonth();
  if (months < 24) return `${Math.max(2, months)} months ago`;
  return `${Math.floor(months / 12)} years ago`;
};

/** The sessions of these running now. */
export const runningIn = (sessions) => sessions.filter(isRunning);
