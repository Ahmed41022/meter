/**
 * The Companies view of the Payments tab, and projects grouped inside a payday.
 * Drives the built app with the clock pinned to Tue 17 Nov 2026.
 */
import { describe, it, expect } from "vitest";
import {
  boot, guardBuiltApp, settle, toProjects,
} from "./app.integration.helpers.js";

guardBuiltApp();

const HOUR = 3_600_000;
const at = (d, h = 12, m = 10) => Date.UTC(2026, m, d, h);
const NOW = at(17);
const PIN = `Date.now = () => ${NOW};`;
const ASKED = { "meter:payouts-asked": "1" };
const UTC_WEEKLY = { kind: "weekly", cutoff: 1, payday: 3, after: 0, closesAt: 0, zone: "UTC" };
const task = (id, handedIn) => ({
  id, label: id, createdAt: at(1), state: "submitted", stateAt: handedIn, submittedAt: handedIn,
});
const sittings = (projectId, tasks, currency) => tasks.map((t) => ({
  id: `s-${projectId}-${t.id}`, projectId, kind: "billed", taskId: t.id, rate: 40, currency,
  deletedAt: null, createdAt: t.submittedAt - 3 * HOUR, closedAt: t.submittedAt - 2 * HOUR,
  segments: [{ startedAt: t.submittedAt - 3 * HOUR, endedAt: t.submittedAt - 2 * HOUR }],
}));
const answer = (id, scheduled, currency, fields) => ({
  id, client: "Larkspur", currency, scheduled, answeredAt: at(16), createdAt: at(16), deletedAt: null, ...fields,
});


const seed = () => {
  const usd = [task("t7", at(22, 12, 9)), task("t8", at(29, 12, 9)), task("t9", at(5)), task("t1", at(12))];
  const harbor = [task("h1", at(5, 13))];
  const eur = [task("e1", at(5))];
  return {
    projects: [
      { id: "p", name: "Gateway", company: "Larkspur", currentRate: 40, currency: "USD", createdAt: at(1), tasks: usd },
      { id: "h", name: "Harbor", company: "Larkspur", currentRate: 40, currency: "USD", createdAt: at(1), tasks: harbor },
      { id: "q", name: "Atlas", company: "Larkspur", currency: "EUR", currentRate: 40, createdAt: at(1), tasks: eur },
      { id: "z", name: "Other", company: "Fernhill", currentRate: 10, currency: "USD", createdAt: at(1), tasks: [] },
    ],
    sessions: [...sittings("p", usd, "USD"), ...sittings("h", harbor, "USD"), ...sittings("q", eur, "EUR")],
    earnings: [],
    companies: [{ id: "co:larkspur", name: "Larkspur", payPeriod: UTC_WEEKLY, createdAt: at(1), deletedAt: null }],
    payouts: [
      answer("a1", "2026-10-28", "USD", { outcome: "paid", expectedCents: 4_000, receivedCents: 3_900 }),
    ],
  };
};
const open = async () => {
  const dom = await boot(seed(), ASKED, PIN);
  await settle();
  await toProjects(dom.window.document, "Payments");
  return dom;
};
const click = async (d, el) => { el.click(); await settle(); };
const view = (d, name) => [...d.querySelectorAll('[aria-label="History view"] [role=tab]')].find((b) => b.textContent === name);
const card = (d, name) => [...d.querySelectorAll(".cos-card:not(.cos-all)")].find((c) => c.querySelector(".cos-name").textContent === name);

describe("History, Companies", () => {
  it("is a third view, listing each company with its totals", async () => {
    const d = (await open()).window.document;
    expect([...d.querySelectorAll('[aria-label="History view"] [role=tab]')].map((b) => b.textContent))
      .toEqual(["By payday", "By company", "Companies"]);
    await click(d, view(d, "Companies"));
    const all = d.querySelector('[aria-label="All companies"]');
    expect(all.textContent).toMatch(/All companies/);
    expect(all.querySelector("[data-metric=across]").textContent).toBe("Earned across 3 projects at 1 company");
    const lark = card(d, "Larkspur");
    expect(lark.querySelector(".cos-sub").textContent).toBe("3 projects");
    expect(lark.querySelector('[data-currency=USD] [data-metric=expected]').textContent).toMatch(/^\$\d/);
    expect(lark.querySelector('[data-currency=EUR]')).not.toBeNull();
    expect(lark.querySelector('[data-currency=USD] [data-metric=running]').textContent)
      .toBe("Paid $1.00 less than expected across 1 payday");
    expect(lark.querySelector(".cos-bar")).not.toBeNull();
  }, 60_000);

  it("opens to show projects, and Statement jumps to By company with it picked", async () => {
    const d = (await open()).window.document;
    await click(d, view(d, "Companies"));
    const head = card(d, "Larkspur").querySelector(".cos-head");
    expect(head.getAttribute("aria-expanded")).toBe("false");
    await click(d, head);
    const c = card(d, "Larkspur");
    expect(c.querySelector(".cos-head").getAttribute("aria-expanded")).toBe("true");
    const names = [...c.querySelectorAll('[aria-label="Projects in USD"] .payline-name')].map((e) => e.textContent).sort();
    expect(names).toEqual(["Gateway", "Harbor"]);
    expect([...c.querySelectorAll('[aria-label="Projects in EUR"] .payline-name')].map((e) => e.textContent)).toEqual(["Atlas"]);
    await click(d, [...c.querySelectorAll("button")].find((b) => b.textContent === "Statement"));
    expect(view(d, "By company").getAttribute("aria-selected")).toBe("true");
    expect(d.querySelector('select[aria-label="Company"]').value).toBe("larkspur");
  }, 60_000);

  it("says so when the period holds nothing", async () => {
    const dom = await boot(seed(), { ...ASKED, "meter:statement-period": "custom|2030-01-01|2030-01-31" }, PIN);
    await settle();
    await toProjects(dom.window.document, "Payments");
    const d = dom.window.document;
    await click(d, view(d, "Companies"));
    expect(d.body.textContent).toMatch(/Nothing from any company in this period\./);
  }, 60_000);

  it("groups an opened payday's lines under their projects when it has two", async () => {
    const d = (await open()).window.document;
    const row = [...d.querySelectorAll(".hist-row")].find((r) => r.querySelector(".hist-co")?.textContent === "Larkspur"
      && r.dataset.status === "unanswered" && /Expected \$/.test(r.textContent));
    expect(row).toBeTruthy();
    await click(d, row.querySelector(".trow"));
    const groups = [...row.querySelectorAll(".payproj")];
    expect(groups.map((g) => g.querySelector(".payproj-name").textContent).sort()).toEqual(["Gateway", "Harbor"]);
    expect(groups[0].querySelector(".payproj-sum").textContent).toMatch(/\$\d.* · 1 line$/);
    expect(row.querySelectorAll(".payproj .payline")).toHaveLength(2);
  }, 60_000);
});
