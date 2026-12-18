import { describe, it, expect } from "vitest";
import { companyStatement, paymentHistory } from "../src/domain/payHistory.js";
import { splitAnswer } from "../src/domain/payout.js";
import { answerPayout, answerReceipts, defaultReceivedOn } from "../src/domain/payouts.js";
import { paymentsCsv } from "../src/domain/paymentsCsv.js";

const at = (d, h = 12, m = 10) => Date.UTC(2026, m, d, h);
const NOW = at(17);
const utcWeekly = { kind: "weekly", cutoff: 1, payday: 3, after: 0, closesAt: 0, zone: "UTC" };

// Handed in Thu 5 Nov, paid Wed 11 Nov, on a UTC clock. One billed hour at $40.
const t9 = { id: "t9", label: "t9", createdAt: at(1), state: "submitted", stateAt: at(5), submittedAt: at(5) };
const ledger = () => ({
  projects: [{ id: "p", name: "Gateway", company: "Larkspur", currentRate: 40, currency: "USD", createdAt: at(1), tasks: [t9] }],
  sessions: [{
    id: "s1", projectId: "p", kind: "billed", taskId: "t9", rate: 40, currency: "USD", deletedAt: null,
    createdAt: at(5, 9), closedAt: at(5, 10), segments: [{ startedAt: at(5, 9), endedAt: at(5, 10) }],
  }],
  earnings: [],
  companies: [{ id: "co:larkspur", name: "Larkspur", payPeriod: utcWeekly, createdAt: at(1), deletedAt: null }],
  payouts: [],
});

let n = 0;
const makeId = () => `r${++n}`;
const answer = (s, fields, now = NOW) =>
  answerPayout(s, { client: "Larkspur", currency: "USD", projectId: "p", scheduled: "2026-11-11", expectedCents: 4_000, ...fields }, now, makeId);
const live = (s) => s.payouts.filter((p) => !p.deletedAt);

describe("the day money came", () => {
  it("defaults to the day it was listed on, or today when that is still ahead", () => {
    expect(defaultReceivedOn("2026-11-17", "2026-11-11")).toBe("2026-11-11");
    expect(defaultReceivedOn("2026-11-17", "2026-11-18")).toBe("2026-11-17");
    expect(defaultReceivedOn("2026-11-17", "2026-11-17")).toBe("2026-11-17");
  });

  it("keeps the day it is told, and files the payment under it", () => {
    const s = answer(ledger(), { outcome: "paid", receivedOn: "2026-11-13" });
    expect(live(s)[0].receipts).toEqual([{ on: "2026-11-13", cents: 4_000 }]);
    const [row] = paymentHistory(s, NOW);
    expect(row).toMatchObject({ status: "paid", date: "2026-11-13", scheduled: "2026-11-11", receivedCents: 4_000 });
  });

  it("refuses a day that is not one", () => {
    const s = ledger();
    expect(answer(s, { outcome: "paid", receivedOn: "13 Nov" })).toBe(s);
  });

  it("keeps each part of a payment paid in two goes on its own day", () => {
    let s = answer(ledger(), { outcome: "partial", receivedNow: 1_500, movedTo: "2026-11-18", receivedOn: "2026-11-12" });
    s = answer(s, { outcome: "paid", receivedNow: 2_500, receivedOn: "2026-11-17" });
    expect(live(s)[0].receipts).toEqual([{ on: "2026-11-12", cents: 1_500 }, { on: "2026-11-17", cents: 2_500 }]);
    const rows = paymentHistory(s, NOW);
    expect(rows.map((r) => [r.date, r.status, r.expectedCents, r.receivedCents])).toEqual([
      ["2026-11-17", "paid", 2_500, 2_500],
      ["2026-11-12", "part", 1_500, 1_500],
    ]);
    expect(rows[0]).toMatchObject({ earlierCents: 1_500, earlierOn: ["2026-11-12"], differenceCents: 0 });
    // A week holding only the first day has only the first part.
    expect(companyStatement(rows, "Larkspur", { from: "2026-11-09", to: "2026-11-15" }).totals.USD)
      .toMatchObject({ expected: 1_500, received: 1_500, outstanding: 0 });
    expect(companyStatement(rows, "Larkspur").totals.USD).toMatchObject({ expected: 4_000, received: 4_000, difference: 0 });
  });

  it("dates the difference by the day the last of the money came", () => {
    const s = answer(ledger(), { outcome: "paid", receivedNow: 3_900, receivedOn: "2026-11-13" });
    const adj = s.earnings.find((e) => e.kind === "adjust" && !e.deletedAt);
    expect(adj).toMatchObject({ cents: -100, at: Date.UTC(2026, 10, 13, 12) });
    const today = answer(ledger(), { outcome: "paid", receivedNow: 3_900, receivedOn: "2026-11-17" });
    expect(today.earnings.find((e) => e.kind === "adjust").at).toBe(NOW);
  });

  it("starts over when a closed payment is answered again", () => {
    let s = answer(ledger(), { outcome: "paid", receivedOn: "2026-11-12" });
    s = answer(s, { outcome: "paid", receivedNow: 4_000, receivedOn: "2026-11-14" });
    expect(live(s)[0].receipts).toEqual([{ on: "2026-11-14", cents: 4_000 }]);
  });

  it("takes a partial answer from before days were kept as having come on the day it was answered", () => {
    const legacy = { client: "Larkspur", currency: "USD", outcome: "partial", receivedCents: 1_000, answeredAt: at(13, 15) };
    expect(answerReceipts(legacy, utcWeekly)).toEqual([{ on: "2026-11-13", cents: 1_000 }]);
    expect(answerReceipts({ ...legacy, outcome: "paid" }, utcWeekly)).toEqual([]);
    const s = {
      ...ledger(),
      payouts: [{
        id: "old", client: "Larkspur", currency: "USD", scheduled: "2026-11-11", outcome: "partial",
        movedTo: "2026-11-25", expectedCents: 4_000, receivedCents: 1_000, answeredAt: at(13, 15), createdAt: at(13, 15), deletedAt: null,
      }],
    };
    expect(paymentHistory(s, NOW).map((r) => [r.date, r.status, r.receivedCents]))
      .toEqual([["2026-11-25", "partial", 0], ["2026-11-13", "part", 1_000]]);
    // Paying the rest keeps the old part on its day.
    const paid = answerPayout(s, { client: "Larkspur", currency: "USD", scheduled: "2026-11-11", outcome: "paid", receivedOn: "2026-11-16" }, NOW, makeId);
    expect(live(paid)[0].receipts).toEqual([{ on: "2026-11-13", cents: 1_000 }, { on: "2026-11-16", cents: 3_000 }]);
  });

  it("leaves an answer from before days were kept on its payday", () => {
    const s = {
      ...ledger(),
      payouts: [{
        id: "old", client: "Larkspur", currency: "USD", scheduled: "2026-11-11", outcome: "paid",
        expectedCents: 4_000, answeredAt: at(15), createdAt: at(15), deletedAt: null,
      }],
    };
    expect(paymentHistory(s, NOW).map((r) => [r.date, r.status])).toEqual([["2026-11-11", "paid"]]);
  });

  it("carries the day through a row of several payments", () => {
    const row = { parts: [{ cents: 1_000 }, { cents: 2_000 }] };
    const out = splitAnswer(row, { outcome: "partial", receivedNow: 1_500, movedTo: "2026-11-25", receivedOn: "2026-11-16" });
    expect(out.map(([, f]) => f.receivedOn)).toEqual(["2026-11-16", "2026-11-16"]);
  });

  it("says in the spreadsheet which payday a part belongs to", () => {
    const s = answer(ledger(), { outcome: "partial", receivedNow: 1_500, movedTo: "2026-11-25", receivedOn: "2026-11-12" });
    const csv = paymentsCsv(paymentHistory(s, NOW));
    expect(csv).toContain('"2026-11-12","Larkspur","USD","Part received","15.00","15.00","","","Part of the 2026-11-11 payday"');
  });
});

describe("changing an answer already given", () => {
  const adjustments = (s) => s.earnings.filter((e) => e.kind === "adjust" && !e.deletedAt);

  it("takes the amount as all that came, and replaces the difference", () => {
    let s = answer(ledger(), { outcome: "paid", receivedNow: 3_900, receivedOn: "2026-11-11" });
    s = answer(s, { outcome: "paid", receivedNow: 4_050, receivedOn: "2026-11-12", replace: true });
    expect(live(s)).toHaveLength(1);
    expect(live(s)[0]).toMatchObject({ outcome: "paid", receivedCents: 4_050, receipts: [{ on: "2026-11-12", cents: 4_050 }] });
    expect(adjustments(s).map((e) => e.cents)).toEqual([50]);
  });

  it("says a partly paid payment's total, not more on top of it", () => {
    let s = answer(ledger(), { outcome: "partial", receivedNow: 1_500, movedTo: "2026-11-25", receivedOn: "2026-11-11" });
    s = answer(s, { outcome: "partial", receivedNow: 2_000, movedTo: "2026-11-25", receivedOn: "2026-11-12", replace: true });
    expect(live(s)[0]).toMatchObject({ outcome: "partial", receivedCents: 2_000, receipts: [{ on: "2026-11-12", cents: 2_000 }] });
  });

  it("keeps the days of a payment paid in two goes when the total and its last day stay", () => {
    let s = answer(ledger(), { outcome: "partial", receivedNow: 1_500, movedTo: "2026-11-18", receivedOn: "2026-11-12" });
    s = answer(s, { outcome: "paid", receivedNow: 2_500, receivedOn: "2026-11-16" });
    const kept = answer(s, { outcome: "paid", receivedNow: 4_000, receivedOn: "2026-11-16", replace: true });
    expect(live(kept)[0].receipts).toEqual([{ on: "2026-11-12", cents: 1_500 }, { on: "2026-11-16", cents: 2_500 }]);
    const moved = answer(s, { outcome: "paid", receivedNow: 4_000, receivedOn: "2026-11-17", replace: true });
    expect(live(moved)[0].receipts).toEqual([{ on: "2026-11-17", cents: 4_000 }]);
  });

  it("turns a paid payment back into one partly paid, taking its difference back", () => {
    let s = answer(ledger(), { outcome: "paid", receivedNow: 3_900, receivedOn: "2026-11-11" });
    s = answer(s, { outcome: "partial", receivedNow: 1_000, movedTo: "2026-11-25", receivedOn: "2026-11-11", replace: true });
    expect(live(s)[0]).toMatchObject({ outcome: "partial", receivedCents: 1_000, movedTo: "2026-11-25" });
    expect(adjustments(s)).toEqual([]);
    expect(companyStatement(paymentHistory(s, NOW), "Larkspur").totals.USD).toMatchObject({ received: 1_000, outstanding: 3_000 });
  });
});
