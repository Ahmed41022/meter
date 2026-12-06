import { describe, it, expect } from "vitest";
import {
  answerTasks, applyBonusToPast, applyCompletionToPast, bonusMissedBy, reopenTasks, submitTasks,
} from "../src/domain/settle.js";
import { PAY, payStateOf } from "../src/domain/earnings.js";
import {
  BONUS_ON, BONUS_PER, bonusCents, bonusesAt, completionPrice, normaliseBonus, runsOn, shiftPayday,
} from "../src/domain/bonuses.js";
import { forecastRows } from "../src/domain/payout.js";
import { nextPaydays, paydayFor } from "../src/domain/payPeriod.js";
import { TASK } from "../src/domain/taskState.js";

const H = 3_600_000;
const DAY = 24 * H;
// Wednesday 2 December 2026, 10:00 in Cairo.
const T = new Date(2026, 11, 2, 10).getTime();
// His Alignerr schedule: work in before Monday 03:00, paid the Friday after next.
const RULE = { kind: "weekly", cutoff: 1, payday: 5, after: 1, closesAt: 180 };

const project = (extra = {}) => ({
  id: "p", name: "Code Behavior", company: "Alignerr", currentRate: 0, perTask: 400, onCompletion: 100,
  paysOnAcceptance: true, currency: "USD", createdAt: T - 30 * DAY, tasks: [
    { id: "t1", label: "Task 1", createdAt: T - 10 * DAY },
    { id: "t2", label: "Task 2", createdAt: T - 10 * DAY },
  ],
  ...extra,
});
const ledger = (p = project()) => ({
  projects: [p],
  sessions: p.tasks.map((t, i) => ({
    id: `s${i}`, projectId: p.id, taskId: t.id, kind: "billed", rate: p.currentRate, currency: "USD",
    createdAt: T - 2 * DAY + i * 4 * H, segments: [{ startedAt: T - 2 * DAY + i * 4 * H, endedAt: T - 2 * DAY + i * 4 * H + 3 * H }],
    closedAt: T - 2 * DAY + i * 4 * H + 3 * H, deletedAt: null,
    ...(p.paysOnAcceptance ? { status: "pending" } : {}),
  })),
  earnings: [],
  companies: [{ id: "co", name: "Alignerr", payPeriod: RULE, createdAt: 1, deletedAt: null }],
});
const ids = () => { let n = 0; return () => `e${++n}`; };
const lines = (s, taskId) => s.earnings.filter((e) => !e.deletedAt && (e.taskIds ?? []).includes(taskId));
const live = (s, taskId) => lines(s, taskId).filter((e) => payStateOf(e) !== PAY.CANCELLED);
const sum = (list) => list.reduce((a, e) => a + e.cents, 0);
const p0 = (s) => s.projects[0];
/** What Upcoming payments lists for a task: [date, cents] for each line. */
const upcoming = (s, taskId, now) => {
  const { due, waiting } = forecastRows(s, now);
  return [...due, ...waiting].flatMap((r) => r.tasks.filter((t) => t.taskId === taskId)
    .map((t) => [r.date, t.cents, t.part]));
};

describe("a completion price", () => {
  it("reads a number above zero and nothing else", () => {
    expect(completionPrice({ onCompletion: 100 })).toBe(100);
    for (const v of [0, -5, "x", null, undefined]) expect(completionPrice({ onCompletion: v })).toBeNull();
  });

  it("is paid on hand-in, and a rejection leaves it while it cancels the rest", () => {
    const id = ids();
    let s = submitTasks(ledger(), project(), ["t1"], T, id);
    const done = lines(s, "t1").find((e) => e.onCompletion);
    expect(done).toMatchObject({ cents: 10000, status: PAY.PAID, note: "Completed · Task 1" });
    expect(sum(lines(s, "t1"))).toBe(50000);
    s = answerTasks(s, p0(s), ["t1"], TASK.CANCELLED, T + DAY, id);
    expect(live(s, "t1").map((e) => e.cents)).toEqual([10000]);
    // Accepting after all puts the rest back, and the completion line is the same one.
    s = answerTasks(s, p0(s), ["t1"], TASK.ACCEPTED, T + DAY, id);
    expect(sum(live(s, "t1"))).toBe(50000);
    expect(lines(s, "t1").filter((e) => e.onCompletion)).toHaveLength(1);
  });

  it("waits again while the task is reopened, and the next hand-in pays the same line", () => {
    const id = ids();
    let s = submitTasks(ledger(), project(), ["t1"], T, id);
    s = answerTasks(s, p0(s), ["t1"], TASK.CANCELLED, T + DAY, id);
    s = reopenTasks(s, p0(s), ["t1"], T + DAY);
    expect(lines(s, "t1").find((e) => e.onCompletion).status).toBe(PAY.PENDING);
    s = submitTasks(s, p0(s), ["t1"], T + 2 * DAY, id);
    const done = lines(s, "t1").filter((e) => e.onCompletion);
    expect(done).toHaveLength(1);
    expect(payStateOf(done[0])).toBe(PAY.PAID);
    expect(done[0].at).toBe(T + 2 * DAY);
  });

  it("is written by an answer straight from open", () => {
    const s = answerTasks(ledger(), project(), ["t1"], TASK.CANCELLED, T, ids());
    expect(live(s, "t1").map((e) => [e.cents, e.onCompletion])).toEqual([[10000, true]]);
  });

  it("is not written where the project has none, and a reopen of a task only handed in leaves the rest", () => {
    const id = ids();
    let s = submitTasks(ledger(project({ onCompletion: null })), project({ onCompletion: null }), ["t1"], T, id);
    expect(lines(s, "t1").some((e) => e.onCompletion)).toBe(false);
    s = reopenTasks(s, p0(s), ["t1"], T);
    expect(lines(s, "t1").map((e) => e.status)).toEqual([PAY.PENDING]);
  });

  it("lands on the payday of the answer, a rejection's as much as an acceptance's", () => {
    const id = ids();
    let s = submitTasks(ledger(), project(), ["t1", "t2"], T, id);
    s = answerTasks(s, p0(s), ["t1"], TASK.CANCELLED, T + DAY, id);
    s = answerTasks(s, p0(s), ["t2"], TASK.ACCEPTED, T + DAY, id);
    const day = paydayFor(RULE, T + DAY).date;
    expect(upcoming(s, "t1", T + DAY)).toEqual([[day, 10000, "completion"]]);
    expect(upcoming(s, "t2", T + DAY).reduce((a, [d, c]) => (d === day ? a + c : a), 0)).toBe(50000);
  });

  it("on an hourly project paid as worked, a rejection keeps it and takes the hours", () => {
    const p = project({ currentRate: 40, perTask: null, onCompletion: 25, paysOnAcceptance: false });
    const id = ids();
    let s = submitTasks(ledger(p), p, ["t1"], T, id);
    const day = paydayFor(RULE, T).date;
    expect(upcoming(s, "t1", T)).toEqual(expect.arrayContaining([[day, 12000, "hours"], [day, 2500, "completion"]]));
    s = answerTasks(s, p0(s), ["t1"], TASK.CANCELLED, T + 9 * DAY, id);
    // Still on the hand-in's payday: where it pays as worked, that is the task's.
    expect(upcoming(s, "t1", T + 9 * DAY)).toEqual([[day, 2500, "completion"]]);
  });

  it("reaches tasks handed in before it was set, rejected ones too, and goes with it", () => {
    const id = ids();
    let s = submitTasks(ledger(project({ onCompletion: null })), project({ onCompletion: null }), ["t1", "t2"], T, id);
    s = answerTasks(s, p0(s), ["t1"], TASK.CANCELLED, T + DAY, id);
    s = { ...s, projects: [{ ...p0(s), onCompletion: 100 }] };
    s = applyCompletionToPast(s, "p", T + 2 * DAY, id);
    expect(live(s, "t1").map((e) => e.cents)).toEqual([10000]);
    expect(lines(s, "t1")[1].at).toBe(T);
    s = { ...s, projects: [{ ...p0(s), onCompletion: 150 }] };
    s = applyCompletionToPast(s, "p", T + 2 * DAY, id);
    expect(live(s, "t2").filter((e) => e.onCompletion).map((e) => e.cents)).toEqual([15000]);
    s = { ...s, projects: [{ ...p0(s), onCompletion: null }] };
    s = applyCompletionToPast(s, "p", T + 2 * DAY, id);
    expect(lines(s, "t1").some((e) => e.onCompletion)).toBe(false);
  });
});

describe("bonus campaigns", () => {
  const dec = { id: "b1", name: "December", amount: 250, per: "task", on: "acceptance", later: 1, from: "2026-12-01", until: "2026-12-31" };

  it("keeps only campaigns that can pay", () => {
    expect(normaliseBonus(dec)).toEqual(dec);
    expect(normaliseBonus({ ...dec, amount: 0 })).toBeNull();
    expect(normaliseBonus({ ...dec, until: "2026-11-30" })).toBeNull();
    expect(normaliseBonus({ ...dec, later: 9 }).later).toBe(3);
    expect(normaliseBonus({ ...dec, id: "" })).toBeNull();
    expect(runsOn(dec, "2026-12-01") && runsOn(dec, "2026-12-31") && !runsOn(dec, "2027-01-01")).toBe(true);
    expect(bonusCents({ ...dec, per: BONUS_PER.HOUR, amount: 10 }, 2.5 * H)).toBe(2500);
    expect(bonusesAt({ bonuses: [dec] }, RULE, BONUS_ON.ACCEPTANCE, T)).toHaveLength(1);
    expect(bonusesAt({ bonuses: [dec] }, RULE, BONUS_ON.COMPLETION, T)).toHaveLength(0);
  });

  it("pays each accepted task once, a payday behind its own, however often it is answered", () => {
    const p = project({ bonuses: [dec] });
    const id = ids();
    let s = submitTasks(ledger(p), p, ["t1"], T, id);
    s = answerTasks(s, p0(s), ["t1"], TASK.ACCEPTED, T + DAY, id);
    const line = () => lines(s, "t1").filter((e) => e.bonusId === "b1");
    expect(line()).toHaveLength(1);
    expect(line()[0]).toMatchObject({ cents: 25000, later: 1, onAcceptance: true, note: "December · Task 1" });
    const own = paydayFor(RULE, T + DAY);
    const after = nextPaydays(RULE, T + DAY, 2)[1].date;
    expect(upcoming(s, "t1", T + DAY)).toEqual(expect.arrayContaining([
      [own.date, 10000, "completion"], [own.date, 40000, "piece"], [after, 25000, "bonus"]]));
    s = answerTasks(s, p0(s), ["t1"], TASK.CANCELLED, T + DAY, id);
    expect(line()[0].status).toBe(PAY.CANCELLED);
    s = answerTasks(s, p0(s), ["t1"], TASK.ACCEPTED, T + DAY, id);
    expect(line()).toHaveLength(1);
    expect(payStateOf(line()[0])).toBe(PAY.PAID);
  });

  it("runs side by side with others, and only within its days", () => {
    const p = project({ bonuses: [dec, { ...dec, id: "b2", name: "Rush", amount: 50, later: 0, from: "2026-12-10" }] });
    const id = ids();
    let s = submitTasks(ledger(p), p, ["t1", "t2"], T, id);
    s = answerTasks(s, p0(s), ["t1"], TASK.ACCEPTED, T + DAY, id);
    s = answerTasks(s, p0(s), ["t2"], TASK.ACCEPTED, T + 9 * DAY, id);
    expect(lines(s, "t1").filter((e) => e.bonusId).map((e) => e.bonusId)).toEqual(["b1"]);
    expect(lines(s, "t2").filter((e) => e.bonusId).map((e) => e.bonusId)).toEqual(["b1", "b2"]);
  });

  it("paying on completion survives a rejection, and per hour pays the task's hours", () => {
    const p = project({ bonuses: [{ ...dec, on: "completion", per: "hour", amount: 20, later: 0 }] });
    const id = ids();
    let s = submitTasks(ledger(p), p, ["t1"], T, id);
    s = answerTasks(s, p0(s), ["t1"], TASK.CANCELLED, T + DAY, id);
    expect(live(s, "t1").map((e) => e.cents).sort()).toEqual([10000, 6000]);
    s = reopenTasks(s, p0(s), ["t1"], T + DAY);
    s = submitTasks(s, p0(s), ["t1"], T + 2 * DAY, id);
    expect(lines(s, "t1").filter((e) => e.bonusId)).toHaveLength(1);
  });

  it("can be given to the tasks it missed, each dated when it got there", () => {
    const id = ids();
    let s = submitTasks(ledger(), project(), ["t1", "t2"], T, id);
    s = answerTasks(s, p0(s), ["t1"], TASK.ACCEPTED, T + DAY, id);
    s = answerTasks(s, p0(s), ["t2"], TASK.CANCELLED, T + DAY, id);
    s = { ...s, projects: [{ ...p0(s), bonuses: [dec] }] };
    expect(bonusMissedBy(s, p0(s), "b1")).toEqual(["t1"]);
    s = applyBonusToPast(s, p0(s), "b1", T + 2 * DAY, id);
    expect(lines(s, "t1").find((e) => e.bonusId).at).toBe(T + DAY);
    expect(bonusMissedBy(s, p0(s), "b1")).toEqual([]);
    s = { ...s, projects: [{ ...p0(s), bonuses: [{ ...dec, on: "completion" }] }] };
    expect(bonusMissedBy(s, p0(s), "b1")).toEqual(["t2"]);
  });

  it("puts money a number of paydays behind, counting from the one it is on", () => {
    const pay = paydayFor(RULE, T);
    const run = nextPaydays(RULE, T, 4);
    expect(shiftPayday(RULE, pay, T, 0)).toBe(pay);
    expect(shiftPayday(RULE, pay, T, 3).date).toBe(run[3].date);
  });
});
