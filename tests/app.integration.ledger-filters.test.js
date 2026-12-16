/**
 * A project's ledger gathered under its tasks (Recent tasks), done tasks and
 * bonuses hidden and remembered on the device; Pocket's side menu opening;
 * and the app icon picked in Settings. Drives the built artifact.
 * @vitest-environment node
 */
import { describe, it, expect } from "vitest";
import { boot, guardBuiltApp, settle, toProjects, until } from "./app.integration.helpers.js";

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
/** The section whose heading says `head`: "Ledger", "By task" or the earnings'. */
const sec = (d, head) => [...d.querySelectorAll(".sec")].find((x) => x.querySelector(".sec-head")?.textContent.includes(head));
const LEDGER = "Ledger";
const BY_TASK = "By task";
const EARNED = "Earned without the clock";
const switchNamed = (d, text, head = LEDGER) => [...sec(d, head).querySelectorAll(".hide-switch")]
  .find((l) => l.textContent.startsWith(text));
const taskNames = (d) => [...sec(d, BY_TASK).querySelectorAll(".trow-label")]
  .map((n) => n.childNodes[0].textContent);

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
    const hide = switchNamed(d, "Hide bonuses", EARNED);
    expect(hide.textContent).toBe("Hide bonuses · 1");
    hide.querySelector("input").click();
    await settle();
    expect(d.querySelectorAll(".ern")).toHaveLength(1);
    expect(d.querySelector(".ern .ern-meta").textContent).toContain("Adjustment");
    expect(dom.window.localStorage.getItem("meter:hide-bonuses")).toBe("1");
  }, 30_000);

  it("hides the lines of done tasks, and remembers it apart from the ledger's switch", async () => {
    const { dom, d } = await open();
    const hide = switchNamed(d, "Hide done tasks", EARNED);
    expect(hide.textContent).toBe("Hide done tasks · 1");
    hide.querySelector("input").click();
    await settle();
    // The bonus is on the accepted task; the adjustment has no task, so stays.
    expect([...d.querySelectorAll(".ern .ern-meta")].map((m) => m.textContent)).toEqual([
      expect.stringContaining("Adjustment"),
    ]);
    expect(dom.window.localStorage.getItem("meter:hide-done-earnings")).toBe("1");
    expect(dom.window.localStorage.getItem("meter:hide-done-tasks")).toBeNull();
    expect(switchNamed(d, "Hide done tasks").querySelector("input").checked).toBe(false);
  }, 30_000);

  it("Recent tasks gathers the lines under their task, the task worked last first", async () => {
    const { d } = await open();
    [...d.querySelectorAll('[aria-label="Order the earnings by"] .sortbtn')]
      .find((b) => b.textContent.startsWith("Recent tasks")).click();
    await settle();
    // The bonus is dated yesterday, the adjustment (no task) two days ago.
    const heads = [...sec(d, EARNED).querySelectorAll(".ledger-group-name")].map((n) => n.textContent);
    expect(heads).toEqual(["Accepted one", "No task"]);
  }, 30_000);

  it("a line's kind can be changed, so a bonus typed in as something else hides with the bonuses", async () => {
    const { d } = await open();
    const kindButton = [...d.querySelectorAll(".ern .ern-meta .linkish")].find((b) => b.textContent === "Adjustment");
    kindButton.click();
    await settle();
    const pick = d.querySelector('select[aria-label="What this money was for"]');
    expect([...pick.options].map((o) => o.textContent)).toEqual(["Per accepted item", "Bonus", "Adjustment"]);
    pick.value = "bonus";
    pick.dispatchEvent(new d.defaultView.Event("change", { bubbles: true }));
    await settle();
    expect(switchNamed(d, "Hide bonuses", EARNED).textContent).toBe("Hide bonuses · 2");
    switchNamed(d, "Hide bonuses", EARNED).querySelector("input").click();
    await settle();
    expect(d.querySelectorAll(".ern")).toHaveLength(0);
    expect(sec(d, EARNED).textContent).toContain("Only bonuses here, and they are hidden.");
  }, 30_000);
});

describe("a project's By task list", () => {
  it("Recent puts the task worked last first", async () => {
    const { d } = await open();
    [...d.querySelectorAll('[aria-label="Order the tasks by"] .sortbtn')]
      .find((b) => b.textContent.startsWith("Recent")).click();
    await settle();
    expect(taskNames(d)).toEqual(["Handed one", "Open one", "Accepted one"]);
  }, 30_000);

  it("hides done tasks, and remembers it on this device", async () => {
    const { dom, d } = await open();
    const hide = switchNamed(d, "Hide done tasks", BY_TASK);
    expect(hide.textContent).toBe("Hide done tasks · 2");
    hide.querySelector("input").click();
    await settle();
    expect(taskNames(d)).toEqual(["Open one"]);
    expect(dom.window.localStorage.getItem("meter:hide-done-by-task")).toBe("1");

    const again = await open({ "meter:hide-done-by-task": "1" });
    expect(taskNames(again.d)).toEqual(["Open one"]);
  }, 40_000);

  it("lists a task with no time on it, and it can be submitted from there", async () => {
    const untimed = { id: "t9", label: "Never timed", createdAt: now - DAY };
    const dom = await boot({ ...seed, projects: [{ ...seed.projects[0], tasks: [...seed.projects[0].tasks, untimed] }] });
    await settle();
    const d = dom.window.document;
    await toProjects(d, "Work");
    d.querySelector(".card").click();
    await settle();
    expect(taskNames(d)).toContain("Never timed");
    const row = [...sec(d, BY_TASK).querySelectorAll(".trow")].find((r) => r.textContent.includes("Never timed"));
    expect(row.querySelector(".trow-sub").textContent).toMatch(/^no time yet/);
    row.querySelector('input[aria-label="Select Never timed"]').click();
    await settle();
    [...d.querySelectorAll("button")].find((b) => b.textContent.trim() === "Submit 1").click();
    await until(() => JSON.parse(dom.window.localStorage.getItem("meter:v1"))
      .projects[0].tasks.find((t) => t.id === "t9").state === "submitted");
  }, 40_000);
});

describe("Pocket's side menu", () => {
  it("is a rail with each tab's name, and opens over the page with Expand", async () => {
    const dom = await boot(seed, { "meter:look": "pocket" });
    await settle();
    const d = dom.window.document;
    expect([...d.querySelectorAll(".pk-navbtn .pk-navword")].map((n) => n.textContent))
      .toEqual(["Now", "Work", "Tasks", "Money", "Bonuses", "Insights", "Life", "Settings"]);
    const toggle = d.querySelector(".pk-sidetoggle");
    expect(toggle.textContent).toBe("Expand");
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

  it("opens while a mouse rests on the rail, and closes when it leaves", async () => {
    // A mouse, and a window too narrow for the menu to stay open beside the page.
    const mouse = `window.matchMedia = (q) => ({ matches: /hover/.test(q), media: q,
      addEventListener() {}, removeEventListener() {} });`;
    const dom = await boot(seed, { "meter:look": "pocket" }, mouse);
    await settle();
    const d = dom.window.document;
    const side = d.querySelector(".pk-side");
    const pk = () => d.querySelector(".pk");
    side.dispatchEvent(new dom.window.MouseEvent("mouseover", { bubbles: true, relatedTarget: d.body }));
    expect(pk().classList.contains("pk-hover")).toBe(false); // not on a pass across it
    await until(() => pk().classList.contains("pk-hover"), { what: "the rail opening on hover" });
    expect(d.querySelector(".pk-sidetoggle").textContent).toBe("Expand");
    expect(d.querySelector(".pk-sidescrim")).toBeNull(); // the page is not dimmed
    side.dispatchEvent(new dom.window.MouseEvent("mouseout", { bubbles: true, relatedTarget: d.body }));
    await settle();
    expect(pk().classList.contains("pk-hover")).toBe(false);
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
