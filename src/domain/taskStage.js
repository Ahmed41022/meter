/**
 * Where a task stands as a person reads it, which is not quite its stored state.
 *
 * A task handed in is stored as SUBMITTED on every project. What that MEANS
 * depends on how the project pays:
 *
 *  - where some of its money still waits on somebody's decision (the project
 *    pays once accepted, or there is an acceptance price, an acceptance
 *    campaign, or money of the task's still pending), it is IN REVIEW;
 *  - where nothing does (the project pays for work as it is handed in), it is
 *    HANDED IN: done, its money earned and on its way to a payday. Calling it
 *    "in review" there made finished, paid work look as if it were waiting.
 *    Unpaid work (taskState.js) is always handed in: no money waits on it.
 *
 * Accepted and rejected read as they are stored. Handed in and accepted are
 * both DONE, which is how the Tasks tab groups them. A rejection stays possible
 * on both kinds: a platform that pays on hand-in can still turn work down.
 *
 * Separately, a done task is PAID once none of its money is still owed and some
 * of it came: its payday answered paid, or its lines marked paid one by one.
 *
 * Nothing here is stored, so nothing is migrated: change how a project pays and
 * its handed-in tasks read the other way at once.
 */
import { BONUS_ON, bonusesOf } from "./bonuses.js";
import {
  earningsForTask, isPending, paysOnAcceptance, rewardModel,
} from "./earnings.js";
import { paymentHistory, STATUS } from "./payHistory.js";
import { upcomingPay } from "./payout.js";
import { TASK, isUnpaidTask, taskState } from "./taskState.js";

export const STAGE = {
  OPEN: "open", REVIEW: "review", HANDED: "handed", ACCEPTED: "accepted", REJECTED: "rejected",
};

/** What each stage is called on screen, in running text. */
export const STAGE_WORD = {
  [STAGE.OPEN]: "open",
  [STAGE.REVIEW]: "in review",
  [STAGE.HANDED]: "handed in",
  [STAGE.ACCEPTED]: "accepted",
  [STAGE.REJECTED]: "rejected",
};

/** Whether a handed-in task of `project` still waits on a decision for any of
 *  its money. `earnings` are the ledger's live earnings. */
export const awaitsDecision = (project, task, earnings = []) =>
  !isUnpaidTask(task) && (paysOnAcceptance(project)
  || rewardModel(project) !== null
  || bonusesOf(project).some((b) => b.on === BONUS_ON.ACCEPTANCE)
  || earningsForTask(earnings, task?.id).some(isPending));

/** The stage of one task of `project`. */
export const taskStage = (project, task, earnings = []) => {
  switch (taskState(task)) {
    case null: return STAGE.OPEN;
    case TASK.SUBMITTED: return awaitsDecision(project, task, earnings) ? STAGE.REVIEW : STAGE.HANDED;
    case TASK.ACCEPTED: return STAGE.ACCEPTED;
    case TASK.CANCELLED: return STAGE.REJECTED;
    default: return STAGE.OPEN;
  }
};

export const isDone = (stage) => stage === STAGE.HANDED || stage === STAGE.ACCEPTED;

/** The key a task is known by across projects. */
export const taskKeyOf = (projectId, taskId) => `${projectId}:${taskId}`;

const taskLinesOf = (lines, into) => {
  for (const line of lines ?? []) {
    if (line.kind === "task" && line.taskId && line.projectId) into.add(taskKeyOf(line.projectId, line.taskId));
  }
};

/**
 * The tasks whose money has all come: some of it in a payday answered paid or
 * in lines marked paid, and none of it still listed as owed, coming or waiting.
 * A Set of `taskKeyOf` keys.
 */
export const paidTaskKeys = (state, now) => {
  const owed = new Set();
  const pay = upcomingPay(state, now);
  for (const row of [...(pay.overdue ?? []), ...(pay.due ?? []), ...(pay.waiting ?? [])]) taskLinesOf(row.tasks, owed);
  const paid = new Set();
  for (const row of paymentHistory(state, now)) {
    if (row.status === STATUS.PAID) taskLinesOf(row.lines, paid);
    taskLinesOf(row.paidLines, paid);
  }
  for (const key of owed) paid.delete(key);
  return paid;
};
