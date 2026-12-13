import { describe, it, expect } from "vitest";
import {
  agoWords, dailyStrip, lastWorkedAt, owedTo, taskCounts,
} from "../src/domain/projectCard.js";

const H = 3_600_000;
const at = (y, m, d, h = 12) => new Date(y, m - 1, d, h).getTime();
const sitting = (id, start, hours, extra = {}) => ({
  id, projectId: "p", kind: "billed", createdAt: start, closedAt: start + hours * H, deletedAt: null,
  segments: [{ startedAt: start, endedAt: start + hours * H }], ...extra,
});

describe("task counts on a project card", () => {
  it("counts tasks by the stage the Tasks tab gives them", () => {
    const project = {
      id: "p", paysOnAcceptance: true,
      tasks: [
        { id: "a" }, { id: "b" },
        { id: "c", state: "submitted" },
        { id: "d", state: "accepted" },
        { id: "e", state: "cancelled" },
      ],
    };
    expect(taskCounts(project)).toEqual({ open: 2, review: 1, done: 1, rejected: 1, total: 5 });
  });

  it("calls handed-in work done where no money waits on a decision", () => {
    const project = { id: "p", tasks: [{ id: "a", state: "submitted" }] };
    expect(taskCounts(project)).toMatchObject({ review: 0, done: 1 });
  });
});

describe("what a project is still owed", () => {
  const line = (projectId, cents) => ({ projectId, cents });
  const pay = {
    overdue: [{ date: "2026-12-01", currency: "USD", cents: 50_00, tasks: [line("p", 30_00), line("q", 20_00)] }],
    due: [
      { date: "2026-12-19", currency: "USD", cents: 70_00, tasks: [line("p", 70_00)] },
      { date: "2026-12-19", currency: "EUR", cents: 12_00, tasks: [line("p", 12_00)] },
      { date: "2026-12-26", currency: "USD", cents: 40_00, tasks: [line("q", 40_00)] },
      { date: "2027-01-02", currency: "USD", cents: 5_00, tasks: [line("p", 5_00)] },
    ],
    waiting: [{ date: "2026-12-19", currency: "USD", cents: 99_00, tasks: [line("p", 99_00)] }],
  };

  it("adds up its own lines of every dated payment, overdue and coming, per currency", () => {
    const { owed, overdue, next } = owedTo(pay, "p");
    expect(owed).toEqual({ USD: 105_00, EUR: 12_00 });
    expect(overdue).toEqual({ USD: 30_00 });
    expect(next).toEqual({ date: "2026-12-19", cents: { USD: 70_00, EUR: 12_00 } });
  });

  it("leaves out money still waiting on a decision, and other projects' paydays", () => {
    expect(owedTo(pay, "q")).toEqual({
      owed: { USD: 60_00 }, overdue: { USD: 20_00 }, next: { date: "2026-12-26", cents: { USD: 40_00 } },
    });
  });

  it("takes its share of only the rest of a partly paid payment", () => {
    const partly = {
      overdue: [{ date: "2026-12-01", currency: "USD", cents: 25_00, partial: { expectedCents: 100_00, receivedCents: 75_00 },
        tasks: [line("p", 60_00), line("q", 40_00)] }],
      due: [],
    };
    expect(owedTo(partly, "p")).toEqual({ owed: { USD: 15_00 }, overdue: { USD: 15_00 }, next: null });
  });

  it("is nothing without a forecast", () => {
    expect(owedTo(null, "p")).toEqual({ owed: {}, overdue: {}, next: null });
  });
});

describe("the last fortnight", () => {
  it("counts each day's hours by overlap, today last", () => {
    const now = at(2026, 12, 13, 15);
    const strip = dailyStrip([
      sitting("a", at(2026, 12, 13, 9), 2),
      sitting("b", at(2026, 12, 11, 23), 2), // one hour each side of midnight
      sitting("c", at(2026, 11, 1), 3), // long before
    ], now);
    expect(strip).toHaveLength(14);
    expect(strip[13]).toBe(2 * H);
    expect(strip[12]).toBe(H);
    expect(strip[11]).toBe(H);
    expect(strip.slice(0, 11).every((ms) => ms === 0)).toBe(true);
  });

  it("knows when it was last worked", () => {
    expect(lastWorkedAt([])).toBeNull();
    expect(lastWorkedAt([sitting("a", at(2026, 12, 1), 1), sitting("b", at(2026, 12, 5), 2)]))
      .toBe(at(2026, 12, 5) + 2 * H);
  });

  it("says how long ago in calendar days", () => {
    const now = at(2026, 12, 13, 9);
    expect(agoWords(at(2026, 12, 13, 1), now)).toBe("today");
    expect(agoWords(at(2026, 12, 12, 23), now)).toBe("yesterday");
    expect(agoWords(at(2026, 12, 8), now)).toBe("5 days ago");
    expect(agoWords(at(2026, 11, 20), now)).toBe("3 weeks ago");
    expect(agoWords(at(2026, 9, 1), now)).toBe("3 months ago");
    expect(agoWords(at(2024, 1, 1), now)).toBe("2 years ago");
  });
});
