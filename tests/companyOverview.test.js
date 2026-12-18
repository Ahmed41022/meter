import { describe, it, expect } from "vitest";
import { companyOverview, companyStatement, STATUS } from "../src/domain/payHistory.js";

const line = (projectId, project, cents, key = `${projectId}:${cents}`) => ({ key, projectId, project, cents });
const row = (client, date, over = {}) => ({
  key: `${client}|${date}|${over.currency ?? "USD"}`, client: client.toLowerCase(), company: client,
  currency: "USD", scheduled: date, date, moved: false, answeredAt: null,
  lines: [], paidLines: [], paidLinesCents: 0,
  status: STATUS.PAID, expectedCents: 1000, receivedCents: 1000, differenceCents: 0, ...over,
});
const coming = (client, date, cents, lines, currency = "USD") => ({
  client: client.toLowerCase(), company: client, currency, scheduled: date, date, cents, tasks: lines,
});
const pay = (...due) => ({ due, waiting: [], overdue: [] });
const PERIOD = { from: "2026-11-01", to: "2026-11-30" };

describe("companyOverview", () => {
  const history = [
    row("Larkspur", "2026-11-04", {
      expectedCents: 4000, receivedCents: 3400, differenceCents: -600,
      lines: [line("g", "Gateway", 3000), line("a", "Atlas", 1500), line("g", "Gateway", -500, "ded")],
    }),
    row("Larkspur", "2026-11-11", {
      expectedCents: 2000, receivedCents: 2000, differenceCents: 0, lines: [line("a", "Atlas", 2000)],
    }),
    row("Larkspur", "2026-11-18", {
      status: STATUS.UNANSWERED, expectedCents: 500, receivedCents: 0, differenceCents: null,
      lines: [line("a", "Atlas", 500)],
    }),
    row("Larkspur", "2026-12-02", { expectedCents: 9900, receivedCents: 9900, lines: [line("a", "Atlas", 9900)] }),
    row("Fernhill", "2026-11-05", {
      expectedCents: 1000, receivedCents: 1200, differenceCents: 200, lines: [line("z", "Other", 1000)],
    }),
    row("Fernhill", "2026-11-05", {
      currency: "EUR", expectedCents: 700, receivedCents: 700, lines: [line("z", "Other", 700)],
    }),
  ];
  const ahead = pay(coming("Larkspur", "2026-11-25", 1200, [line("g", "Gateway", 1200)]));
  const ov = companyOverview(history, ahead, PERIOD, [{ id: "g", name: "Gateway" }]);
  const lark = ov.companies.find((c) => c.client === "larkspur");

  it("lists companies by name, keeping only what is in the period", () => {
    expect(ov.companies.map((c) => c.company)).toEqual(["Fernhill", "Larkspur"]);
    expect(ov.companyCount).toBe(2);
    expect(lark.paydayCount).toBe(4);
  });

  it("gives the same totals as the company statement, coming included", () => {
    expect(lark.totals).toEqual(companyStatement(history, "Larkspur", PERIOD, ahead).totals);
    expect(lark.totals.USD.expected).toBe(4000 + 2000 + 500 + 1200);
    expect(lark.totals.USD.coming).toBe(1200);
    expect(lark.totals.USD.overdue).toBe(500);
  });

  it("splits the expected money by project, nets deductions and sorts largest first", () => {
    // Gateway: 3000 - 500 + 1200 coming; Atlas: 1500 + 2000 + 500.
    expect(lark.projects.USD).toEqual([
      { projectId: "a", name: "Atlas", cents: 4000 },
      { projectId: "g", name: "Gateway", cents: 3700 },
    ]);
    expect(lark.projectCount).toBe(2);
    expect(ov.projectCount).toBe(3);
  });

  it("keeps a running difference over the answered paydays only", () => {
    expect(lark.running.USD).toEqual({ cents: -600, short: 1, over: 0, paydays: 2 });
    const fern = ov.companies.find((c) => c.client === "fernhill");
    expect(fern.running.USD).toEqual({ cents: 200, short: 0, over: 1, paydays: 1 });
  });

  it("keeps currencies apart and never sums them", () => {
    const fern = ov.companies.find((c) => c.client === "fernhill");
    expect(Object.keys(fern.totals).sort()).toEqual(["EUR", "USD"]);
    expect(fern.projects.EUR).toEqual([{ projectId: "z", name: "Other", cents: 700 }]);
    expect(Object.keys(ov.totals).sort()).toEqual(["EUR", "USD"]);
    expect(ov.totals.USD.received).toBe(3400 + 2000 + 1200);
  });

  it("is empty for a period with nothing, and safe on missing input", () => {
    expect(companyOverview(history, ahead, { from: "2030-01-01", to: "2030-01-31" }).companies).toEqual([]);
    expect(companyOverview(undefined, null, {}, undefined)).toMatchObject({ companies: [], companyCount: 0 });
  });
});
