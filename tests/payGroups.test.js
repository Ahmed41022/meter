import { describe, it, expect } from "vitest";
import { byPayday, splitAnswer } from "../src/domain/payout.js";

const row = (scheduled, cents, extra = {}) => ({
  key: `due|northwind|USD|${scheduled}`, client: "northwind", company: "Northwind", currency: "USD",
  date: "2026-12-09", at: 1, scheduled, cents, items: 1, rewards: 0, extras: 0,
  tasks: [{ key: "task:t1:hours", kind: "task", part: "hours", taskId: `t-${scheduled}`, cents }],
  moved: scheduled !== "2026-12-09", ...extra,
});

describe("payments listed by payday", () => {
  it("makes one row of one client's payments on one day, oldest first", () => {
    const [one, other] = byPayday([
      row("2026-12-09", 3000), row("2026-11-25", 1000), row("2026-12-02", 2000),
      row("2026-12-09", 500, { client: "lumen", company: "Lumen", key: "lumen" }),
    ]);
    expect(one.parts.map((p) => p.scheduled)).toEqual(["2026-11-25", "2026-12-02", "2026-12-09"]);
    expect(one).toMatchObject({ cents: 6000, items: 3, moved: true, movedFrom: ["2026-11-25", "2026-12-02"], partial: null });
    // Every line is its own, though each payment had a line of the same name.
    expect(new Set(one.tasks.map((t) => t.key)).size).toBe(3);
    expect(other.parts).toBeUndefined();
  });

  it("keeps a row of one payment as it was, and apart from another currency or day", () => {
    const single = row("2026-12-09", 3000);
    expect(byPayday([single])[0]).toBe(single);
    expect(byPayday([single, { ...row("2026-12-02", 100), currency: "EGP" }, { ...row("2026-12-01", 1), date: "2026-12-10" }]))
      .toHaveLength(3);
  });

  it("holds the lines of a payment partly received, and adds up what came of it", () => {
    const [one] = byPayday([row("2026-12-09", 3000), row("2026-12-02", 1500, { partial: { expectedCents: 2000, receivedCents: 500 } })]);
    expect(one.partial).toEqual({ expectedCents: 2000, receivedCents: 500 });
    expect(one.tasks.map((t) => t.locked)).toEqual([true, false]);
  });
});

describe("one answer about several payments", () => {
  const [both] = byPayday([row("2026-12-09", 3000), row("2026-12-02", 2000)]);
  const said = (fields) => splitAnswer(both, fields).map(([p, f]) => [p.scheduled, f]);

  it("pays each in full, the oldest first, and leaves any difference to the last", () => {
    expect(said({ outcome: "paid", receivedNow: 5000 })).toEqual([
      ["2026-12-02", { outcome: "paid", receivedNow: 2000 }], ["2026-12-09", { outcome: "paid", receivedNow: 3000 }]]);
    expect(said({ outcome: "paid", receivedNow: 5100 })[1][1].receivedNow).toBe(3100);
    expect(said({ outcome: "paid", receivedNow: 2500 })).toEqual([
      ["2026-12-02", { outcome: "paid", receivedNow: 2000 }], ["2026-12-09", { outcome: "paid", receivedNow: 500 }]]);
  });

  it("covers the oldest first when part has come, and the rest waits for the day given", () => {
    expect(said({ outcome: "partial", receivedNow: 2500, movedTo: "2026-12-16" })).toEqual([
      ["2026-12-02", { outcome: "paid", receivedNow: 2000 }],
      ["2026-12-09", { outcome: "partial", receivedNow: 500, movedTo: "2026-12-16" }]]);
    // Nothing came: each is answered with nothing, which is kept as a move.
    expect(said({ outcome: "partial", receivedNow: 0, movedTo: "2026-12-16" }).map(([, f]) => [f.outcome, f.receivedNow]))
      .toEqual([["partial", 0], ["partial", 0]]);
    // Part paid early, the rest on the day they are all on: what got nothing
    // of it is not answered at all.
    expect(said({ outcome: "partial", receivedNow: 2500, movedTo: "2026-12-09" })).toEqual([
      ["2026-12-02", { outcome: "paid", receivedNow: 2000 }],
      ["2026-12-09", { outcome: "partial", receivedNow: 500, movedTo: "2026-12-09" }]]);
    expect(said({ outcome: "partial", receivedNow: 1000, movedTo: "2026-12-09" })).toEqual([
      ["2026-12-02", { outcome: "partial", receivedNow: 1000, movedTo: "2026-12-09" }]]);
  });

  it("says cancelled or moved of every one, and a single payment answers for itself", () => {
    expect(said({ outcome: "cancelled" })).toEqual([["2026-12-02", { outcome: "cancelled" }], ["2026-12-09", { outcome: "cancelled" }]]);
    const single = row("2026-12-09", 3000);
    expect(splitAnswer(single, { outcome: "paid", receivedNow: 1 })).toEqual([[single, { outcome: "paid", receivedNow: 1 }]]);
  });
});
