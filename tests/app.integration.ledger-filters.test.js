/**
 * A project's ledger gathered under its tasks (Recent tasks), done tasks and
 * bonuses hidden and remembered on the device; Pocket's side menu opening;
 * and the app icon picked in Settings. Drives the built artifact.
 * @vitest-environment node
 */
import { describe, it, expect } from "vitest";
import { boot, guardBuiltApp, settle, toProjects } from "./app.integration.helpers.js";

guardBuiltApp();

const H = 3_600_000;
const DAY = 86_400_000;
const now = Date.now();
const sitting = (id, taskId, daysBack) => {
  const start = now - daysBack * DAY - 5 * H;
  return {
    id, projectId: "p", kind: "billed", taskId, rate: 30, currency: "USD", createdAt: start,
    closedAt: start + H, deletedAt: null, segments: [{ startedAt: start, endedAt: start + H }],
  };
};
const seed = {
  projects: [{
    id: "p", name: "Pilot", currentRate: 30, currency: "USD", createdAt: now - 20 * DAY,
    sessionGoal: null, overallGoal: null,
    tasks: [
      { id: "t1", label: "Open one", createdAt: now - 20 * DAY },
      { id: "t2", label: "Handed one", createdAt: now - 20 * DAY, state: "submitted", stateAt: now - DAY },
      { id: "t3", label: "Accepted one", createdAt: now - 20 * DAY, state: "accepted", stateAt: now - 2 * DAY },
    ],
  }],
  // Worked last: t2 (today), then t1 (1 day back), then t3 (4 days back).
  sessions: [sitting("a", "t1", 6), sitting("b", "t3", 4), sitting("c", "t1", 1), sitting("d", "t2", 0)],
  earnings: [
    { id: "e1", projectId: "p", cents: 500, currency: "USD", kind: "bonus", at: now - DAY, taskIds: ["t3"], createdAt: 1, deletedAt: null },
    { id: "e2", projectId: "p", cents: 700, currency: "USD", kind: "adjust", at: now - 2 * DAY, taskIds: [], createdAt: 1, deletedAt: null },
  ],
};

const open = async (settings = null) => {
  const dom = await boot(seed, settings);
  await settle();
  const d = dom.window.document;
  await toProjects(d, "Work");
  d.querySelector(".card").click();
  await settle();
  return { dom, d };
};
const sessionTasks = (d) => [...d.querySelectorAll(".row.pick .row-meta")].map((m) => m.textContent.split(" · ")[0]);
const switchNamed = (d, text) => [...d.querySelectorAll(".hide-switch")].find((l) => l.textContent.startsWith(text));

describe("a project's ledger", () => {
  it("Recent tasks gathers the sessions under their task, the task worked last first", async () => {
    const { d } = await open();
    [...d.querySelectorAll('[aria-label="Order the sessions by"] .sortbtn')]
      .find((b) => b.textContent.startsWith("Recent tasks")).click();
    await settle();
    expect([...d.querySelectorAll(".ledger-group-name")].map((n) => n.textContent))
      .toEqual(["Handed one", "Open one", "Accepted one"]);
    expect(sessionTasks(d)).toEqual(["Handed one", "Open one", "Open one", "Accepted one"]);
    expect(d.querySelectorAll(".ledger-group")[1].textContent).toContain("2 sessions");
  }, 30_000);

  it("hides the sessions of done tasks, and remembers it on this device", async () => {
    const { dom, d } = await open();
    const hide = switchNamed(d, "Hide done tasks");
    expect(hide.textContent).toBe("Hide done tasks · 2 sessions");
    hide.querySelector("input").click();
    await settle();
    expect(sessionTasks(d)).toEqual(["Open one", "Open one"]);
    expect(dom.window.localStorage.getItem("meter:hide-done-tasks")).toBe("1");

    const again = await open({ "meter:hide-done-tasks": "1" });
    expect(sessionTasks(again.d)).toEqual(["Open one", "Open one"]);
    expect(switchNamed(again.d, "Hide done tasks").querySelector("input").checked).toBe(true);
  }, 40_000);
});

describe("a project's earnings", () => {
  it("hides bonuses from the list but not from the total, and remembers it", async () => {
    const { dom, d } = await open();
    expect(d.querySelectorAll(".ern")).toHaveLength(2);
    const hide = switchNamed(d, "Hide bonuses");
    expect(hide.textContent).toBe("Hide bonuses · 1");
    hide.querySelector("input").click();
    await settle();
    expect(d.querySelectorAll(".ern")).toHaveLength(1);
    expect(d.querySelector(".ern .ern-meta").textContent).toContain("Adjustment");
    expect(dom.window.localStorage.getItem("meter:hide-bonuses")).toBe("1");
  }, 30_000);
});

describe("Pocket's side menu", () => {
  it("is a rail with each tab's name, and opens over the page with Show names", async () => {
    const dom = await boot(seed, { "meter:look": "pocket" });
    await settle();
    const d = dom.window.document;
    expect([...d.querySelectorAll(".pk-navbtn .pk-navword")].map((n) => n.textContent))
      .toEqual(["Now", "Work", "Tasks", "Money", "Insights", "Life", "Settings"]);
    const toggle = d.querySelector(".pk-sidetoggle");
    expect(toggle.textContent).toBe("Show names");
    toggle.click();
    await settle();
    // jsdom has no media queries, so this is the narrow window's way: over the
    // page, closed by picking a tab, and not remembered.
    expect(d.querySelector(".pk").classList.contains("pk-peek")).toBe(true);
    expect(toggle.getAttribute("aria-expanded")).toBe("true");
    [...d.querySelectorAll(".pk-navbtn")].find((b) => b.textContent === "Work").click();
    await settle();
    expect(d.querySelector(".pk").classList.contains("pk-peek")).toBe(false);
    expect(dom.window.localStorage.getItem("meter:side")).toBeNull();
  }, 30_000);
});

describe("the app icon", () => {
  it("is picked in Settings, shows on the tab and replaces the style's mark", async () => {
    const dom = await boot(seed, { "meter:look": "pocket" });
    await settle();
    const d = dom.window.document;
    [...d.querySelectorAll(".pk-navbtn")].find((b) => b.textContent === "Settings").click();
    await settle();
    const radios = [...d.querySelectorAll('[aria-labelledby="app-icon-title"] [role=radio]')];
    expect(radios.map((r) => r.querySelector(".icon-name").textContent))
      .toEqual(["Match style", "Jade", "Violet", "Terminal", "Barometer", "Midnight", "Sunset", "Ocean", "Paper"]);
    expect(radios.find((r) => r.getAttribute("aria-checked") === "true").textContent).toMatch(/^Jade/);
    expect(d.querySelector(".pk-logo .mk-pocket")).not.toBeNull();

    radios.find((r) => r.textContent.startsWith("Sunset")).click();
    await settle();
    expect(dom.window.localStorage.getItem("meter:icon")).toBe("sunset");
    expect(d.querySelector(".pk-logo .mk-picked")).not.toBeNull();
    const href = decodeURIComponent(d.querySelector('link[rel="icon"]').href);
    expect(href).toContain("#FF9A5B");

    // Match style keeps the style's own mark, drawn in its colours.
    [...d.querySelectorAll('[aria-labelledby="app-icon-title"] [role=radio]')]
      .find((r) => r.textContent.startsWith("Match style")).click();
    await settle();
    expect(d.querySelector(".pk-logo .mk-pocket")).not.toBeNull();
    expect(decodeURIComponent(d.querySelector('link[rel="icon"]').href)).toContain("#5B4BFF");
  }, 30_000);
});
