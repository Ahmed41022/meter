/**
 * Handing work in, and hearing back about it.
 *
 * This is the one operation that moves all three kinds of record at once — the
 * hours, the money and the task itself — so it lives here rather than in a
 * click handler, where the three steps could drift apart and leave a task
 * marked submitted whose sessions never moved with it.
 *
 * The lifecycle it implements is the one the platforms actually use:
 *
 *   SUBMIT   the hours stop forever, because the work was done and
 *            delivered; a meter still running on the task is stopped at that
 *            moment. Where the project pays as worked they count as earned
 *            from here; where it pays once accepted they stay pending. The
 *            acceptance reward is written PENDING, because whether it lands is
 *            somebody else's decision and days away.
 *   ACCEPT   the decision came back yes. Everything the task earned is paid.
 *   REJECT   it came back no, and so nothing was earned: the reward is
 *            cancelled, and so are the hours.
 *
 * Rejection taking the hours with it is the platforms' rule rather than a
 * guess. Payment is per ACCEPTED task, and since the old split was
 * consolidated into one amount there is no half of it left to be paid out of:
 * work that does not pass review earns nothing. The hours themselves stay on
 * record either way — they happened, and they still count toward every time
 * figure. It is only the money that goes.
 *
 * That makes the answer the one destructive act in the app, so the task's
 * STATE is authoritative over its money and every transition is reversible.
 * Accepting a task that was rejected restores what the rejection took, rather
 * than leaving the hours paid and the reward dead; one wrong click on a batch
 * of fifty must not be able to zero a week's pay with no way back.
 *
 * A task has ONE acceptance reward, however many times it goes round. Handing
 * a task in again finds the reward it already has and puts that back to
 * pending, re-priced from the hours it has now, instead of writing a second
 * one beside it — two lines for one task is the task paid twice the moment it
 * is accepted.
 *
 * Reopening exists for the undo, and for the ordinary case of having ticked
 * the wrong row. Reopening an ANSWERED task takes back what the answer did:
 * its hours and its reward are pending until it is accepted again.
 */
import { elapsedMs, isOpen } from "./time.js";
import { formatShortDuration } from "./money.js";
import { isBilled, stopSession } from "./sessions.js";
import { findTask, taskLabel } from "./tasks.js";
import { overLimitFor } from "./terms.js";
import { dayOnClock, payPeriodFor } from "./payPeriod.js";
import { CAMPAIGN, appliesTo, liveCampaigns, taskKey } from "./campaigns.js";
import {
  BONUS_ON, bonusCents, bonusName, bonusesOf, completionPrice, runsOn,
} from "./bonuses.js";
import {
  TASK, isAccepted, isOpenTask, isRejected, isUnpaidSession, isUnpaidTask, setTaskStateMany, taskState,
} from "./taskState.js";
import {
  EARNING, PAY, REWARD, acceptanceCents, addEarning, bonusPerHour, earningsForTask,
  paysOnAcceptance, rewardModel, setPayStateMany, tasksOf,
} from "./earnings.js";

/** Sessions filed under one task of one project, live ones only. */
const sessionsUnder = (state, projectId, taskId) =>
  (state.sessions ?? []).filter(
    (s) => !s.deletedAt && s.projectId === projectId && s.taskId === taskId,
  );

/**
 * The project as the ledger holds it now.
 *
 * Callers pass the project they have to hand, which can be a click behind the
 * ledger — and where a task stands is what decides what may happen to its
 * money, so that is read from the ledger itself. A project the ledger does
 * not hold is taken as given.
 */
const liveProject = (state, project) =>
  (state.projects ?? []).find((p) => p.id === project?.id) ?? project;

/** The sessions under a task whose hours are paid: unpaid ones are left out of
 *  everything a task's hours price, an hourly reward, a campaign by the hour
 *  and the time over a limit alike. */
const paidUnder = (state, projectId, taskId) =>
  sessionsUnder(state, projectId, taskId).filter((s) => !isUnpaidSession(s));

/** Paid billed time recorded under a task. Idle is left out: idle minutes are
 *  not minutes anybody tops up, and they have never reached an earnings
 *  figure. Unpaid time is left out for the same reason. */
export const billedMsForTask = (state, projectId, taskId, now) =>
  paidUnder(state, projectId, taskId)
    .filter(isBilled)
    .reduce((total, s) => total + elapsedMs(s, now), 0);

/** Whether a task of `owner` is unpaid work, which nothing here pays. */
const unpaidHere = (owner, taskId) => isUnpaidTask(findTask(owner, taskId));

/**
 * Reward lines that belong to exactly ONE task.
 *
 * A reward covering fifty tasks is fifty tasks' worth of money, and accepting
 * one of them must not settle the other forty-nine. So a shared line is left
 * alone here for the same reason `taskPay` refuses to divide it.
 */
const soleRewardsFor = (earnings, taskId) =>
  earningsForTask(earnings, taskId).filter((e) => tasksOf(e).length === 1);

/**
 * Whether a line is money the task EARNED, as opposed to a correction filed
 * against it. A clawback recorded against one task is not that task's
 * acceptance reward, and must not stand in for it.
 */
const isReward = (earning) => earning.kind !== EARNING.ADJUSTMENT && earning.onAcceptance !== true
  && earning.onCompletion !== true && !earning.bonusId;

/** Money a task earned by being handed in: its completion price, and what a
 *  campaign paying on completion gave it. A rejection leaves these alone. */
const isCompletion = (earning) => earning.onCompletion === true;

/** The completion price's own line, as opposed to a campaign's. */
const COMPLETED = "Completed · ";
const priceLines = (earnings, taskId) =>
  soleRewardsFor(earnings, taskId).filter((e) => isCompletion(e) && !e.bonusId);

/** Billed time on a task as an hourly reward pays it: time over a limit at the
 *  limit's share. */
const paidMsOf = (state, owner, taskId, now) => {
  const billedMs = billedMsForTask(state, owner.id, taskId, now);
  const over = overLimitFor(owner, paidUnder(state, owner.id, taskId), now);
  return over ? billedMs - over.ms + over.ms * over.factor : billedMs;
};

/**
 * The task campaigns a project pays: its own (bonuses.js), and its company's
 * (campaigns.js), in one shape. A company's carries the tasks left out of it,
 * as a project's own can.
 */
const campaignsOf = (state, owner) => [
  ...bonusesOf(owner),
  ...liveCampaigns(state).filter((c) => c.kind === CAMPAIGN.TASK && appliesTo(c, owner)).map((c) => ({
    id: c.id, name: c.name, amount: c.amount, per: c.per, on: c.on, later: c.later,
    from: c.from, until: c.until, offTasks: c.offTasks, company: true,
  })),
];
/** Whether a task was left out of a campaign. */
const leftOut = (bonus, owner, taskId) => (bonus.offTasks ?? []).includes(taskKey(owner.id, taskId));
/** The campaigns paying for `on` at the instant `at`, on the client's clock,
 *  that this task was not left out of. */
const campaignsAt = (state, owner, taskId, rule, on, at) => {
  const day = dayOnClock(rule, at);
  return campaignsOf(state, owner).filter((b) => b.on === on && runsOn(b, day) && !leftOut(b, owner, taskId));
};

/** One line written for a campaign, for one task. */
const campaignLine = (owner, taskId, bonus, cents) => ({
  cents, kind: EARNING.BONUS, taskIds: [taskId], status: PAY.PAID,
  bonusId: bonus.id, later: bonus.later,
  ...(bonus.on === BONUS_ON.COMPLETION ? { onCompletion: true } : { onAcceptance: true }),
  note: `${bonusName(bonus)} · ${taskLabel(owner, taskId)}`,
});

/**
 * What a task earns by being handed in, written or brought back.
 *
 * Its completion price: the line it already has, paid again and, where this
 * app wrote it, at the price and date of this hand-in; or a fresh one. A
 * second line from a ledger that somehow holds two is deleted, so the task is
 * never paid twice. The campaigns paying on completion: the lines it already
 * has, paid again (a per-hour one priced from its hours now), and a fresh one
 * for each campaign running at `at` that it has none from.
 */
const completeTask = (state, owner, taskId, at, now, nextId, rule) => {
  if (unpaidHere(owner, taskId)) return state;
  let next = state;
  const price = completionPrice(owner);
  const [keep, ...extra] = priceLines(next.earnings, taskId);
  const paidMs = paidMsOf(next, owner, taskId, now);
  const campaigns = new Map(campaignsOf(next, owner).map((b) => [b.id, b]));
  const gone = new Set(extra.map((e) => e.id));
  const paid = [];
  const fresh = new Map();
  if (keep) {
    const ours = String(keep.note ?? "").startsWith(COMPLETED);
    if (ours && price === null) gone.add(keep.id);
    else {
      paid.push(keep.id);
      if (ours) fresh.set(keep.id, { cents: Math.round(price * 100), at });
    }
  }
  const had = new Set();
  for (const e of soleRewardsFor(next.earnings, taskId)) {
    if (!isCompletion(e) || !e.bonusId) continue;
    had.add(e.bonusId);
    paid.push(e.id);
    const bonus = campaigns.get(e.bonusId);
    if (bonus && bonus.per === "hour") {
      const cents = bonusCents(bonus, paidMs);
      if (cents > 0) fresh.set(e.id, { cents });
      else { gone.add(e.id); paid.pop(); }
    }
  }
  if (gone.size || fresh.size) {
    next = {
      ...next,
      earnings: next.earnings.map((e) => {
        if (gone.has(e.id)) return { ...e, deletedAt: now };
        return fresh.has(e.id) ? { ...e, ...fresh.get(e.id) } : e;
      }),
    };
  }
  next = setPayStateMany(next, paid, PAY.PAID);
  if (!keep && price !== null) {
    next = addEarning(next, owner, {
      cents: Math.round(price * 100), kind: EARNING.PIECE, taskIds: [taskId], status: PAY.PAID,
      onCompletion: true, note: `${COMPLETED}${taskLabel(owner, taskId)}`,
    }, at, nextId());
  }
  for (const bonus of campaignsAt(next, owner, taskId, rule, BONUS_ON.COMPLETION, at)) {
    if (had.has(bonus.id)) continue;
    const cents = bonusCents(bonus, paidMs);
    if (cents > 0) next = addEarning(next, owner, campaignLine(owner, taskId, bonus, cents), at, nextId());
  }
  return next;
};

/**
 * The campaigns paying on acceptance that a task just accepted has no line
 * from yet. One it already has (accepted before, rejected or reopened since)
 * was put back by the answer itself, so a task is paid each campaign once.
 */
const rewardAcceptance = (state, owner, taskId, at, now, nextId, rule) => {
  if (unpaidHere(owner, taskId)) return state;
  let next = state;
  const had = new Set(soleRewardsFor(next.earnings, taskId).map((e) => e.bonusId).filter(Boolean));
  const running = campaignsAt(next, owner, taskId, rule, BONUS_ON.ACCEPTANCE, at).filter((b) => !had.has(b.id));
  if (running.length === 0) return next;
  const paidMs = paidMsOf(next, owner, taskId, now);
  for (const bonus of running) {
    const cents = bonusCents(bonus, paidMs);
    if (cents > 0) next = addEarning(next, owner, campaignLine(owner, taskId, bonus, cents), at, nextId());
  }
  return next;
};

/**
 * How every reward line this file writes begins, which is what tells one
 * apart from a line somebody typed. Only these are ever re-priced: an amount
 * you entered yourself is a fact you were told, not arithmetic to redo.
 */
const WRITTEN = "Accepted · ";
const writtenHere = (earning) => String(earning?.note ?? "").startsWith(WRITTEN);

/** What the reward line should say it was for, so the ledger reads without
 *  having to be cross-referenced against the task list. */
const rewardNote = (project, taskId, billedMs, over = null) => {
  const label = taskLabel(project, taskId);
  if (rewardModel(project) !== REWARD.PER_HOUR) return `${WRITTEN}${label}`;
  const rate = bonusPerHour(project);
  const beyond = over
    ? `, ${formatShortDuration(over.ms)} of it over the limit at ${Math.round(over.factor * 100)}%`
    : "";
  return `${WRITTEN}${label} · ${formatShortDuration(billedMs)} at ${rate}/hr${beyond}`;
};

/**
 * What acceptance should pay for one task right now, as the fields of its
 * reward line, or null where there is nothing to record — no reward model, no
 * price, or no billed time under an hourly bonus.
 */
const rewardLine = (project, taskId, billedMs, over = null) => {
  // Time over a limit pays its share of an hourly bonus, as of the rate.
  const paidMs = over ? billedMs - over.ms + over.ms * over.factor : billedMs;
  const cents = acceptanceCents(project, findTask(project, taskId), paidMs);
  // Zero as well as null: a line worth nothing is not written, here or by
  // `addEarning`, which refuses one.
  if (!cents) return null;
  const hourly = rewardModel(project) === REWARD.PER_HOUR;
  return {
    cents,
    kind: hourly ? EARNING.BONUS : EARNING.PIECE,
    // Hours, not items: a count of one would read as one accepted item and
    // print a per-item price the platform never quoted.
    units: hourly ? null : 1,
    note: rewardNote(project, taskId, billedMs, over),
  };
};

/**
 * The reward a task already has, brought up to date for a second hand-in.
 *
 * The hours may have changed since it was written — that is usually why the
 * task was reopened — so the line written here is re-priced and re-dated the
 * way a fresh one would be. Where the price now comes to nothing the line
 * goes, because a fresh hand-in would not write one.
 *
 * Only one written line is kept. A ledger can already hold two for one task,
 * from builds that wrote a fresh line on every hand-in, and keeping both
 * would pay the task twice; the others are deleted the ordinary way, with a
 * tombstone. Lines somebody typed are left exactly as they are.
 */
const repriceReward = (state, project, taskId, billedMs, own, now, at, over = null) => {
  const [keep, ...extra] = own.filter(writtenHere);
  if (!keep) return state;
  const line = rewardLine(project, taskId, billedMs, over);
  const gone = new Set(extra.map((e) => e.id));
  if (!line) gone.add(keep.id);
  return {
    ...state,
    earnings: (state.earnings ?? []).map((e) => {
      if (gone.has(e.id)) return { ...e, deletedAt: now };
      if (e.id !== keep.id) return e;
      const fresh = { ...e, cents: line.cents, kind: line.kind, note: line.note, at };
      if (line.units) fresh.units = line.units;
      else delete fresh.units;
      return fresh;
    }),
  };
};

/**
 * Hands a batch of tasks in.
 *
 * Tasks already in a state are skipped rather than recorded twice — ticking a
 * row that was submitted last week should not write it a second reward.
 *
 * Whether the hours count as earned here or merely freeze is the project's
 * own answer. Where it is paid as worked, handing the work in is what the
 * money waits for, and it lands — until a rejection, which takes it back.
 * Where it is paid once accepted, nothing has been earned yet: the work is
 * delivered and under review, which is precisely what pending means, and
 * calling it earned would book money that a rejection is about to take
 * straight back out again.
 *
 * The reward is a separate movement either way, and always pending — whether
 * a top-up lands is somebody else's decision and days away. A task that
 * already has a reward of its own (it was handed in before, and reopened)
 * gets no second one: what it has goes back to pending, and the line written
 * here is re-priced. A reward somebody recorded against the task by hand
 * counts as its reward too, and keeps the amount it was given; an adjustment
 * does not count, and is left where it is.
 *
 * `at` is the day the work actually went in; `now` is the clock. They are
 * separate because they answer different questions — `now` is when a running
 * meter stops and so values the hours, `at` dates the hand-in. Stamping the
 * moment the box was ticked put work delivered on a Saturday into the
 * following week whenever the box was ticked after the Monday cutoff, for a
 * reason nothing on screen explained.
 */
export const submitTasks = (state, project, taskIds, now, nextId, at = now) => {
  const owner = liveProject(state, project);
  const open = (taskIds ?? []).filter((id) => isOpenTask(findTask(owner, id)));
  if (open.length === 0) return state;

  let next = state;
  const settling = [];
  const rewards = [];

  for (const taskId of open) {
    // A meter still going on the task stops here, at the click, exactly as
    // Stop would stop it — and before the hours are valued, so the reward is
    // priced on what was handed in. Left running, it went on counting on work
    // that could take no more time: an hour later the task read an hour
    // longer, and the money for that hour was counted as the task's pay.
    // A paused sitting is closed the same way, which adds no time to it.
    for (const s of sessionsUnder(next, owner.id, taskId)) {
      if (isOpen(s)) next = stopSession(next, s.id, now);
    }
    const billedMs = billedMsForTask(next, owner.id, taskId, now);
    const over = overLimitFor(owner, paidUnder(next, owner.id, taskId), now);
    // Every session under the task, whatever state it is in. The task's state
    // decides what its money is worth, so moving them all leaves no row behind
    // disagreeing with the rest of the batch.
    for (const s of sessionsUnder(next, owner.id, taskId)) settling.push(s.id);
    // What it earns for being handed in, whatever the answer turns out to be.
    if (nextId) next = completeTask(next, owner, taskId, at, now, nextId, payPeriodFor(next, owner));
    // Unpaid work is handed in like any other, and earns nothing for it.
    if (unpaidHere(owner, taskId)) continue;

    const own = soleRewardsFor(next.earnings, taskId).filter(isReward);
    if (own.length > 0) {
      for (const e of own) rewards.push(e.id);
      next = repriceReward(next, owner, taskId, billedMs, own, now, at, over);
      continue;
    }
    const line = rewardLine(owner, taskId, billedMs, over);
    if (line) {
      next = addEarning(next, owner, {
        ...line, taskIds: [taskId], status: PAY.PENDING,
      }, at, nextId());
    }
  }

  next = setPayStateMany(
    next, settling, paysOnAcceptance(owner) ? PAY.PENDING : PAY.PAID,
  );
  next = setPayStateMany(next, rewards, PAY.PENDING);
  return setTaskStateMany(next, owner.id, open, TASK.SUBMITTED, at);
};

/**
 * The answer came back.
 *
 * Both the reward and the hours move with it, in the same direction, because
 * under a single per-accepted payment they are one piece of money that
 * happens to be recorded in two places. Yes pays them; no cancels them.
 *
 * Everything the task owns moves, including records already in the state
 * being asked for — which is what makes a wrong answer undoable. Re-answering
 * is idempotent rather than cumulative, so a second click changes nothing and
 * the opposite click puts it all back.
 *
 * A reward shared across many tasks is the one exception, as always: it is
 * not this task's to settle or to cancel, and `soleRewardsFor` leaves it be.
 */
export const answerTasks = (state, project, taskIds, answer, at, nextId = null) => {
  const ids = taskIds ?? [];
  if (ids.length === 0) return state;
  const owner = liveProject(state, project);
  const rule = nextId ? payPeriodFor(state, owner) : null;
  let next = state;
  const moving = [];

  for (const taskId of ids) {
    // A task answered straight from open was handed in by the answer: what
    // handing it in earns is written now, as `submitTasks` would have.
    if (nextId && isOpenTask(findTask(owner, taskId))) {
      next = completeTask(next, owner, taskId, at, at, nextId, rule);
    }
    // What it earned by being handed in stays whatever the answer.
    for (const e of soleRewardsFor(next.earnings ?? [], taskId)) if (!isCompletion(e)) moving.push(e.id);
    for (const s of sessionsUnder(next, project.id, taskId)) moving.push(s.id);
  }

  next = setPayStateMany(
    next, moving, answer === TASK.ACCEPTED ? PAY.PAID : PAY.CANCELLED,
  );
  next = setTaskStateMany(next, project.id, ids, answer, at);
  if (nextId && answer === TASK.ACCEPTED) {
    for (const taskId of ids) next = rewardAcceptance(next, owner, taskId, at, at, nextId, rule);
  }
  return next;
};

/**
 * A bonus for each of these tasks, on top of its price, for being accepted:
 * "+$100 an accepted task this week". It is its own line, so the task's price
 * stays what it is, and it can arrive on a payday of its own (`payday`, a date
 * on the client's clock), as such a bonus usually comes a week or so after
 * the task's money. Without one it rides with the task.
 *
 * Only tasks accepted get one, and the line is the task's: rejecting the task
 * cancels it, accepting again puts it back, and reopening leaves it pending,
 * as with the rest of the task's money. Handing the task in again does not
 * take it for the task's reward.
 */
export const addAcceptanceBonus = (state, project, taskIds, { cents, payday = null, note = "" }, at, nextId) => {
  const owner = liveProject(state, project);
  let next = state;
  for (const taskId of taskIds ?? []) {
    if (!isAccepted(findTask(owner, taskId)) || unpaidHere(owner, taskId)) continue;
    next = addEarning(next, owner, {
      cents, kind: EARNING.BONUS, taskIds: [taskId], status: PAY.PAID, payday, onAcceptance: true,
      note: note.trim() || `Acceptance bonus · ${taskLabel(owner, taskId)}`,
    }, at, nextId());
  }
  return next;
};

/**
 * Puts tasks back to open so they take time again.
 *
 * Reopening a task that was ANSWERED takes back what the answer did. An
 * acceptance paid the hours and the reward because the work had been taken,
 * and a rejection cancelled them because it had not; a task that is open
 * again has no answer, so neither stands. Its sessions and its own reward go
 * back to pending — owed, not earned — and stay there until it is accepted
 * again. Reopening an accepted task by mistake therefore subtracts what the
 * acceptance added, rather than leaving that money counted against work that
 * is officially unfinished.
 *
 * The reward is kept, not cancelled or dropped: handing the task in again
 * finds it and re-prices it rather than writing a second one, so the task is
 * never owed twice.
 *
 * A task that was only handed in has had no answer to take back. Its money is
 * left exactly where submitting put it.
 *
 * A reward shared across many tasks is not this task's to withdraw, the same
 * as it is not this task's to settle.
 */
export const reopenTasks = (state, project, taskIds, now) => {
  const ids = taskIds ?? [];
  const owner = liveProject(state, project);
  const withdrawn = [];
  for (const taskId of ids) {
    const task = findTask(owner, taskId);
    if (isOpenTask(task)) continue;
    // Open again, it is not handed in, so what handing it in earned waits for
    // the next hand-in, which pays the same lines again.
    for (const e of soleRewardsFor(state.earnings, taskId)) if (isCompletion(e)) withdrawn.push(e.id);
    if (!isAccepted(task) && !isRejected(task)) continue;
    for (const s of sessionsUnder(state, owner.id, taskId)) withdrawn.push(s.id);
    for (const e of soleRewardsFor(state.earnings, taskId)) if (!isCompletion(e)) withdrawn.push(e.id);
  }
  const next = withdrawn.length === 0 ? state : setPayStateMany(state, withdrawn, PAY.PENDING);
  return setTaskStateMany(next, owner.id, ids, null, now);
};

/**
 * Works out every handed-in task's acceptance pay again from what the project
 * pays now, for a change of pay model that reaches the past.
 *
 * A line this app wrote is priced afresh, keeping its date and whether it was
 * paid, or taken off where the project no longer pays it. A task that has no
 * reward at all gets one, standing where the task stands: pending while it is
 * submitted, paid once accepted, cancelled when rejected. A line somebody typed
 * is theirs, and a task that has one gets no second.
 */
const STANDS = {
  [TASK.SUBMITTED]: PAY.PENDING, [TASK.ACCEPTED]: PAY.PAID, [TASK.CANCELLED]: PAY.CANCELLED,
};
export const repriceRewards = (state, projectId, now, nextId) => {
  const project = (state.projects ?? []).find((p) => p.id === projectId);
  if (!project) return state;
  let next = state;
  for (const task of project.tasks ?? []) {
    if (isOpenTask(task) || isUnpaidTask(task)) continue;
    const billedMs = billedMsForTask(next, projectId, task.id, now);
    const over = overLimitFor(project, paidUnder(next, projectId, task.id), now);
    const own = soleRewardsFor(next.earnings, task.id).filter(isReward);
    if (own.length > 0) {
      const keep = own.find(writtenHere);
      if (keep) next = repriceReward(next, project, task.id, billedMs, own, now, keep.at, over);
      continue;
    }
    const line = rewardLine(project, task.id, billedMs, over);
    if (!line) continue;
    next = addEarning(next, project, {
      ...line, taskIds: [task.id], status: STANDS[taskState(task)],
    }, task.submittedAt ?? task.stateAt ?? now, nextId());
  }
  return next;
};

/**
 * Brings the hourly bonuses already written for a project's handed-in tasks
 * up to date with its time limit.
 *
 * A bonus is written once, at the hand-in, from the time over the limit then
 * in force. A limit changed for the whole project, the past included, reaches
 * those tasks too, and their bonuses are priced again from it, each keeping
 * its date. Only lines this app wrote: one typed in keeps what it was given.
 */
export const repriceHourlyRewards = (state, projectId, now) => {
  const project = (state.projects ?? []).find((p) => p.id === projectId);
  if (!project || rewardModel(project) !== REWARD.PER_HOUR) return state;
  let next = state;
  for (const task of project.tasks ?? []) {
    if (isOpenTask(task) || isUnpaidTask(task)) continue;
    const own = soleRewardsFor(next.earnings, task.id).filter(isReward);
    const keep = own.find(writtenHere);
    if (!keep) continue;
    const billedMs = billedMsForTask(next, projectId, task.id, now);
    const over = overLimitFor(project, paidUnder(next, projectId, task.id), now);
    next = repriceReward(next, project, task.id, billedMs, own, now, keep.at, over);
  }
  return next;
};

/**
 * The completion price brought to every task already handed in, for a price
 * set or changed with the past included: a line this app wrote is priced
 * afresh, keeping its date and state, or taken off where there is no price
 * now; a task with none gets one, paid, dated when it was handed in. Rejected
 * tasks are handed in too, and are paid it the same.
 */
export const applyCompletionToPast = (state, projectId, now, nextId) => {
  const project = (state.projects ?? []).find((p) => p.id === projectId);
  if (!project) return state;
  const price = completionPrice(project);
  let next = state;
  for (const task of project.tasks ?? []) {
    if (isOpenTask(task) || isUnpaidTask(task)) continue;
    const [keep, ...extra] = priceLines(next.earnings, task.id);
    const gone = new Set(extra.map((e) => e.id));
    const ours = keep && String(keep.note ?? "").startsWith(COMPLETED);
    if (ours && price === null) gone.add(keep.id);
    if (gone.size || (ours && price !== null)) {
      next = {
        ...next,
        earnings: next.earnings.map((e) => {
          if (gone.has(e.id)) return { ...e, deletedAt: now };
          return ours && price !== null && e.id === keep.id ? { ...e, cents: Math.round(price * 100) } : e;
        }),
      };
    }
    if (!keep && price !== null) {
      next = addEarning(next, project, {
        cents: Math.round(price * 100), kind: EARNING.PIECE, taskIds: [task.id], status: PAY.PAID,
        onCompletion: true, note: `${COMPLETED}${taskLabel(project, task.id)}`,
      }, task.submittedAt ?? task.stateAt ?? now, nextId());
    }
  }
  return next;
};

/**
 * The tasks a campaign would have paid had it been set up in time, and that it
 * has not: accepted within its days, for one paying on acceptance; handed in
 * within them, rejected included, for one paying on completion. Read on the
 * client's clock, as the campaign's days are.
 */
export const bonusMissedBy = (state, project, bonusId) => {
  const owner = liveProject(state, project);
  const bonus = campaignsOf(state, owner).find((b) => b.id === bonusId);
  if (!bonus) return [];
  const rule = payPeriodFor(state, owner);
  return (owner.tasks ?? []).filter((task) => {
    if (task.deletedAt || isUnpaidTask(task) || leftOut(bonus, owner, task.id)) return false;
    const when = bonus.on === BONUS_ON.COMPLETION
      ? (isOpenTask(task) ? null : task.submittedAt ?? task.stateAt)
      : (isAccepted(task) ? task.stateAt : null);
    if (!Number.isFinite(when) || !runsOn(bonus, dayOnClock(rule, when))) return false;
    return !soleRewardsFor(state.earnings, task.id).some((e) => e.bonusId === bonus.id);
  }).map((task) => task.id);
};

/** Pays a campaign to the tasks `bonusMissedBy` finds, each line dated when its
 *  task got there, so it lands on the payday it would have. */
export const applyBonusToPast = (state, project, bonusId, now, nextId) => {
  const owner = liveProject(state, project);
  const bonus = campaignsOf(state, owner).find((b) => b.id === bonusId);
  if (!bonus) return state;
  let next = state;
  for (const taskId of bonusMissedBy(state, owner, bonusId)) {
    const task = findTask(owner, taskId);
    const when = bonus.on === BONUS_ON.COMPLETION ? task.submittedAt ?? task.stateAt : task.stateAt;
    const cents = bonusCents(bonus, paidMsOf(next, owner, taskId, now));
    if (cents > 0) next = addEarning(next, owner, campaignLine(owner, taskId, bonus, cents), when, nextId());
  }
  return next;
};

/**
 * Count a task for a task campaign again (`on`), or leave it out: its line for
 * the campaign is deleted (soft, like every line), and it gets none again
 * until it is counted. Counted again, it is paid the campaign as if it had
 * never been left out. For a project's own campaign or its company's.
 */
export const setTaskInCampaign = (state, project, bonusId, taskId, on, now, nextId) => {
  const owner = liveProject(state, project);
  const key = taskKey(owner.id, taskId);
  const flip = (values) => {
    const rest = (values ?? []).filter((v) => v !== key);
    return on ? rest : [...rest, key];
  };
  let next;
  if ((owner.bonuses ?? []).some((b) => b.id === bonusId)) {
    next = {
      ...state,
      projects: state.projects.map((p) => (p.id !== owner.id ? p : {
        ...p, bonuses: p.bonuses.map((b) => (b.id === bonusId ? { ...b, offTasks: flip(b.offTasks) } : b)),
      })),
    };
  } else if ((state.campaigns ?? []).some((c) => c.id === bonusId && !c.deletedAt)) {
    next = {
      ...state,
      campaigns: state.campaigns.map((c) => (c.id === bonusId ? { ...c, offTasks: flip(c.offTasks) } : c)),
    };
  } else return state;
  if (on) return applyBonusToPast(next, liveProject(next, owner), bonusId, now, nextId);
  return {
    ...next,
    earnings: (next.earnings ?? []).map((e) => (!e.deletedAt && e.bonusId === bonusId
      && (e.taskIds ?? []).length === 1 && e.taskIds[0] === taskId ? { ...e, deletedAt: now } : e)),
  };
};

/* ── unpaid work ──────────────────────────────────────────────────────────── */

/** A line this file wrote for a task: its completion price, a campaign's
 *  money, or its acceptance reward. Those are arithmetic, and unpaid work has
 *  none; a line somebody typed is a fact they were told, and stays. */
const writtenForTask = (earning) => writtenHere(earning) || Boolean(earning.bonusId)
  || (isCompletion(earning) && String(earning.note ?? "").startsWith(COMPLETED));

/** A task or session with the flag set, or without it at all: paid is the
 *  default, so it is never stored as `unpaid: false`. */
const markedUnpaid = (record, unpaid) => {
  const copy = { ...record };
  if (unpaid) copy.unpaid = true;
  else delete copy.unpaid;
  return copy;
};

/**
 * Marks a task unpaid, or paid again.
 *
 * Unpaid, it earns nothing: the lines this app wrote for it go (a line typed
 * by hand stays), its hours price at nothing, and handing it in writes none.
 * Paid again after it was handed in, it is paid what handing it in and its
 * answer would have paid, dated when they happened, as if it had never been
 * marked.
 */
export const setTaskUnpaid = (state, project, taskId, unpaid, now, nextId) => {
  const owner = liveProject(state, project);
  const task = findTask(owner, taskId);
  if (!task || isUnpaidTask(task) === Boolean(unpaid)) return state;
  let next = {
    ...state,
    projects: state.projects.map((p) => (p.id !== owner.id ? p : {
      ...p,
      tasks: (p.tasks ?? []).map((t) => {
        return t.id === taskId ? markedUnpaid(t, unpaid) : t;
      }),
    })),
  };
  if (unpaid) {
    const gone = new Set(soleRewardsFor(next.earnings ?? [], taskId).filter(writtenForTask).map((e) => e.id));
    if (gone.size === 0) return next;
    return { ...next, earnings: next.earnings.map((e) => (gone.has(e.id) ? { ...e, deletedAt: now } : e)) };
  }
  if (isOpenTask(task) || !nextId) return next;
  const live = liveProject(next, owner);
  const rule = payPeriodFor(next, live);
  const handed = task.submittedAt ?? task.stateAt ?? now;
  next = completeTask(next, live, taskId, handed, now, nextId, rule);
  if (soleRewardsFor(next.earnings ?? [], taskId).filter(isReward).length === 0) {
    const over = overLimitFor(live, paidUnder(next, live.id, taskId), now);
    const line = rewardLine(live, taskId, billedMsForTask(next, live.id, taskId, now), over);
    if (line) {
      next = addEarning(next, live, { ...line, taskIds: [taskId], status: STANDS[taskState(task)] }, handed, nextId());
    }
  }
  if (isAccepted(task)) next = rewardAcceptance(next, live, taskId, task.stateAt ?? now, now, nextId, rule);
  return next;
};

/**
 * Marks sessions unpaid, or paid again.
 *
 * Their hours earn nothing, and a task already handed in has what its hours
 * price brought up to date: its hourly reward and its campaigns by the hour,
 * each keeping its date. A campaign line that comes to nothing goes.
 */
export const setSessionsUnpaid = (state, sessionIds, unpaid, now) => {
  const ids = new Set(sessionIds ?? []);
  const touched = new Map();
  let next = {
    ...state,
    sessions: (state.sessions ?? []).map((s) => {
      if (!ids.has(s.id) || isUnpaidSession(s) === Boolean(unpaid)) return s;
      if (s.taskId) touched.set(`${s.projectId}|${s.taskId}`, [s.projectId, s.taskId]);
      return markedUnpaid(s, unpaid);
    }),
  };
  for (const [projectId, taskId] of touched.values()) {
    const owner = (next.projects ?? []).find((p) => p.id === projectId);
    const task = findTask(owner, taskId);
    if (!owner || !task || isOpenTask(task) || isUnpaidTask(task)) continue;
    const own = soleRewardsFor(next.earnings ?? [], taskId).filter(isReward);
    const keep = own.find(writtenHere);
    if (keep && rewardModel(owner) === REWARD.PER_HOUR) {
      const over = overLimitFor(owner, paidUnder(next, projectId, taskId), now);
      next = repriceReward(next, owner, taskId, billedMsForTask(next, projectId, taskId, now), own, now, keep.at, over);
    }
    const paidMs = paidMsOf(next, owner, taskId, now);
    const campaigns = new Map(campaignsOf(next, owner).map((b) => [b.id, b]));
    const mine = new Set(soleRewardsFor(next.earnings ?? [], taskId).map((e) => e.id));
    next = {
      ...next,
      earnings: next.earnings.map((e) => {
        const bonus = mine.has(e.id) && e.bonusId ? campaigns.get(e.bonusId) : null;
        if (!bonus || bonus.per !== "hour") return e;
        const cents = bonusCents(bonus, paidMs);
        return cents > 0 ? { ...e, cents } : { ...e, deletedAt: now };
      }),
    };
  }
  return next;
};
