import { describe, it, expect } from "vitest";
import {
  STAGE, STAGE_WORD, awaitsDecision, isDone, paidTaskKeys, taskKeyOf, taskStage,
} from "../src/domain/taskStage.js";

const HOUR = 3_600_000;
const at = (d, h = 12) => Date.UTC(2026, 10, d, h);
const NOW = at(17);
const utcWeekly = { kind: "weekly", cutoff: 1, payday: 3, after: 0, closesAt: 0, zone: "UTC" };

/** In before Monday, paid Wednesday, on a UTC clock; hourly at $40. */
const ledger = (tasks, extra = {}, project = {}) => ({
  projects: [{ id: "p", name: "Gateway", company: "Larkspur", currentRate: 40, currency: "USD",
               createdAt: at(1), tasks, ...project }],
  sessions: tasks.map((t, i) => ({
    id: `s${i}`, projectId: "p", kind: "billed", taskId: t.id, rate: 40, currency: "USD",
    deletedAt: null, createdAt: t.submittedAt - 3 * HOUR, closedAt: t.submittedAt - 2 * HOUR,
    segments: [{ startedAt: t.submittedAt - 3 * HOUR, endedAt: t.submittedAt - 2 * HOUR }],
  })),
  earnings: [],
  companies: [{ id: "co:larkspur", name: "Larkspur", payPeriod: utcWeekly, createdAt: at(1), deletedAt: null }],
  payouts: [],
  ...extra,
});
const handedIn = (id, when) => ({ id, label: id, createdAt: at(1), state: "submitted", stateAt: when, submittedAt: when });

describe("where a task stands, as read", () => {
  const asWorked = { id: "p" };
  const t = (state) => ({ id: "t", state });

  it("reads a handed-in task as in review only while some of its money waits on a decision", () => {
    expect(taskStage(asWorked, t("submitted"))).toBe(STAGE.HANDED);
    expect(taskStage({ paysOnAcceptance: true }, t("submitted"))).toBe(STAGE.REVIEW);
    // A campaign paying on acceptance, or money of the task's still pending.
    expect(taskStage({ bonuses: [{ id: "b", amount: 1, per: "task", on: "acceptance" }] }, t("submitted"))).toBe(STAGE.REVIEW);
    expect(taskStage(asWorked, t("submitted"), [{ id: "e", taskIds: ["t"], cents: 500, status: "pending" }])).toBe(STAGE.REVIEW);
    // Settled money of the task's does not make it wait.
    expect(taskStage(asWorked, t("submitted"), [{ id: "e", taskIds: ["t"], cents: 500 }])).toBe(STAGE.HANDED);
    expect(awaitsDecision(asWorked, t("submitted"))).toBe(false);
  });

  it("reads the other states as stored, and calls them what the screen says", () => {
    expect(taskStage(asWorked, t(undefined))).toBe(STAGE.OPEN);
    expect(taskStage(asWorked, t("accepted"))).toBe(STAGE.ACCEPTED);
    expect(taskStage(asWorked, t("cancelled"))).toBe(STAGE.REJECTED);
    expect(STAGE_WORD[STAGE.HANDED]).toBe("handed in");
    expect(STAGE_WORD[STAGE.REVIEW]).toBe("in review");
    expect([STAGE.HANDED, STAGE.ACCEPTED].every(isDone)).toBe(true);
    expect([STAGE.OPEN, STAGE.REVIEW, STAGE.REJECTED].some(isDone)).toBe(false);
  });
});

describe("which tasks are paid", () => {
  const key = taskKeyOf("p", "t1");

  it("is none while the payday is still to come", () => {
    expect(paidTaskKeys(ledger([handedIn("t1", at(12))]), NOW).has(key)).toBe(false);
  });

  it("is a task whose payday was answered paid", () => {
    const paid = { id: "a", client: "Larkspur", currency: "USD", scheduled: "2026-11-18", outcome: "paid",
                   answeredAt: NOW, createdAt: NOW, deletedAt: null };
    expect(paidTaskKeys(ledger([handedIn("t1", at(12))], { payouts: [paid] }), NOW).has(key)).toBe(true);
  });

  it("is a task whose lines were marked paid one by one, and not one cancelled", () => {
    const marked = ledger([{ ...handedIn("t1", at(12)), hoursReceived: true, hoursReceivedOn: "2026-11-18" }]);
    expect(paidTaskKeys(marked, NOW).has(key)).toBe(true);
    const cancelled = { id: "a", client: "Larkspur", currency: "USD", scheduled: "2026-11-18", outcome: "cancelled",
                        answeredAt: NOW, createdAt: NOW, deletedAt: null, receivedCents: 0 };
    expect(paidTaskKeys(ledger([handedIn("t1", at(12))], { payouts: [cancelled] }), NOW).has(key)).toBe(false);
  });
});
