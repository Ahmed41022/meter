import { describe, it, expect } from "vitest";
import {
  answerTasks, bonusMissedBy, setSessionsUnpaid, setTaskUnpaid, submitTasks,
} from "../src/domain/settle.js";
import { PAY, payStateOf } from "../src/domain/earnings.js";
import { sessionCents } from "../src/domain/sessions.js";
import { pricer } from "../src/domain/terms.js";
import { taskTotals } from "../src/domain/tasks.js";
import { STAGE, taskStage } from "../src/domain/taskStage.js";
import { TASK } from "../src/domain/taskState.js";

const H = 3_600_000;
const DAY = 24 * H;
const T = new Date(2026, 11, 2, 10).getTime();
const RULE = { kind: "weekly", cutoff: 1, payday: 5, after: 1, closesAt: 180 };

/** Hourly at $40, paying once accepted, with a hand-in price, a $5 an hour
 *  campaign on acceptance and a $10 one per task on completion. */
const project = (tasks = [{ id: "t1", label: "Onboarding" }, { id: "t2", label: "Task 2" }]) => ({
  id: "p", name: "Gateway", company: "Larkspur", currentRate: 40, onCompletion: 20, paysOnAcceptance: true,
  currency: "USD", createdAt: T - 30 * DAY,
  bonuses: [
    { id: "hourly", name: "Speed week", amount: 5, per: "hour", on: "acceptance" },
    { id: "done", name: "Push", amount: 10, per: "task", on: "completion" },
  ],
  tasks: tasks.map((t) => ({ createdAt: T - 10 * DAY, ...t })),
});
/** Two sessions of 3 hours on each task. */
const ledger = (p = project()) => ({
  projects: [p],
  sessions: p.tasks.flatMap((t, i) => [0, 1].map((k) => {
    const start = T - 2 * DAY + (i * 2 + k) * 4 * H;
    return {
      id: `${t.id}-s${k}`, projectId: p.id, taskId: t.id, kind: "billed", rate: 40, currency: "USD",
      createdAt: start, closedAt: start + 3 * H, deletedAt: null, segments: [{ startedAt: start, endedAt: start + 3 * H }],
    };
  })),
  earnings: [],
  companies: [{ id: "co", name: "Larkspur", payPeriod: RULE, createdAt: 1, deletedAt: null }],
});
const ids = () => { let n = 0; return () => `e${++n}`; };
const lines = (s, taskId) => s.earnings.filter((e) => !e.deletedAt && (e.taskIds ?? []).includes(taskId)
  && payStateOf(e) !== PAY.CANCELLED);
const sum = (list) => list.reduce((a, e) => a + e.cents, 0);
const hoursCents = (s, taskId) => {
  const price = pricer(s.projects, s.sessions);
  return s.sessions.filter((x) => x.taskId === taskId).reduce((a, x) => a + sessionCents(x, -Infinity, Infinity, T, price), 0);
};
const p0 = (s) => s.projects[0];

describe("an unpaid task", () => {
  it("earns nothing for its hours, its hand-in, its answer or any campaign, and is never in review", () => {
    const id = ids();
    let s = setTaskUnpaid(ledger(), project(), "t1", true, T, id);
    expect(hoursCents(s, "t1")).toBe(0);
    s = submitTasks(s, p0(s), ["t1", "t2"], T, id);
    expect(lines(s, "t1")).toEqual([]);
    // The paid task beside it is paid as before: $20 price and the $10 campaign.
    expect(sum(lines(s, "t2"))).toBe(3000);
    expect(taskStage(p0(s), p0(s).tasks[0], s.earnings)).toBe(STAGE.HANDED);
    expect(taskStage(p0(s), p0(s).tasks[1], s.earnings)).toBe(STAGE.REVIEW);
    s = answerTasks(s, p0(s), ["t1"], TASK.ACCEPTED, T + DAY, id);
    expect(lines(s, "t1")).toEqual([]);
    expect(bonusMissedBy(s, p0(s), "hourly")).not.toContain("t1");
    // Its time still counts.
    expect(taskTotals(p0(s), s.sessions, T).find((r) => r.taskId === "t1")).toMatchObject({ billedMs: 6 * H, billedCents: 0, unpaid: true });
  });

  it("marked after the fact loses what the app wrote and keeps what was typed; paid again, gets it back", () => {
    const id = ids();
    let s = submitTasks(ledger(), project(), ["t1"], T, id);
    s = answerTasks(s, p0(s), ["t1"], TASK.ACCEPTED, T + DAY, id);
    const before = sum(lines(s, "t1"));
    // $20 price + $10 push + 6h at $5.
    expect(before).toBe(6000);
    s = { ...s, earnings: [...s.earnings, { id: "typed", projectId: "p", cents: 700, kind: "bonus", taskIds: ["t1"], at: T, currency: "USD", note: "said by email" }] };
    s = setTaskUnpaid(s, p0(s), "t1", true, T + 2 * DAY, id);
    expect(lines(s, "t1").map((e) => e.id)).toEqual(["typed"]);
    s = setTaskUnpaid(s, p0(s), "t1", false, T + 3 * DAY, id);
    expect(sum(lines(s, "t1"))).toBe(before + 700);
    expect(p0(s).tasks[0].unpaid).toBeUndefined();
  });
});

describe("unpaid sessions on a paid task", () => {
  it("earn nothing, and are left out of what the task's hours price", () => {
    const id = ids();
    let s = setSessionsUnpaid(ledger(), ["t1-s0"], true, T);
    expect(hoursCents(s, "t1")).toBe(3 * 4000);
    s = submitTasks(s, p0(s), ["t1"], T, id);
    s = answerTasks(s, p0(s), ["t1"], TASK.ACCEPTED, T + DAY, id);
    // The $5 an hour campaign pays the 3 paid hours only.
    expect(lines(s, "t1").find((e) => e.bonusId === "hourly").cents).toBe(1500);
  });

  it("marked after the task was answered, reprice its campaign by the hour, and back again", () => {
    const id = ids();
    let s = submitTasks(ledger(), project(), ["t1"], T, id);
    s = answerTasks(s, p0(s), ["t1"], TASK.ACCEPTED, T + DAY, id);
    s = setSessionsUnpaid(s, ["t1-s1"], true, T + 2 * DAY);
    expect(lines(s, "t1").find((e) => e.bonusId === "hourly").cents).toBe(1500);
    expect(s.sessions.find((x) => x.id === "t1-s1").unpaid).toBe(true);
    s = setSessionsUnpaid(s, ["t1-s1"], false, T + 3 * DAY);
    expect(lines(s, "t1").find((e) => e.bonusId === "hourly").cents).toBe(3000);
    expect(s.sessions.find((x) => x.id === "t1-s1").unpaid).toBeUndefined();
  });
});
