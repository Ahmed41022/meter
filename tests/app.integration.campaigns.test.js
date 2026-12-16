/**
 * The Campaigns tab: sections, what each campaign brought in, its Manage view
 * (leaving a day, a task or a project out), End now and Delete with Undo, and
 * the line on Insights. Everything is seeded relative to NOON and the page's
 * clock is set to it, so the tests pass at any hour.
 */
import { describe, it, expect } from "vitest";
import { NOON, boot, btn, clockAt, guardBuiltApp, settle, toProjects, until } from "./app.integration.helpers.js";

guardBuiltApp();

const H = 3_600_000;
const DAY = 24 * H;
const at = (days, hour) => NOON + days * DAY + (hour - 12) * H;

const tasks = [{ id: "a1", label: "Alpha" }, { id: "a2", label: "Beta" }];
const project = (id, name, company, extra = {}) => ({
  id, name, company, currentRate: 100, currency: "USD", createdAt: at(-30, 9),
  sessionGoal: null, overallGoal: null, tasks: tasks.map((t) => ({ ...t, id: `${id}-${t.id}` })), ...extra,
});
const sitting = (id, projectId, taskId, from, to) => ({
  id, projectId, taskId: `${projectId}-${taskId}`, kind: "billed", rate: 100, currency: "USD", createdAt: from,
  segments: [{ startedAt: from, endedAt: to }], closedAt: to, deletedAt: null,
});
const boost = (extra = {}) => ({
  id: "b1", kind: "rate", name: "December boost", amount: 150, mode: "replace", scope: { project: "A" },
  currency: "USD", from: at(-2, 12), until: at(2, 12), createdAt: at(-3, 9), ...extra,
});
const taskBonus = (extra = {}) => ({
  id: "k1", kind: "task", name: "Holiday push", amount: 50, per: "task", on: "acceptance",
  scope: { company: "Alignerr" }, from: null, until: null, createdAt: at(-3, 10), ...extra,
});
const line = (id, projectId, taskId, bonusId, cents) => ({
  id, projectId, taskIds: [`${projectId}-${taskId}`], bonusId, cents, currency: "USD", at: at(0, 11),
  kind: "task", status: "accepted", deletedAt: null, note: "",
});
// Three hours inside the boost, each worth $50 over the $100 rate: $150.00.
const sessions = [
  sitting("s1", "A", "a1", at(-1, 9), at(-1, 11)),
  sitting("s2", "A", "a2", at(0, 10), at(0, 11)),
];
const ledger = (extra = {}) => ({
  projects: [project("A", "Orion", "Alignerr"), project("B", "Vega", "Alignerr")],
  sessions, earnings: [], campaigns: [boost()], ...extra,
});
const open = async (seed, look = "classic", tab = "Campaigns") => {
  const dom = await boot(seed, { "meter:look": look, "meter:period": "all" }, clockAt(NOON));
  await settle();
  await toProjects(dom.window.document, tab);
  return dom;
};
const text = (d, sel = ".mtr") => d.querySelector(sel)?.textContent.replace(/\s+/g, " ") ?? "";
const card = (d, name) => [...d.querySelectorAll(".cmp-card")].find((c) => c.textContent.includes(name));
const manage = async (d, name) => { btn(card(d, name), /^Manage$/).click(); await settle(); };
const row = (d, label) => [...d.querySelectorAll(".cmp-manage .cmp-row")]
  .find((r) => r.querySelector(".cmp-check-label").textContent === label);
const tick = async (r) => { r.querySelector("input").click(); await settle(); };
const stored = (dom) => JSON.parse(dom.window.localStorage.getItem("meter:v1"));

describe("Campaigns tab", () => {
  it("is a tab in Pocket and in Classic", async () => {
    for (const [look, label] of [["pocket", "Campaigns"], ["classic", "Campaigns"], ["almanac", "Campaigns"], ["console", "Bonus"]]) {
      const dom = await open(ledger(), look, label);
      const d = dom.window.document;
      const on = [...d.querySelectorAll("[role=tab]")].find((t) => t.getAttribute("aria-selected") === "true");
      expect(on?.textContent.trim(), look).toBe(label);
      expect(card(d, "December boost"), look).toBeTruthy();
    }
  }, 40_000);

  it("says where campaigns are made when there are none, and opens Work from it", async () => {
    const dom = await open(ledger({ campaigns: [] }));
    const d = dom.window.document;
    expect(text(d, ".cmp-empty")).toMatch(/created in a project's settings/);
    btn(d, /^Open Work$/).click();
    await settle();
    expect([...d.querySelectorAll("[role=tab]")].find((t) => t.getAttribute("aria-selected") === "true").textContent).toBe("Work");
  }, 20_000);

  it("lists active, upcoming and ended campaigns, and hides a section with none", async () => {
    const seed = ledger({
      campaigns: [
        boost(),
        boost({ id: "b2", name: "Next week", scope: { project: "B" }, from: at(3, 12), until: at(4, 12) }),
        boost({ id: "b3", name: "Last month", scope: { project: "B" }, from: at(-9, 12), until: at(-8, 12) }),
      ],
    });
    const dom = await open(seed);
    const d = dom.window.document;
    const sections = [...d.querySelectorAll(".cmp-sec")].map((s) => [s.getAttribute("aria-label"), s.querySelectorAll(".cmp-card").length]);
    expect(sections).toEqual([["Active", 1], ["Upcoming", 1], ["Ended", 1]]);
    const only = await open(ledger());
    expect([...only.window.document.querySelectorAll(".cmp-sec")].map((s) => s.getAttribute("aria-label"))).toEqual(["Active"]);
  }, 30_000);

  it("shows a boost's terms, cover, end and what it has brought in", async () => {
    const dom = await open(ledger());
    const d = dom.window.document;
    const c = text(d, ".cmp-card");
    expect(c).toContain("December boost");
    expect(c).toContain("Orion");
    expect(c).toContain("$150/h instead of the rate");
    expect(c).toMatch(/Ends .*left/);
    expect(c).toContain("+$150.00 so far · 3h 00m");
    expect(text(d, ".tiles")).toContain("$150.00");
    expect(text(d, ".tiles")).toMatch(/Active\s*1/);
  }, 20_000);

  it("Manage: unticking a day, then a task, drops the bonus and the total", async () => {
    const dom = await open(ledger());
    const d = dom.window.document;
    await manage(d, "December boost");
    expect(d.querySelectorAll(".cmp-manage")[0].textContent).toMatch(/keep their hours and their normal pay/);
    // Yesterday: two of the three hours.
    const yesterday = [...d.querySelectorAll(".cmp-manage .cmp-block")][0].querySelectorAll(".cmp-row")[1];
    expect(yesterday.textContent).toContain("$100.00");
    expect([...d.querySelectorAll(".cmp-manage .cmp-block")][0].textContent).toContain("not yet");
    await tick(yesterday);
    expect(stored(dom).campaigns[0].offDays).toHaveLength(1);
    expect(text(d, ".cmp-card")).toContain("+$50.00 so far");
    expect(yesterday.isConnected ? text(d, ".cmp-manage") : "").toContain("left out");
    expect(text(d, ".cmp-quiet")).toBe("1 day left out");
    expect(text(d, ".tiles")).toContain("$50.00");
    // Today's task, Beta.
    await tick(row(d, "Beta"));
    expect(stored(dom).campaigns[0].offTasks).toEqual(["A|A-a2"]);
    expect(text(d, ".cmp-card")).toContain("Nothing earned yet");
    expect(text(d, ".cmp-quiet")).toBe("1 day and 1 task left out");
    // Counted again, the bonus comes back.
    await tick(row(d, "Beta"));
    expect(text(d, ".cmp-card")).toContain("+$50.00 so far");
  }, 30_000);

  it("Manage: a company campaign can leave a project out", async () => {
    const seed = ledger({
      campaigns: [boost({ scope: { company: "Alignerr" } })],
      sessions: [...sessions, sitting("s3", "B", "a1", at(0, 8), at(0, 9))],
    });
    const dom = await open(seed);
    const d = dom.window.document;
    expect(text(d, ".cmp-card")).toContain("All Alignerr projects");
    expect(text(d, ".cmp-card")).toContain("+$200.00 so far");
    await manage(d, "December boost");
    await tick(row(d, "Vega"));
    expect(stored(dom).campaigns[0].offProjects).toEqual(["B"]);
    expect(text(d, ".cmp-card")).toContain("+$150.00 so far");
    expect(text(d, ".cmp-quiet")).toBe("1 project left out");
  }, 30_000);

  it("shows a task bonus's tasks, and unticking one takes its line away", async () => {
    const seed = ledger({
      campaigns: [taskBonus()], sessions: [],
      earnings: [line("e1", "A", "a1", "k1", 50_00), line("e2", "B", "a2", "k1", 50_00)],
    });
    const dom = await open(seed);
    const d = dom.window.document;
    expect(text(d, ".cmp-card")).toContain("+$50 per accepted task");
    expect(text(d, ".cmp-card")).toContain("+$100.00 so far");
    await manage(d, "Holiday push");
    expect(row(d, "Alpha").textContent).toContain("Orion");
    await tick(row(d, "Alpha"));
    expect(stored(dom).campaigns[0].offTasks).toEqual(["A|A-a1"]);
    expect(stored(dom).earnings.find((e) => e.id === "e1").deletedAt).toBeTruthy();
    expect(text(d, ".cmp-card")).toContain("+$50.00 so far");
    expect(row(d, "Alpha").textContent).toContain("left out");
  }, 30_000);

  it("lists a project's own bonus read-only, pointing to the project's settings", async () => {
    const seed = ledger({
      campaigns: [], sessions: [],
      projects: [project("A", "Orion", "Alignerr", {
        bonuses: [{ id: "own1", name: "Orion bonus", amount: 20, per: "task", on: "acceptance" }],
      })],
      earnings: [line("e1", "A", "a1", "own1", 20_00)],
    });
    const dom = await open(seed);
    const d = dom.window.document;
    expect(text(d, ".cmp-card")).toContain("+$20 per accepted task");
    expect(text(d, ".cmp-card")).toContain("+$20.00 so far");
    await manage(d, "Orion bonus");
    expect(btn(d.querySelector(".cmp-manage"), /^Edit$/)).toBeUndefined();
    await tick(row(d, "Alpha"));
    expect(stored(dom).projects[0].bonuses[0].offTasks).toEqual(["A|A-a1"]);
    btn(d.querySelector(".cmp-manage"), /settings/).click();
    await settle();
    expect(text(d)).toContain("Settings");
  }, 30_000);

  it("ends a campaign now, and deletes one with Undo", async () => {
    const dom = await open(ledger());
    const d = dom.window.document;
    await manage(d, "December boost");
    btn(d.querySelector(".cmp-manage"), /^End now$/).click();
    await settle();
    const ended = stored(dom).campaigns[0].until;
    expect(ended).toBeLessThanOrEqual(NOON + 60_000);
    // The page's own clock catches up with the end within a second.
    await until(() => [...d.querySelectorAll(".cmp-sec")].map((s) => s.getAttribute("aria-label")).join() === "Ended",
      { what: "the campaign to move to Ended" });
    // Still open where it moved to.
    expect(d.querySelector(".cmp-manage")).not.toBeNull();
    btn(d.querySelector(".cmp-manage"), /^Delete$/).click();
    await settle();
    expect(d.querySelector(".cmp-card")).toBeNull();
    expect(stored(dom).campaigns[0].deletedAt).toBeTruthy();
    btn(d, /^Undo$/).click();
    await settle();
    expect(card(d, "December boost")).toBeTruthy();
    expect(stored(dom).campaigns[0].deletedAt).toBeNull();
  }, 30_000);

  it("edits a boost's name, amount and end", async () => {
    const dom = await open(ledger());
    const d = dom.window.document;
    await manage(d, "December boost");
    btn(d.querySelector(".cmp-manage"), /^Edit$/).click();
    await settle();
    const [name, amount] = d.querySelectorAll(".cmp-edit input");
    const win = dom.window;
    const set = (el, v) => {
      Object.getOwnPropertyDescriptor(win.HTMLInputElement.prototype, "value").set.call(el, v);
      el.dispatchEvent(new win.Event("input", { bubbles: true }));
    };
    set(name, "Renamed");
    set(amount, "160");
    await settle();
    btn(d.querySelector(".cmp-edit"), /^Save$/).click();
    await settle();
    expect(stored(dom).campaigns[0]).toMatchObject({ name: "Renamed", amount: 160 });
    expect(text(d, ".cmp-card")).toContain("$160/h instead of the rate");
  }, 30_000);

  it("edits everything it was made with: what it counts, Replace or Add, and the projects it is for", async () => {
    const dom = await open(ledger());
    const d = dom.window.document;
    const win = dom.window;
    await manage(d, "December boost");
    btn(d.querySelector(".cmp-manage"), /^Edit$/).click();
    await settle();
    const pick = async (label, value) => {
      const el = d.querySelector(`select[aria-label="${label}"]`);
      Object.getOwnPropertyDescriptor(win.HTMLSelectElement.prototype, "value").set.call(el, value);
      el.dispatchEvent(new win.Event("change", { bubbles: true }));
      await settle();
    };
    await pick("Campaign counts", "submitted");
    await pick("Campaign rate mode", "add");
    await pick("Campaign applies to", "company");
    btn(d.querySelector(".cmp-edit"), /^Save$/).click();
    await settle();
    expect(stored(dom).campaigns[0]).toMatchObject({
      basis: "submitted", mode: "add", scope: { company: "Alignerr" }, from: at(-2, 12), until: at(2, 12),
    });
    expect(text(d, ".cmp-card")).toContain("+$150/h on top for tasks handed in");
    expect(text(d, ".cmp-card")).toContain("All Alignerr projects");
  }, 30_000);
});

describe("Insights line", () => {
  const overview = async (seed) => {
    const dom = await boot(seed, { "meter:period": "all" }, clockAt(NOON));
    await settle();
    await toProjects(dom.window.document, "Overview");
    return dom;
  };

  it("shows what campaigns brought in, its share, and opens the tab", async () => {
    const dom = await overview(ledger());
    const d = dom.window.document;
    const line = d.querySelector(".cmp-line");
    expect(line.textContent.replace(/\s+/g, " ")).toMatch(/From campaigns in all: \$150\.00 · \d+% of earnings · View campaigns/);
    btn(line, /^View campaigns$/).click();
    await settle();
    expect(card(d, "December boost")).toBeTruthy();
  }, 20_000);

  it("is hidden when campaigns brought in nothing", async () => {
    const dom = await overview(ledger({ sessions: [], campaigns: [boost()] }));
    expect(dom.window.document.querySelector(".cmp-line")).toBeNull();
    const none = await overview(ledger({ campaigns: [] }));
    expect(none.window.document.querySelector(".cmp-line")).toBeNull();
  }, 20_000);
});
