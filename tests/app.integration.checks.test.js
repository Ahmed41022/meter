/**
 * Pay checks in the Companies view: the form, what it records, its history and
 * its Undo. Drives the built app with the clock pinned to Tue 17 Nov 2026.
 */
import { describe, it, expect } from "vitest";
import {
  boot, guardBuiltApp, settle, setValue, toProjects,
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
// Each task is one hour at $40: $40.00 a payday.
const tasks = [task("a", at(29, 12, 9)), task("b", at(5)), task("c", at(12))];
const seed = (extra = {}) => ({
  projects: [
    { id: "p", name: "Gateway", company: "Larkspur", currentRate: 40, currency: "USD", createdAt: at(1), tasks },
    { id: "z", name: "Other", company: "Fernhill", currentRate: 10, currency: "USD", createdAt: at(1), tasks: [] },
  ],
  sessions: tasks.map((t) => ({
    id: `s-${t.id}`, projectId: "p", kind: "billed", taskId: t.id, rate: 40, currency: "USD",
    deletedAt: null, createdAt: t.submittedAt - 3 * HOUR, closedAt: t.submittedAt - 2 * HOUR,
    segments: [{ startedAt: t.submittedAt - 3 * HOUR, endedAt: t.submittedAt - 2 * HOUR }],
  })),
  earnings: [],
  companies: [{ id: "co:larkspur", name: "Larkspur", payPeriod: UTC_WEEKLY, createdAt: at(1), deletedAt: null }],
  payouts: [],
  ...extra,
});
const stored = (dom) => JSON.parse(dom.window.localStorage.getItem("meter:v1"));
const click = async (el) => { el.click(); await settle(); };
const open = async (extra) => {
  const dom = await boot(seed(extra), ASKED, PIN);
  await settle();
  const d = dom.window.document;
  await toProjects(d, "Payments");
  await click([...d.querySelectorAll('[aria-label="History view"] [role=tab]')].find((b) => b.textContent === "Companies"));
  return dom;
};
const card = (d, name) => [...d.querySelectorAll(".cos-card:not(.cos-all)")].find((c) => c.querySelector(".cos-name").textContent === name);
const button = (root, text) => [...root.querySelectorAll("button")].find((b) => b.textContent.startsWith(text));
const openForm = async (dom) => {
  const d = dom.window.document;
  await click(card(d, "Larkspur").querySelector(".cos-head"));
  await click(button(card(d, "Larkspur"), "Check a figure"));
  return card(d, "Larkspur");
};
const amount = async (dom, value) => {
  setValue(dom.window, dom.window.document.querySelector('[aria-label="Check amount"]'), value);
  await settle();
};
const chips = (c) => [...c.querySelectorAll(".chk-chip")];
const live = (list) => (list ?? []).filter((r) => !r.deletedAt);

describe("Checks", () => {
  it("tags a company 'Never checked' and says nothing in its summary", async () => {
    const dom = await open();
    const d = dom.window.document;
    expect(card(d, "Larkspur").querySelector(".cos-tag").textContent).toBe("Never checked");
    await click(card(d, "Larkspur").querySelector(".cos-head"));
    expect(card(d, "Larkspur").querySelector(".chk-summary")).toBeNull();
  }, 60_000);

  it("offers overdue and upcoming paydays, oldest preselected", async () => {
    const dom = await open();
    const c = await openForm(dom);
    expect(chips(c)).toHaveLength(3);
    expect(chips(c).map((x) => x.getAttribute("aria-pressed"))).toEqual(["true", "false", "false"]);
    expect(chips(c)[0].textContent).toMatch(/\$40\.00$/);
    expect(button(c, "Save check").disabled).toBe(true);
  }, 60_000);

  it("files arrived money under the day it came, the payday unless another is picked", async () => {
    const dom = await open();
    const c = await openForm(dom);
    const day = c.querySelector('input[aria-label="Arrived on"]');
    // The oldest payday, Wed 4 Nov, is preselected and has passed.
    expect(day.value).toBe("2026-11-04");
    setValue(dom.window, day, "2026-11-18");
    await amount(dom, "40");
    expect(button(c, "Save check").disabled).toBe(true);
    setValue(dom.window, day, "2026-11-09");
    await settle();
    await click(button(card(dom.window.document, "Larkspur"), "Save check"));
    const s = stored(dom);
    expect(live(s.payouts)[0].receipts).toEqual([{ on: "2026-11-09", cents: 4_000 }]);
    expect(live(s.checks)[0].receivedOn).toBe("2026-11-09");
    expect(card(dom.window.document, "Larkspur").querySelector(".chk-hist").textContent).toMatch(/Arrived .*9/);
  }, 60_000);

  it("an exact arrived check answers the payday and shows Matched", async () => {
    const dom = await open();
    await openForm(dom);
    await amount(dom, "40");
    const d = dom.window.document;
    expect(d.querySelector(".chk-verdict").textContent).toMatch(/^Matches/);
    await click(button(card(d, "Larkspur"), "Save check"));
    const s = stored(dom);
    expect(live(s.payouts).filter((p) => p.outcome === "paid")).toHaveLength(1);
    expect(live(s.checks)).toHaveLength(1);
    expect(live(s.checks)[0]).toMatchObject({ kind: "arrived", theirCents: 4000, meterCents: 4000, client: "Larkspur" });
    const c = card(d, "Larkspur");
    expect(c.querySelector(".cos-tag").textContent).toBe("Matched");
    expect(c.querySelector(".chk-summary").textContent).toMatch(/matched · 1 check, 1 matched$/);
    expect(c.querySelector(".chk-hist .chk-item").textContent).toMatch(/Arrived \$40\.00 · Meter \$40\.00/);
  }, 60_000);

  it("short and still owed leaves a partial answer moved to the next payday", async () => {
    const dom = await open();
    await openForm(dom);
    await amount(dom, "30");
    const d = dom.window.document;
    expect(d.querySelector(".chk-verdict").textContent).toMatch(/Off by \$10\.00 · They paid less/);
    expect(d.querySelector('[aria-label="What the rest is"]')).not.toBeNull();
    await click(button(card(d, "Larkspur"), "Save check"));
    const s = stored(dom);
    const p = live(s.payouts)[0];
    expect(p).toMatchObject({ outcome: "partial", receivedCents: 3000, scheduled: "2026-11-04" });
    expect(p.movedTo > "2026-11-17").toBe(true);
    expect(live(s.checks)[0]).toMatchObject({ gapAs: "owed" });
    expect(card(d, "Larkspur").querySelector(".cos-tag").textContent).toBe("$10.00 short");
  }, 60_000);

  it("short and final closes the payday with the difference", async () => {
    const dom = await open();
    await openForm(dom);
    await amount(dom, "30");
    const d = dom.window.document;
    await click(button(card(d, "Larkspur"), "Final"));
    await click(button(card(d, "Larkspur"), "Save check"));
    const s = stored(dom);
    expect(live(s.payouts)[0]).toMatchObject({ outcome: "paid", receivedCents: 3000 });
    expect(live(s.earnings).some((e) => e.cents === -1000)).toBe(true);
    expect(live(s.checks)[0].gapAs).toBe("final");
  }, 60_000);

  it("one transfer across two paydays pays the oldest first", async () => {
    const dom = await open();
    const c = await openForm(dom);
    await click(chips(c)[1]);
    await amount(dom, "80");
    await click(button(card(dom.window.document, "Larkspur"), "Save check"));
    const s = stored(dom);
    expect(live(s.payouts).map((p) => p.scheduled).sort()).toEqual(["2026-11-04", "2026-11-11"]);
    expect(live(s.checks)[0].paydays).toEqual(["2026-11-04", "2026-11-11"]);
    expect(live(s.checks)[0].meterCents).toBe(8000);
  }, 60_000);

  it("a shown total only records the comparison", async () => {
    const dom = await open();
    await openForm(dom);
    const d = dom.window.document;
    await click(button(d, "Their total"));
    await amount(dom, "50");
    expect(d.querySelector(".chk-verdict").textContent).toMatch(/Off by \$10\.00 · Larkspur shows more/);
    expect(d.querySelector('[aria-label="What the rest is"]')).toBeNull();
    await click(button(card(d, "Larkspur"), "Save check"));
    const s = stored(dom);
    expect(live(s.payouts)).toHaveLength(0);
    expect(live(s.checks)[0]).toMatchObject({ kind: "shown", theirCents: 5000 });
    expect(card(d, "Larkspur").querySelector(".chk-hist .chk-item").textContent).toMatch(/They showed \$50\.00/);
    expect(card(d, "Larkspur").querySelector(".cos-tag").textContent).toBe("$10.00 over");
  }, 60_000);

  it("Undo takes back the check and the payday answer", async () => {
    const dom = await open();
    await openForm(dom);
    await amount(dom, "40");
    const d = dom.window.document;
    await click(button(card(d, "Larkspur"), "Save check"));
    expect(live(stored(dom).payouts)).toHaveLength(1);
    await click([...d.querySelectorAll("button")].find((b) => b.textContent === "Undo"));
    const s = stored(dom);
    expect(live(s.payouts)).toHaveLength(0);
    expect(live(s.checks)).toHaveLength(0);
    expect(card(d, "Larkspur").querySelector(".cos-tag").textContent).toBe("Never checked");
  }, 60_000);

  it("deletes a check, and Undo brings it back", async () => {
    const dom = await open();
    await openForm(dom);
    await amount(dom, "50");
    const d = dom.window.document;
    await click(button(d, "Their total"));
    await amount(dom, "50");
    await click(button(card(d, "Larkspur"), "Save check"));
    await click(d.querySelector('[aria-label^="Delete check"]'));
    expect(live(stored(dom).checks)).toHaveLength(0);
    expect(d.querySelector(".chk-hist")).toBeNull();
    await click([...d.querySelectorAll("button")].find((b) => b.textContent === "Undo"));
    expect(live(stored(dom).checks)).toHaveLength(1);
  }, 60_000);

  it("lists an answered payday no check answered", async () => {
    const answered = [{
      id: "a1", client: "Larkspur", currency: "USD", scheduled: "2026-11-04", outcome: "paid",
      expectedCents: 4000, receivedCents: 3900, answeredAt: at(16), createdAt: at(16), deletedAt: null,
    }];
    const dom = await open({ payouts: answered });
    const d = dom.window.document;
    await click(card(d, "Larkspur").querySelector(".cos-head"));
    expect(card(d, "Larkspur").querySelector(".chk-hist").textContent).toMatch(/answered.*Received \$39\.00 of \$40\.00/);
  }, 60_000);
});
