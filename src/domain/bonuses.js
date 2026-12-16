/**
 * What a handed-in task pays whatever its answer, and the bonus campaigns a
 * project runs on top of its prices.
 *
 * ON COMPLETION is the price a task earns for being handed in, accepted or
 * rejected: "$100 a task, and $400 more if it is accepted". It is the task's
 * own money and lands on the task's payday like the rest of it, but a
 * rejection leaves it standing, where it cancels everything else.
 *
 * A CAMPAIGN is a bonus somebody announced: "+$250 for every task accepted
 * this month, paid a week later". A project can run several at once, and they
 * can overlap. Each pays per task or per hour of the task, on acceptance or on
 * completion, on the task's payday or a number of paydays after it, and only
 * for tasks that got there between its first and last day, if it has them.
 *
 * Both are written as lines of the task's own, marked so that nothing takes
 * them for the task's acceptance reward: `onCompletion` for money a rejection
 * does not touch, `bonusId` for the campaign a line came from, so a task is
 * never paid one campaign twice however often it goes round.
 */
import { earningsCents } from "./money.js";
import { dayOnClock, isDay, nextPaydays } from "./payPeriod.js";

export const BONUS_ON = { ACCEPTANCE: "acceptance", COMPLETION: "completion" };
export const BONUS_PER = { TASK: "task", HOUR: "hour" };
/** The furthest a campaign's money can arrive behind the task's own. */
export const MAX_LATER = 3;

/** What one handed-in task earns whatever its answer, in whole currency units,
 *  or null where the project pays nothing for that. */
export const completionPrice = (project) => {
  const value = Number(project?.onCompletion);
  return Number.isFinite(value) && value > 0 ? value : null;
};

/**
 * A campaign as kept, or null for one that cannot pay anything: no amount
 * above zero, a kind it does not know, or a last day before its first.
 */
export const normaliseBonus = (bonus) => {
  if (!bonus || typeof bonus !== "object" || !bonus.id) return null;
  const amount = Number(bonus.amount);
  if (!Number.isFinite(amount) || amount <= 0) return null;
  const per = bonus.per === BONUS_PER.HOUR ? BONUS_PER.HOUR : BONUS_PER.TASK;
  const on = bonus.on === BONUS_ON.COMPLETION ? BONUS_ON.COMPLETION : BONUS_ON.ACCEPTANCE;
  const later = Math.min(MAX_LATER, Math.max(0, Math.trunc(Number(bonus.later) || 0)));
  const from = isDay(bonus.from) ? bonus.from : null;
  const until = isDay(bonus.until) ? bonus.until : null;
  if (from && until && until < from) return null;
  // Tasks left out of it ("projectId|taskId", campaigns.js), kept only where any are.
  const offTasks = Array.isArray(bonus.offTasks) ? [...new Set(bonus.offTasks.map(String))] : [];
  return {
    id: String(bonus.id), name: String(bonus.name ?? "").trim(), amount, per, on, later, from, until,
    ...(offTasks.length ? { offTasks } : {}),
  };
};

/** A project's campaigns that can pay, in the order they were added. */
export const bonusesOf = (project) =>
  (Array.isArray(project?.bonuses) ? project.bonuses : []).map(normaliseBonus).filter(Boolean);

/** Whether a campaign covers a day, "2026-12-07", both ends included. */
export const runsOn = (bonus, day) =>
  !!day && (!bonus.from || day >= bonus.from) && (!bonus.until || day <= bonus.until);

/** The campaigns paying for `on` at the instant `at`, read on the client's
 *  clock: a window is in the client's days, as its paydays are. */
export const bonusesAt = (project, rule, on, at) => {
  const day = dayOnClock(rule, at);
  return bonusesOf(project).filter((b) => b.on === on && runsOn(b, day));
};

/** What a campaign pays one task, in cents: its amount, or its amount for
 *  every hour paid on the task. Zero where there is nothing to pay. */
export const bonusCents = (bonus, paidMs = 0) =>
  bonus.per === BONUS_PER.HOUR
    ? Math.max(0, earningsCents(bonus.amount, Math.max(0, paidMs)))
    : Math.round(bonus.amount * 100);

/** What a campaign is called on its lines and in lists. */
export const bonusName = (bonus) => bonus.name || "Bonus campaign";

/**
 * The payday `later` paydays after the one `pay` is, both on `rule`, or `pay`
 * itself for none: where a campaign's money lands behind the task's.
 * `anchor` is the instant `pay` was worked out from.
 */
export const shiftPayday = (rule, pay, anchor, later) => {
  if (!pay || !(later > 0)) return pay;
  const run = nextPaydays(rule, anchor, later + 1);
  const at = run.findIndex((p) => p.date === pay.date);
  // Worked out from history the rule no longer gives: count from the start.
  const from = at === -1 ? 0 : at;
  return run[from + later] ?? run[run.length - 1] ?? pay;
};
