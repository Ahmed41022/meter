import { describe, it, expect } from "vitest";
import {
  CHECK, addCheck, allocateArrived, checkReasons, checkResult, checkSummary, checksOf,
  deleteCheck, editCheckNote, liveChecks, restoreCheck,
} from "../src/domain/checks.js";
import { answerPayouts, livePayouts, restorePayment, snapshotPayment, payoutKey } from "../src/domain/payouts.js";
import { mergeState, collectionKeys } from "../src/domain/merge.js";
import { splitAnswer, upcomingPay } from "../src/domain/payout.js";

const HOUR = 3_600_000;
const at = (d, h = 12) => Date.UTC(2026, 10, d, h);
const NOW = at(17);
const WED = { kind: "weekly", cutoff: 1, payday: 3, after: 0, closesAt: 0, zone: "UTC" };
let n = 0;
const makeId = () => `id${++n}`;

const base = { client: "Larkspur", currency: "USD", kind: CHECK.ARRIVED, paydays: ["2026-11-11"], theirCents: 9000, meterCents: 10000 };

describe("check records", () => {
  it("adds, lists newest first, edits a note and tombstones with updatedAt", () => {
    let s = addCheck({}, { ...base, note: "  hi " }, 100, makeId);
    s = addCheck(s, { ...base, client: "larkspur ", at: 500, note: "" }, 200, makeId);
    s = addCheck(s, { ...base, client: "Other" }, 300, makeId);
    expect(liveChecks(s)).toHaveLength(3);
    const mine = checksOf(s, "LARKSPUR");
    expect(mine.map((c) => c.at)).toEqual([500, 100]);
    expect(mine[1].note).toBe("hi");
    expect(mine[0].note).toBeNull();
    const id = mine[0].id;
    s = editCheckNote(s, id, "second", 600);
    expect(s.checks.find((c) => c.id === id)).toMatchObject({ note: "second", updatedAt: 600 });
    s = deleteCheck(s, id, 700);
    expect(s.checks.find((c) => c.id === id)).toMatchObject({ deletedAt: 700, updatedAt: 700 });
    expect(checksOf(s, "Larkspur")).toHaveLength(1);
    expect(s.checks).toHaveLength(3);
    s = restoreCheck(s, id, 800);
    expect(checksOf(s, "Larkspur")).toHaveLength(2);
  });

  it("refuses what would be a lie, and an absent list is none", () => {
    expect(liveChecks({})).toEqual([]);
    for (const bad of [{ client: " " }, { kind: "x" }, { paydays: [] }, { paydays: ["2026-02-31"] },
      { theirCents: 1.5 }, { theirCents: NaN }, { currency: "" }]) {
      const s = {};
      expect(addCheck(s, { ...base, ...bad }, 1, makeId)).toBe(s);
    }
    expect(addCheck({}, { ...base, theirCents: 1.4 }, 1, makeId).checks).toBeUndefined();
  });

  it("keeps gapAs only on an arrived check", () => {
    const shown = addCheck({}, { ...base, kind: CHECK.SHOWN, gapAs: "owed" }, 1, makeId).checks[0];
    expect(shown.gapAs).toBeNull();
    expect(addCheck({}, { ...base, gapAs: "final" }, 1, makeId).checks[0].gapAs).toBe("final");
  });

  it("results are exact: matched only at zero", () => {
    expect(checkResult({ theirCents: 100, meterCents: 100 })).toEqual({ diffCents: 0, status: "matched" });
    expect(checkResult({ theirCents: 99, meterCents: 100 })).toEqual({ diffCents: -1, status: "short" });
    expect(checkResult({ theirCents: 101, meterCents: 100 })).toEqual({ diffCents: 1, status: "over" });
  });

  it("summarises", () => {
    const list = [
      { theirCents: 1, meterCents: 1, at: 1 }, { theirCents: 0, meterCents: 1, at: 5 },
      { theirCents: 3, meterCents: 1, at: 3 }, { theirCents: 0, meterCents: 2, at: 2 },
    ];
    expect(checkSummary(list)).toMatchObject({ count: 4, matched: 1, short: 2, over: 1 });
    expect(checkSummary(list).last.at).toBe(5);
    expect(checkSummary([])).toEqual({ count: 0, matched: 0, short: 0, over: 0, last: null });
  });
});

describe("allocating money that arrived", () => {
  const row = (scheduled, cents, extra = {}) => ({ scheduled, date: scheduled, cents, ...extra });
  const out = (rows, got, gap, next = "2026-11-25") => allocateArrived(rows, got, gap, next).map((a) => a.fields);

  it("pays exactly what was expected", () => {
    expect(out([row("2026-11-11", 10000)], 10000, null)).toEqual([{ outcome: "paid", receivedNow: 10000 }]);
  });
  it("an overpayment goes to the last row", () => {
    expect(out([row("2026-11-11", 10000), row("2026-11-18", 5000)], 16000, null)).toEqual([
      { outcome: "paid", receivedNow: 10000 }, { outcome: "paid", receivedNow: 6000 },
    ]);
    expect(out([row("2026-11-11", 10000)], 10100, null)).toEqual([{ outcome: "paid", receivedNow: 10100 }]);
  });
  it("short and owed moves the rest to the next payday", () => {
    expect(out([row("2026-11-11", 10000)], 9000, "owed")).toEqual([
      { outcome: "partial", receivedNow: 9000, movedTo: "2026-11-25" },
    ]);
  });
  it("short and final accepts what came, or cancels when nothing did", () => {
    expect(out([row("2026-11-11", 10000)], 9000, "final")).toEqual([{ outcome: "paid", receivedNow: 9000 }]);
    expect(out([row("2026-11-11", 10000)], 0, "final")).toEqual([{ outcome: "cancelled" }]);
  });
  it("fills oldest first whatever order the rows come in", () => {
    const res = allocateArrived([row("2026-11-18", 5000), row("2026-11-11", 10000)], 12000, "owed", "2026-11-25");
    expect(res.map((a) => a.row.scheduled)).toEqual(["2026-11-11", "2026-11-18"]);
    expect(res.map((a) => a.fields)).toEqual([
      { outcome: "paid", receivedNow: 10000 },
      { outcome: "partial", receivedNow: 2000, movedTo: "2026-11-25" },
    ]);
  });
  it("with nothing for a later row and owed, the row is moved with nothing received", () => {
    expect(out([row("2026-11-11", 100), row("2026-11-18", 500)], 100, "owed")[1])
      .toEqual({ outcome: "partial", receivedNow: 0, movedTo: "2026-11-25" });
  });
  it("without a real next payday, owed falls back to the final handling", () => {
    expect(out([row("2026-11-11", 10000)], 9000, "owed", null)).toEqual([{ outcome: "paid", receivedNow: 9000 }]);
  });
  it("a row of several payments is split among them as the notice does", () => {
    const parts = [row("2026-11-04", 3000), row("2026-11-11", 7000)];
    const joined = row("2026-11-11", 10000, { parts });
    const [{ row: r, fields }] = allocateArrived([joined], 5000, "owed", "2026-11-25");
    expect(splitAnswer(r, fields)).toEqual([
      [parts[0], { outcome: "paid", receivedNow: 3000 }],
      [parts[1], { outcome: "partial", receivedNow: 2000, movedTo: "2026-11-25" }],
    ]);
    const [{ row: r2, fields: f2 }] = allocateArrived([joined], 11000, null);
    expect(splitAnswer(r2, f2).map(([, f]) => f.receivedNow)).toEqual([3000, 8000]);
  });
});

/* A real forecast: Larkspur pays Wednesdays, cutoff Monday 00:00 UTC. */
const task = (id, handedIn, extra = {}) => ({
  id, label: id, createdAt: at(1), state: "submitted", stateAt: handedIn, submittedAt: handedIn, ...extra,
});
const sit = (id, taskId, from, to) => ({
  id, projectId: "p", kind: "billed", taskId, rate: 40, currency: "USD", deletedAt: null,
  createdAt: from, closedAt: to, segments: [{ startedAt: from, endedAt: to }],
});
const ledger = (tasks, sessions, over = {}) => ({
  projects: [{ id: "p", name: "Gateway", company: "Larkspur", currentRate: 40, currency: "USD", createdAt: at(1), tasks }],
  sessions, earnings: [],
  companies: [{ id: "co:larkspur", name: "Larkspur", payPeriod: WED, createdAt: at(1), deletedAt: null }],
  payouts: [], ...over,
});

describe("answers an arrived check records", () => {
  it("record, then undo as an edit that restores the earlier state", () => {
    const state = ledger([task("a", at(5)), task("b", at(5, 13))], [sit("s1", "a", at(5, 8), at(5, 9)), sit("s2", "b", at(5, 10), at(5, 11))]);
    const { overdue } = upcomingPay(state, NOW);
    expect(overdue).toHaveLength(1);
    const row = overdue[0];
    const [{ fields }] = allocateArrived([row], row.cents - 500, "final", null);
    const answer = { client: row.company, currency: row.currency, scheduled: row.scheduled, expectedCents: row.cents,
      projectId: "p", ...fields };
    const key = payoutKey(answer.client, answer.currency, answer.scheduled);
    const snap = snapshotPayment(state, answer);
    const done = answerPayouts(state, [answer], NOW, makeId);
    expect(livePayouts(done)[0]).toMatchObject({ outcome: "paid", receivedCents: row.cents - 500 });
    const back = restorePayment(done, key, snap, NOW + 1);
    expect(livePayouts(back)).toHaveLength(0);
    expect(back.earnings.filter((e) => !e.deletedAt)).toHaveLength(0);
  });
});

describe("merging checks between devices", () => {
  it("merges the list record by record and keeps a delete", () => {
    const a = addCheck({ projects: [] }, base, 100, () => "c1");
    const b = addCheck({ projects: [] }, { ...base, theirCents: 1 }, 200, () => "c2");
    expect(collectionKeys(a, b)).toContain("checks");
    const both = mergeState(a, b);
    expect(both.checks.map((c) => c.id).sort()).toEqual(["c1", "c2"]);
    const deleted = deleteCheck(a, "c1", 500);
    const out = mergeState(both, deleted);
    expect(out.checks.find((c) => c.id === "c1").deletedAt).toBe(500);
    // The device that never saw the delete cannot bring it back.
    expect(mergeState(deleted, both).checks.find((c) => c.id === "c1").deletedAt).toBe(500);
    const note = editCheckNote(both, "c2", "later", 900);
    expect(mergeState(both, note).checks.find((c) => c.id === "c2").note).toBe("later");
  });
  it("a state with no checks list merges with one that has it", () => {
    const a = addCheck({ projects: [] }, base, 100, () => "c1");
    expect(mergeState({ projects: [] }, a).checks).toHaveLength(1);
    expect(mergeState(a, { projects: [] }).checks).toHaveLength(1);
  });
});

describe("reasons for a gap", () => {
  const rowsOf = (state, now = NOW) => upcomingPay(state, now).overdue;

  it("says nothing when nothing explains it", () => {
    const state = ledger([task("a", at(5))], [sit("s1", "a", at(5, 8), at(5, 9))]);
    expect(checkReasons(state, rowsOf(state), upcomingPay(state, NOW), NOW)).toEqual([]);
    expect(checkReasons(state, [], null, NOW)).toEqual([]);
  });

  it("names one task or counts several still in review", () => {
    const state = ledger([task("a", at(5), { state: "accepted" }), task("w1", at(16), { label: "12" })], [sit("s1", "a", at(5, 8), at(5, 9)), sit("s9", "w1", at(16, 8), at(16, 9))]);
    state.projects[0].paysOnAcceptance = true;
    const pay = upcomingPay(state, NOW);
    expect(pay.waiting.length).toBeGreaterThan(0);
    const r = checkReasons(state, rowsOf(state), pay, NOW).find((x) => x.kind === "review");
    expect(r.words).toBe("Task 12 is still in review");
    expect(r.cents).toBeGreaterThan(0);

    const two = ledger([task("a", at(5), { state: "accepted" }), task("w1", at(16)), task("w2", at(16))], [sit("s1", "a", at(5, 8), at(5, 9)), sit("s8", "w1", at(16, 8), at(16, 9)), sit("s9", "w2", at(16, 10), at(16, 11))]);
    two.projects[0].paysOnAcceptance = true;
    const r2 = checkReasons(two, rowsOf(two), upcomingPay(two, NOW), NOW).find((x) => x.kind === "review");
    expect(r2.words).toBe("2 tasks are still in review");
  });

  it("does not mix in another company's review money", () => {
    const state = ledger([task("a", at(5))], [sit("s1", "a", at(5, 8), at(5, 9))]);
    const rows = rowsOf(state);
    const other = { waiting: [{ client: "other", currency: "USD", cents: 5, tasks: [{ kind: "task", taskId: "z", label: "z", projectId: "q" }] }] };
    expect(checkReasons(state, rows, other, NOW)).toEqual([]);
  });

  it("counts rejected work dated to those paydays", () => {
    const state = ledger(
      [task("a", at(5)), task("r", at(5, 14), { state: "cancelled", stateAt: at(6) })],
      [sit("s1", "a", at(5, 8), at(5, 9)), sit("s2", "r", at(5, 10), at(5, 11))],
    );
    const rows = rowsOf(state);
    const r = checkReasons(state, rows, upcomingPay(state, NOW), NOW).find((x) => x.kind === "rejected");
    expect(r.words).toBe("1 task was rejected");
    expect(r.cents).toBe(4000);
  });

  it("finds time over a task's limit among the lines", () => {
    const state = ledger([task("a", at(5))], [sit("s1", "a", at(5, 6), at(5, 9))]);
    state.projects[0].taskLimits = [{ ms: 1 * HOUR, factor: 0.5 }];
    const rows = rowsOf(state);
    const r = checkReasons(state, rows, upcomingPay(state, NOW), NOW).find((x) => x.kind === "overLimit");
    expect(r.words).toBe("2 h over the time limit on 1 task");
  });

  it("finds sittings within two hours of the cutoff, and not others", () => {
    // Cutoff is Monday 9 Nov 00:00 UTC; Thursday 5 Nov pays Wed 11th.
    const near = sit("s1", "a", at(8, 21), at(8, 23));
    const state = ledger([task("a", at(5))], [near, sit("s2", "a", at(5, 8), at(5, 9))]);
    const r = checkReasons(state, rowsOf(state), upcomingPay(state, NOW), NOW).find((x) => x.kind === "cutoff");
    expect(r.words).toBe("1 sitting within 2 hours of the pay period cutoff");
    // Just after the cutoff counts too (it falls in the next period).
    const after = ledger([task("a", at(5))], [sit("s3", "a", at(9, 1), at(9, 2)), sit("s2", "a", at(5, 8), at(5, 9))]);
    expect(checkReasons(after, rowsOf(after), upcomingPay(after, NOW), NOW).some((x) => x.kind === "cutoff")).toBe(true);
    const far = ledger([task("a", at(5))], [sit("s2", "a", at(5, 8), at(5, 9))]);
    expect(checkReasons(far, rowsOf(far), upcomingPay(far, NOW), NOW).some((x) => x.kind === "cutoff")).toBe(false);
  });
});
