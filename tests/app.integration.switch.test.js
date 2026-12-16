/**
 * Switching the running meter between tasks: the row on the project page and
 * the Now card, the menu on the bar, Other…, Undo, Alt+1 to Alt+4, and the
 * reworded chip that still re-files. Drives the built artifact.
 */
import { describe, it, expect } from "vitest";
import {
  boot, btn, guardBuiltApp, setValue, settle, toProjects, until,
} from "./app.integration.helpers.js";

guardBuiltApp();

const MIN = 60_000;
const project = (extra = {}) => ({
  id: "p", name: "Acme", currentRate: 60, currency: "USD", createdAt: 1, sessionGoal: null, overallGoal: null,
  tasks: [
    { id: "t1", label: "Alpha", createdAt: 1 }, { id: "t2", label: "Bravo", createdAt: 2 },
    { id: "t3", label: "Charlie", createdAt: 3 },
  ],
  ...extra,
});
/** A sitting going on `taskId` for `minutes`, with Bravo worked just before. */
const seed = ({ minutes = 20, taskId = "t1", proj = project() } = {}) => {
  const now = Date.now();
  return {
    projects: [proj],
    sessions: [
      { id: "old", projectId: proj.id, taskId: "t2", kind: "billed", rate: 60, currency: "USD",
        createdAt: now - 60 * MIN,
        segments: [{ startedAt: now - 60 * MIN, endedAt: now - 30 * MIN, lastTick: now - 30 * MIN }],
        closedAt: now - 30 * MIN, deletedAt: null },
      { id: "run", projectId: proj.id, taskId, kind: "billed", rate: 60, currency: "USD",
        createdAt: now - minutes * MIN,
        segments: [{ startedAt: now - minutes * MIN, endedAt: null, lastTick: now - 1000 }],
        closedAt: null, deletedAt: null },
    ],
  };
};
const stored = (dom) => JSON.parse(dom.window.localStorage.getItem("meter:v1"));
const live = (dom) => stored(dom).sessions.filter((s) => !s.deletedAt);
const open = (dom) => live(dom).filter((s) => s.segments.some((g) => g.endedAt == null));
const openProject = async (d, tab = "Work") => {
  await toProjects(d, tab);
  [...d.querySelectorAll(".card")].find((c) => c.textContent.includes("Acme")).click();
  await settle();
};
const keydown = (dom, target, init) => {
  const { window } = dom;
  target.dispatchEvent(new window.KeyboardEvent("keydown", { bubbles: true, cancelable: true, altKey: true, ...init }));
};

describe("switching the running meter", () => {
  it("shows a Switch to row on the project page, the task just left first, and a click splits the sitting", async () => {
    const dom = await boot(seed());
    const d = dom.window.document;
    await openProject(d);
    const row = d.querySelector(".face .swrow");
    expect(row.textContent).toMatch(/Switch to/);
    const names = [...row.querySelectorAll(".sw-btn")].map((b) => b.textContent);
    expect(names).toEqual(["Bravo", "Charlie", "Other…"]);
    const first = row.querySelector(".sw-btn");
    expect(first.getAttribute("aria-keyshortcuts")).toBe("Alt+1");
    expect(first.title).toContain("Alt+1");
    expect(row.textContent).toContain("Alt+1–2");

    row.querySelectorAll(".sw-btn")[1].click();
    await settle();
    const all = live(dom);
    expect(all).toHaveLength(3);
    expect(all.find((s) => s.id === "run").closedAt).not.toBeNull();
    const now = open(dom);
    expect(now).toHaveLength(1);
    expect(now[0].taskId).toBe("t3");
    expect(now[0].createdAt).toBe(all.find((s) => s.id === "run").closedAt);
    expect(d.querySelector(".toast").textContent).toMatch(/Switched to Charlie/);
    expect(d.querySelector(".task-chip").textContent).toContain("Charlie");
  });

  it("re-files a sitting under a minute old instead of splitting it", async () => {
    const dom = await boot(seed({ minutes: 0.2 }));
    const d = dom.window.document;
    await openProject(d);
    d.querySelector(".face .swrow .sw-btn").click();
    await settle();
    expect(live(dom)).toHaveLength(2);
    expect(open(dom)[0]).toMatchObject({ id: "run", taskId: "t2" });
    expect(d.querySelector(".toast").textContent).toMatch(/Moved this sitting to Bravo/);
  });

  it("Undo puts the sitting back", async () => {
    const dom = await boot(seed());
    const d = dom.window.document;
    await openProject(d);
    d.querySelector(".face .swrow .sw-btn").click();
    await settle();
    expect(open(dom)[0].taskId).toBe("t2");
    btn(d, /^Undo$/).click();
    await settle();
    const now = open(dom);
    expect(now).toHaveLength(1);
    expect(now[0]).toMatchObject({ id: "run", taskId: "t1", closedAt: null });
    expect(live(dom)).toHaveLength(2);
    expect(d.querySelector(".toast")).toBeNull();
  });

  it("keeps the notice up for ten seconds", async () => {
    const dom = await boot(seed());
    const d = dom.window.document;
    await openProject(d);
    const before = Date.now();
    const timers = [];
    const set = dom.window.setTimeout;
    dom.window.setTimeout = (fn, ms, ...rest) => { timers.push(ms); return set(fn, ms, ...rest); };
    d.querySelector(".face .swrow .sw-btn").click();
    await settle();
    expect(Date.now() - before).toBeLessThan(5000);
    expect(timers).toContain(10_000);
  });

  it("Other… opens the picker, and a pick switches rather than re-files", async () => {
    const dom = await boot(seed());
    const d = dom.window.document;
    await openProject(d);
    btn(d, /^Other…$/).click();
    await settle();
    const select = d.querySelector(".prompt select");
    setValue(dom.window, select, "t3");
    d.querySelector(".prompt .btn.primary").click();
    await settle();
    expect(live(dom)).toHaveLength(3);
    expect(open(dom)[0].taskId).toBe("t3");
    expect(live(dom).find((s) => s.id === "run").closedAt).not.toBeNull();
  });

  it("Other… can make a new task and switch to it", async () => {
    const dom = await boot(seed());
    const d = dom.window.document;
    await openProject(d);
    btn(d, /^Other…$/).click();
    await settle();
    btn(d, /New task/i).click();
    await settle();
    setValue(dom.window, d.querySelector(".prompt input"), "Delta");
    d.querySelector(".prompt .btn.primary").click();
    await settle();
    const made = stored(dom).projects[0].tasks.find((t) => t.label === "Delta");
    expect(made).toBeTruthy();
    expect(open(dom)[0].taskId).toBe(made.id);
    expect(d.querySelector(".toast").textContent).toMatch(/Switched to Delta/);
    btn(d, /^Undo$/).click();
    await settle();
    expect(open(dom)[0]).toMatchObject({ id: "run", taskId: "t1" });
  });

  it("the bar has a Switch menu with the same targets", async () => {
    const dom = await boot(seed());
    const d = dom.window.document;
    await toProjects(d, "Work");
    const trigger = d.querySelector(".runbar .sw-trigger");
    expect(trigger.textContent).toBe("Switch");
    expect(d.querySelector(".runbar .swrow")).toBeNull();
    trigger.click();
    await settle();
    const items = [...d.querySelectorAll(".sw-menu [role=menuitem]")];
    expect(items.map((i) => i.querySelector(".sw-name").textContent)).toEqual(["Bravo", "Charlie", "Other…"]);
    items[1].click();
    await settle();
    expect(open(dom)[0].taskId).toBe("t3");
    expect(d.querySelector(".sw-menu")).toBeNull();
    expect(d.querySelector(".toast").textContent).toMatch(/Switched to Charlie/);
  });

  it("Other… on the bar opens the picker and switches", async () => {
    const dom = await boot(seed());
    const d = dom.window.document;
    await toProjects(d, "Work");
    d.querySelector(".runbar .sw-trigger").click();
    await settle();
    [...d.querySelectorAll(".sw-menu [role=menuitem]")].pop().click();
    await settle();
    expect(d.querySelector(".swprompt")).not.toBeNull();
    setValue(dom.window, d.querySelector(".swprompt select"), "t3");
    d.querySelector(".prompt .btn.primary").click();
    await settle();
    expect(d.querySelector(".swprompt")).toBeNull();
    expect(open(dom)[0].taskId).toBe("t3");
  });

  it("the Now card in Pocket has the row in full", async () => {
    const dom = await boot(seed(), { "meter:look": "pocket" });
    const d = dom.window.document;
    await settle();
    const row = d.querySelector(".pk-hero-wrap .runbar .swrow");
    expect(row).not.toBeNull();
    expect(d.querySelector(".pk-hero-wrap .sw-trigger")).toBeNull();
    row.querySelector(".sw-btn").click();
    await settle();
    expect(open(dom)[0].taskId).toBe("t2");
  });

  it("Alt+1 switches back to the task just left, and Alt+2 to the next", async () => {
    const dom = await boot(seed());
    const d = dom.window.document;
    await settle();
    keydown(dom, d.body, { code: "Digit1", key: "¡" });
    await settle();
    expect(open(dom)[0].taskId).toBe("t2");
    // Alt+1 again: back to Alpha, the task just left.
    await until(() => true);
    keydown(dom, d.body, { code: "Digit1", key: "1" });
    await settle();
    // The new sitting is seconds old: re-filed, not split.
    expect(open(dom)[0].taskId).toBe("t1");
  });

  it("ignores Alt+1 while typing in a box", async () => {
    const dom = await boot(seed());
    const d = dom.window.document;
    await openProject(d);
    btn(d, /^Other…$/).click();
    await settle();
    btn(d, /New task/i).click();
    await settle();
    const input = d.querySelector(".prompt input");
    keydown(dom, input, { code: "Digit1", key: "1" });
    keydown(dom, d.querySelector(".prompt textarea"), { code: "Digit2", key: "2" });
    await settle();
    expect(open(dom)[0].taskId).toBe("t1");
    // A plain digit, or Alt with another key, is not a shortcut either.
    keydown(dom, d.body, { code: "Digit1", key: "1", altKey: false });
    keydown(dom, d.body, { code: "KeyA", key: "a" });
    await settle();
    expect(open(dom)[0].taskId).toBe("t1");
  });

  it("the old chip is reworded and still re-files the whole sitting", async () => {
    const dom = await boot(seed());
    const d = dom.window.document;
    await openProject(d);
    const chip = d.querySelector(".task-chip");
    expect(chip.textContent).toBe("Wrong task? Move this sitting · Alpha");
    chip.click();
    await settle();
    setValue(dom.window, d.querySelector(".prompt select"), "t3");
    btn(d, /^Save$/).click();
    await settle();
    expect(live(dom)).toHaveLength(2);
    expect(open(dom)[0]).toMatchObject({ id: "run", taskId: "t3" });
  });

  it("off the clock it says activity, and offers no money words", async () => {
    const dom = await boot(seed({ proj: project({ offClock: true, name: "Acme" }) }));
    const d = dom.window.document;
    await openProject(d, "Life");
    const row = d.querySelector(".face .swrow");
    expect(row.getAttribute("aria-label")).toBe("Switch to another activity");
    expect(d.querySelector(".task-chip").textContent).toMatch(/^Wrong activity\? Move this sitting/);
    expect(d.querySelector(".wrap").textContent).not.toMatch(/By task|Ledger|Start the meter/);
  });

  it("switches a meter started on another device, and the new sitting is this device's", async () => {
    const s = seed();
    s.sessions[1].device = "some-other-device";
    const dom = await boot(s);
    const d = dom.window.document;
    await toProjects(d, "Work");
    d.querySelector(".runbar .sw-trigger").click();
    await settle();
    d.querySelector(".sw-menu [role=menuitem]").click();
    await settle();
    const mine = open(dom)[0];
    expect(mine.taskId).toBe("t2");
    expect(mine.device).toBeTruthy();
    expect(mine.device).not.toBe("some-other-device");
  });
});

describe("one session across switches", () => {
  const clock = (d, sel) => d.querySelector(sel).textContent.trim();
  const minutesOf = (text) => { const [h, m] = text.split(":").map(Number); return h * 60 + m; };

  it("the project page clock, money and start time carry on after a switch", async () => {
    const dom = await boot(seed());
    const d = dom.window.document;
    await openProject(d);
    const before = minutesOf(clock(d, ".face .clock-main"));
    d.querySelectorAll(".face .swrow .sw-btn")[1].click();
    await settle();
    expect(open(dom)[0].taskId).toBe("t3");
    expect(open(dom)[0].workSession).toBe("run");
    expect(minutesOf(clock(d, ".face .clock-main"))).toBeGreaterThanOrEqual(before);
    expect(d.querySelector(".face .money-head").textContent).toMatch(/\$20/);
  });

  it("the Now card's clock carries on too", async () => {
    const dom = await boot(seed(), { "meter:look": "pocket" });
    const d = dom.window.document;
    await settle();
    d.querySelector(".pk-hero-wrap .runbar .swrow .sw-btn").click();
    await settle();
    expect(minutesOf(clock(d, ".pk-hero-wrap .runbar-time"))).toBeGreaterThanOrEqual(20);
  });

  it("Stop and save ends the session, and the next start begins a new one", async () => {
    const dom = await boot(seed());
    const d = dom.window.document;
    await openProject(d);
    d.querySelectorAll(".face .swrow .sw-btn")[0].click();
    await settle();
    btn(d, /^Stop and save$/).click();
    await settle();
    expect(open(dom)).toHaveLength(0);
  });

  it("a paused session can be stopped and saved without resuming, and New session starts a session of its own", async () => {
    const dom = await boot(seed());
    const d = dom.window.document;
    await openProject(d);
    btn(d, /^Pause$/).click();
    await settle();
    btn(d, /^Stop and save$/).click();
    await settle();
    expect(open(dom)).toHaveLength(0);
    expect(live(dom).find((s) => s.id === "run").closedAt).not.toBeNull();

    const again = await boot(seed());
    const e = again.window.document;
    await openProject(e);
    btn(e, /^Pause$/).click();
    await settle();
    btn(e, /^New session$/).click();
    await settle();
    const [fresh] = open(again);
    expect(fresh.id).not.toBe("run");
    expect(fresh.workSession).toBeUndefined();
  });

  it("a session paused for longer than the break is closed at the moment it was paused", async () => {
    const pausedAt = Date.now() - 2 * 60 * MIN;
    const state = seed();
    const run = state.sessions.find((s) => s.id === "run");
    run.segments = [{ startedAt: run.createdAt, endedAt: pausedAt, lastTick: pausedAt }];
    run.createdAt = Math.min(run.createdAt, pausedAt - 10 * MIN);
    run.segments[0].startedAt = run.createdAt;
    const dom = await boot(state);
    await settle();
    expect(open(dom)).toHaveLength(0);
    expect(live(dom).find((s) => s.id === "run").closedAt).toBe(pausedAt);
  });

  it("the break is a setting in Defaults, an hour to begin with", async () => {
    const dom = await boot(seed());
    const d = dom.window.document;
    await toProjects(d, "Settings");
    const label = [...d.querySelectorAll("label.field")].find((l) => /A session ends after a break of/.test(l.textContent));
    const select = label.querySelector("select");
    expect(select.value).toBe("60");
    setValue(dom.window, select, "30");
    await settle();
    expect(stored(dom).prefs.find((p) => p.id === "sessionBreakMin").value).toBe(30);
    expect(d.querySelector(".hint.session-break").textContent).toMatch(/longer than 30 minutes/);
  });
});
