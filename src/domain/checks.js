/**
 * Pay checks: what a company showed, or what actually arrived, set against
 * what Meter expected for the same paydays.
 *
 * A check is a record in the ledger's own `checks` list, kept as a history.
 * Like `campaigns`, it is a list a build that has never heard of it carries
 * through a sync untouched (merge.js merges any list of records by id), and an
 * absent list is none. Money is whole cents in one currency, never summed
 * across currencies. Deleting stamps `deletedAt` and `updatedAt`, so a delete
 * is an edit that syncs.
 *
 *   kind     "arrived": the money that came, which is the usual check, and
 *            answers the paydays it covers. "shown": a figure the company
 *            displayed; it answers nothing.
 *   gapAs    for an arrived check that came short, what the gap is: "owed"
 *            (the rest is still expected) or "final" (that is all there will
 *            be). Null where nothing was short, or for a shown figure.
 *   meterCents is Meter's own expected figure, frozen when the check was made:
 *            the forecast moves as tasks change, the check must not.
 *   receivedOn for an arrived check, the day the money came on the company's
 *            clock, which the paydays it answers are filed under. Absent on
 *            checks from before it was asked.
 *
 * Like the rest of `domain/`, nothing here reads the clock or storage.
 */
import { isCancelled, paysOnAcceptance } from "./earnings.js";
import { fold, isOffClock } from "./projects.js";
import { isDay, payHistoryFor, payPeriodFor, paydayThrough } from "./payPeriod.js";
import { OUTCOME } from "./payouts.js";
import { isBilled, overLimitMs, sessionCents } from "./sessions.js";
import { tasksFor } from "./tasks.js";
import { TASK, taskState } from "./taskState.js";
import { pricer } from "./terms.js";
import { liveCampaigns } from "./campaigns.js";
import { formatMoney } from "./money.js";

export const CHECK = { ARRIVED: "arrived", SHOWN: "shown" };
export const GAP = { OWED: "owed", FINAL: "final" };
export const RESULT = { MATCHED: "matched", SHORT: "short", OVER: "over" };

const list = (state) => (Array.isArray(state?.checks) ? state.checks : []);
const whole = (n) => (Number.isInteger(n) ? n : null);

export const liveChecks = (state) => list(state).filter((c) => c && !c.deletedAt);

/** One company's live checks, newest first. */
export const checksOf = (state, client) => {
  const key = fold(client);
  return liveChecks(state)
    .filter((c) => fold(c.client) === key)
    .sort((a, b) => (b.at ?? 0) - (a.at ?? 0) || (b.createdAt ?? 0) - (a.createdAt ?? 0));
};

/**
 * Adds a check. Refused (the state returned as it was) for no company or
 * currency, a kind that is not one, no payday, a payday that is not a real
 * day, or a figure that is not whole money. `at` defaults to `now`.
 */
export const addCheck = (state, fields, now, makeId) => {
  const client = String(fields?.client ?? "").trim();
  const paydays = [...new Set((fields?.paydays ?? []).filter(isDay))].sort();
  const theirCents = whole(fields?.theirCents);
  const meterCents = whole(fields?.meterCents);
  if (!client || !fields?.currency || theirCents === null || meterCents === null || theirCents < 0) return state;
  if (fields.kind !== CHECK.ARRIVED && fields.kind !== CHECK.SHOWN) return state;
  if (paydays.length === 0 || paydays.length !== (fields.paydays ?? []).length) return state;
  const note = String(fields.note ?? "").trim();
  const id = fields.id ?? makeId();
  if (list(state).some((c) => c.id === id)) return state;
  const record = {
    id, client, currency: fields.currency, kind: fields.kind, paydays,
    theirCents, meterCents,
    gapAs: fields.kind === CHECK.ARRIVED && (fields.gapAs === GAP.OWED || fields.gapAs === GAP.FINAL) ? fields.gapAs : null,
    note: note || null,
    ...(fields.kind === CHECK.ARRIVED && isDay(fields.receivedOn) ? { receivedOn: fields.receivedOn } : {}),
    at: Number.isFinite(fields.at) ? fields.at : now,
    createdAt: now, updatedAt: now, deletedAt: null,
  };
  return { ...state, checks: [...list(state), record] };
};

const edit = (state, id, fn) => ({
  ...state, checks: list(state).map((c) => (c.id === id ? fn(c) : c)),
});

export const editCheckNote = (state, id, note, now) => {
  const text = String(note ?? "").trim();
  if (!liveChecks(state).some((c) => c.id === id)) return state;
  return edit(state, id, (c) => ({ ...c, note: text || null, updatedAt: now }));
};

export const deleteCheck = (state, id, now) =>
  edit(state, id, (c) => (c.deletedAt ? c : { ...c, deletedAt: now, updatedAt: now }));

/** Takes a delete back (for an undo), stamping the edit. */
export const restoreCheck = (state, id, now) =>
  edit(state, id, (c) => ({ ...c, deletedAt: null, updatedAt: now }));

/** What the company's figure came to against Meter's: matched only at exactly 0. */
export const checkResult = (check) => {
  const diffCents = (check?.theirCents ?? 0) - (check?.meterCents ?? 0);
  return { diffCents, status: diffCents === 0 ? RESULT.MATCHED : diffCents < 0 ? RESULT.SHORT : RESULT.OVER };
};

export const checkSummary = (checks) => {
  const out = { count: 0, matched: 0, short: 0, over: 0, last: null };
  for (const c of checks ?? []) {
    out.count += 1;
    out[checkResult(c).status] += 1;
    if (!out.last || (c.at ?? 0) > (out.last.at ?? 0)) out.last = c;
  }
  return out;
};

/**
 * Splits the money that arrived across the chosen paydays of ONE company and
 * currency, oldest first (`rows` as given; they are sorted by `scheduled`
 * here). Each takes what it was expected to bring, as far as the money goes;
 * the last takes whatever is left over too, an overpayment.
 *
 * Returns `[{ row, fields }]`, `fields` being the answer exactly as the
 * payday notice records it (see moneyActions answerPayment): a row of several
 * payments is split among them by `splitAnswer` when the answer is recorded,
 * so a row is answered here as a whole.
 *
 *  covered     { outcome: "paid", receivedNow }
 *  short, owed { outcome: "partial", receivedNow, movedTo: nextPayday }
 *  short, final{ outcome: "paid", receivedNow } or, with nothing, { outcome: "cancelled" }
 *
 * A short row that got nothing and is "owed" is a plain move to `nextPayday`
 * (the store turns a partial with nothing received into one). A row asked to
 * move to a day with none given is left as a paid/cancelled one, never a lie.
 */
export const allocateArrived = (rows, receivedCents, gapAs, nextPayday) => {
  const sorted = [...(rows ?? [])].sort((a, b) =>
    (a.scheduled ?? a.date) < (b.scheduled ?? b.date) ? -1 : (a.scheduled ?? a.date) > (b.scheduled ?? b.date) ? 1 : 0);
  let left = Math.max(0, whole(receivedCents) ?? 0);
  return sorted.map((row, i) => {
    const last = i === sorted.length - 1;
    const cents = Math.max(0, row.cents ?? 0);
    const give = last ? left : Math.min(left, cents);
    left -= give;
    if (give >= cents) return { row, fields: { outcome: OUTCOME.PAID, receivedNow: give } };
    if (gapAs === GAP.OWED && isDay(nextPayday)) {
      return { row, fields: { outcome: OUTCOME.PARTIAL, receivedNow: give, movedTo: nextPayday } };
    }
    return give > 0
      ? { row, fields: { outcome: OUTCOME.PAID, receivedNow: give } }
      : { row, fields: { outcome: OUTCOME.CANCELLED } };
  });
};

/* ── why the figures may differ ──────────────────────────────────────────── */

const HOUR = 3_600_000;
const NEAR = 2 * HOUR;

const linesOf = (row) => row?.lines ?? row?.tasks ?? [];

const duration = (ms) => {
  const minutes = Math.round(ms / 60_000);
  const h = Math.floor(minutes / 60);
  const m = minutes % 60;
  return h && m ? `${h} h ${m} min` : h ? `${h} h` : `${m} min`;
};

const taskWord = (label) => (/^task\b/i.test(label) ? label : `Task ${label}`);
const count = (n, one, many) => (n === 1 ? `1 ${one}` : `${n} ${many}`);

const workEnd = (session) => {
  const ends = (session.segments ?? []).map((g) => g.endedAt).filter(Number.isFinite);
  return ends.length ? Math.max(...ends) : session.closedAt;
};
const workStart = (session) => {
  const starts = (session.segments ?? []).map((g) => g.startedAt).filter(Number.isFinite);
  return starts.length ? Math.min(...starts) : null;
};

/**
 * Things that could explain a gap between Meter's figure and the company's,
 * for the chosen payday rows of one company (history rows or forecast rows;
 * both carry `company`/`client`, `currency`, `scheduled` and their lines).
 * `pay` is upcomingPay's result, for the money waiting on review. Each reason
 * is `{ kind, words, cents }`; `cents` is null where no figure can be given.
 * A reason that cannot be worked out reliably is left out, never guessed.
 *
 * Kinds: "review" (waiting on review), "rejected" (rejected work dated to
 * these paydays), "overLimit" (time past a task's limit in these paydays'
 * lines), "cutoff" (sittings within two hours of a pay period's cutoff).
 */
export const checkReasons = (state, rows, pay, now, price = null) => {
  const chosen = rows ?? [];
  if (chosen.length === 0) return [];
  const client = fold(chosen[0].client ?? chosen[0].company);
  const currency = chosen[0].currency;
  const days = new Set(chosen.map((r) => r.scheduled ?? r.date));
  const reasons = [];

  // Waiting on review.
  const waiting = (pay?.waiting ?? []).filter((r) => fold(r.client ?? r.company) === client && r.currency === currency);
  if (waiting.length) {
    const tasks = new Map();
    for (const row of waiting) for (const l of row.tasks ?? []) {
      if (l.kind === "task" && l.taskId) tasks.set(`${l.projectId}|${l.taskId}`, l.label);
    }
    const cents = waiting.reduce((n, r) => n + (r.cents ?? 0), 0);
    const n = tasks.size;
    if (n >= 1) {
      reasons.push({
        kind: "review", cents,
        words: n === 1 ? `${taskWord([...tasks.values()][0])} is still in review` : `${n} tasks are still in review`,
      });
    }
  }

  const projects = (state.projects ?? []).filter((p) =>
    !p.deletedAt && !isOffClock(p) && fold(p.company ?? "") === client && p.currency === currency);
  const sessions = (state.sessions ?? []).filter((s) => !s.deletedAt && isBilled(s));
  const mineOf = new Map(projects.map((p) => [p.id, sessions.filter((s) => s.projectId === p.id)]));
  const rateOf = price ?? pricer(projects, [...mineOf.values()].flat(), liveCampaigns(state));

  // Rejected work: tasks whose money would have landed on one of these days.
  let rejectedCount = 0;
  let rejectedCents = 0;
  for (const project of projects) {
    const rule = payPeriodFor(state, project);
    if (!rule) continue;
    const history = payHistoryFor(state, project);
    const byAnswer = paysOnAcceptance(project);
    for (const task of tasksFor(project)) {
      if (taskState(task) !== TASK.CANCELLED) continue;
      const handedIn = Number.isFinite(task.submittedAt) ? task.submittedAt : task.stateAt;
      const anchor = byAnswer ? task.stateAt : handedIn;
      if (!Number.isFinite(anchor)) continue;
      if (!days.has(paydayThrough(history, rule, anchor)?.date)) continue;
      rejectedCount += 1;
      rejectedCents += (mineOf.get(project.id) ?? [])
        .filter((s) => s.taskId === task.id)
        .reduce((n, s) => n + sessionCents(s, -Infinity, Infinity, now, rateOf), 0);
    }
  }
  if (rejectedCount) {
    reasons.push({
      kind: "rejected", cents: rejectedCents > 0 ? rejectedCents : null,
      words: rejectedCount === 1 ? "1 task was rejected" : `${rejectedCount} tasks were rejected`,
    });
  }

  // Time over a task's limit, on the tasks these paydays' lines name.
  const named = new Set();
  for (const row of chosen) for (const l of linesOf(row)) {
    if (l.kind === "task" && l.taskId && l.projectId) named.add(`${l.projectId}|${l.taskId}`);
  }
  let overMs = 0;
  let overTasks = 0;
  for (const key of named) {
    const [projectId, taskId] = key.split("|");
    const ms = (mineOf.get(projectId) ?? [])
      .filter((s) => s.taskId === taskId)
      .reduce((n, s) => n + overLimitMs(s, -Infinity, Infinity, now, rateOf), 0);
    if (ms > 0) { overMs += ms; overTasks += 1; }
  }
  if (overMs > 0) {
    reasons.push({
      kind: "overLimit", cents: null,
      words: `${duration(overMs)} over the time limit on ${count(overTasks, "task", "tasks")}`,
    });
  }

  // Work near a pay period's cutoff, found by asking which payday a sitting
  // falls under two hours either way of its own start and end: a sitting whose
  // neighbours land on a different payday sits on the boundary.
  const near = [];
  for (const project of projects) {
    const rule = payPeriodFor(state, project);
    if (!rule) continue;
    const history = payHistoryFor(state, project);
    const dayOf = (t) => paydayThrough(history, rule, t)?.date ?? null;
    for (const s of mineOf.get(project.id) ?? []) {
      if (isCancelled(s) || s.closedAt == null) continue;
      const start = workStart(s);
      const end = workEnd(s);
      if (!Number.isFinite(start) || !Number.isFinite(end)) continue;
      const set = new Set([dayOf(start - NEAR), dayOf(start), dayOf(end), dayOf(end + NEAR)]);
      if (set.size > 1 && [...set].some((d) => days.has(d))) near.push(s);
    }
  }
  if (near.length) {
    reasons.push({
      kind: "cutoff", cents: null,
      words: `${count(near.length, "sitting", "sittings")} within 2 hours of the pay period cutoff`,
    });
  }
  return reasons;
};

/** A short line for a check, for lists. */
export const checkWords = (check) => {
  const { diffCents, status } = checkResult(check);
  const money = (c) => formatMoney(Math.abs(c), check.currency);
  return status === RESULT.MATCHED ? "Matched"
    : status === RESULT.SHORT ? `${money(diffCents)} short` : `${money(diffCents)} over`;
};
