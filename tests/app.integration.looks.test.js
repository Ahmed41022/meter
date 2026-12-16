/**
 * The styles (see src/ui/looks/): picked per device in Settings, and each one
 * able to reach every tab and run the meter. One quick pass per style, so a
 * style that loses a screen or a button says so here.
 */
import { describe, it, expect } from "vitest";
import { boot, btn, guardBuiltApp, setValue, settle, startMeter, until } from "./app.integration.helpers.js";

guardBuiltApp();

const seed = {
  projects: [{
    id: "a", name: "Orion", currentRate: 20, currency: "USD",
    createdAt: Date.now() - 86_400_000, sessionGoal: null, overallGoal: null, tasks: [],
  }],
  sessions: [],
};

/** Each style's tabs, by the names it shows, and the one that lists projects. */
const STYLES = {
  classic: { tabs: ["Today", "Overview", "Payments", "Campaigns", "Work", "Tasks", "Life", "Settings"], work: "Work" },
  pocket: { tabs: ["Now", "Work", "Tasks", "Money", "Campaigns", "Insights", "Life", "Settings"], work: "Work" },
  console: { tabs: ["Track", "Tasks", "Projects", "Pay", "Bonus", "Stats", "Life", "Setup"], work: "Projects" },
  almanac: { tabs: ["Today", "Work", "Tasks", "Money", "Campaigns", "Life", "Insights", "Settings"], work: "Work" },
};

const tabs = (d) => [...d.querySelectorAll("[role=tab]")].filter((t) => !t.closest(".settings-sec"));
const clickTab = async (d, name) => {
  tabs(d).find((t) => t.textContent.trim() === name).click();
  await settle();
};

describe("styles", () => {
  it("are picked in Settings, saved per device, and Classic is the default", async () => {
    const dom = await boot(seed);
    const d = dom.window.document;
    await settle();
    expect(d.querySelector(".mtr").getAttribute("data-look")).toBe("classic");
    await clickTab(d, "Settings");
    const pick = [...d.querySelectorAll(".look-opt")];
    expect(pick.map((o) => o.querySelector(".look-name").textContent)).toEqual(
      expect.arrayContaining(["Classic", "Pocket"]));
    pick.find((o) => /Pocket/.test(o.textContent)).click();
    await settle();
    expect(d.querySelector(".mtr").getAttribute("data-look")).toBe("pocket");
    expect(dom.window.localStorage.getItem("meter:look")).toBe("pocket");
    // Still on Settings, now in the new style.
    expect(d.querySelector(".look-opt.on").textContent).toMatch(/Pocket/);
    // Back to Classic clears the setting rather than storing the default.
    [...d.querySelectorAll(".look-opt")].find((o) => /Classic/.test(o.textContent)).click();
    await settle();
    expect(d.querySelector(".mtr").getAttribute("data-look")).toBe("classic");
    expect(dom.window.localStorage.getItem("meter:look")).toBeNull();
  }, 25_000);

  for (const [id, { tabs: names, work }] of Object.entries(STYLES)) {
    it(`${id}: every tab opens, and the meter starts and stops`, async () => {
      const dom = await boot(seed, { "meter:look": id });
      const d = dom.window.document;
      await settle();
      expect(d.querySelector(".mtr").getAttribute("data-look")).toBe(id);
      for (const name of names) {
        await clickTab(d, name);
        const on = tabs(d).find((t) => t.getAttribute("aria-selected") === "true");
        expect(on?.textContent.trim(), name).toBe(name);
      }
      await clickTab(d, work);
      [...d.querySelectorAll(".card")].find((c) => /Orion/.test(c.textContent)).click();
      await settle();
      await startMeter(dom);
      expect(d.querySelector(".runbar")).not.toBeNull();
      btn(d, /^Stop and save$/).click();
      await until(() => !/^Running$/.test(d.querySelector(".state")?.textContent.trim() ?? ""),
        { what: "the meter to stop" });
      await settle();
      expect(d.querySelector(".runbar")).toBeNull();
    }, 30_000);
  }
});

describe("Console", () => {
  const withTasks = {
    projects: [{
      ...seed.projects[0],
      tasks: [
        { id: "t1", label: "batch 7", createdAt: Date.now() - 86_400_000 },
        { id: "t2", label: "batch 6", createdAt: Date.now() - 2 * 86_400_000,
          state: "submitted", stateAt: Date.now() - 3_600_000, submittedAt: Date.now() - 3_600_000 },
      ],
    }],
    sessions: [],
  };

  it("shows every task on a board by where it is, and a card opens its project", async () => {
    const dom = await boot(withTasks, { "meter:look": "console" });
    const d = dom.window.document;
    await settle();
    await clickTab(d, "Tasks");
    const column = (name) => d.querySelector(`.cs-col[aria-label="${name}"]`);
    expect(column("Open").textContent).toMatch(/batch 7/);
    // This project pays for work as it is handed in, so nothing waits on a review.
    expect(column("Done").textContent).toMatch(/batch 6/);
    expect(column("Done").textContent).toMatch(/Handed in/);
    expect(column("In review").textContent).toMatch(/Nothing here/);
    column("Open").querySelector(".cs-task").click();
    await settle();
    expect(d.querySelector(".cs-crumb").textContent).toMatch(/Orion/);
  }, 25_000);

  it("opens the command bar with Ctrl K and jumps to a tab", async () => {
    const dom = await boot(withTasks, { "meter:look": "console" });
    const { window } = dom, d = window.document;
    await settle();
    window.dispatchEvent(new window.KeyboardEvent("keydown", { key: "k", ctrlKey: true }));
    await settle();
    const q = d.querySelector(".cs-q");
    expect(q).not.toBeNull();
    setValue(window, q, "pay");
    await settle();
    q.dispatchEvent(new window.KeyboardEvent("keydown", { key: "Enter", bubbles: true }));
    await settle();
    expect(d.querySelector(".cs-q")).toBeNull();
    expect(d.querySelector(".cs-ri.on").textContent).toBe("Pay");
  }, 25_000);
});

describe("pocket's + button", () => {
  it("does the screen's own add, and elsewhere offers a menu that takes you there", async () => {
    const dom = await boot(seed, { "meter:look": "pocket" });
    const d = dom.window.document;
    await settle();
    const fab = () => d.querySelector(".pk-fab");

    // Now: the + adds a to-do, the same form the list's own button opens.
    expect(fab().textContent).toMatch(/To-do/);
    fab().click();
    await settle();
    expect(btn(d, /^\+ Add a to-do$/)).toBeFalsy();
    expect(d.querySelector(".pk-today .todos .inp")).not.toBeNull();

    // Money has no add of its own: the + opens a menu, and Project goes to
    // Work with the new-project form open.
    await clickTab(d, "Money");
    expect(fab().textContent).toMatch(/Add/);
    fab().click();
    await settle();
    [...d.querySelectorAll(".pk-fab-menu [role=menuitem]")].find((b) => /Project/.test(b.textContent)).click();
    await until(() => d.querySelector(".pk-work input[placeholder]"), { what: "the new-project form" });
    expect(tabs(d).find((t) => t.getAttribute("aria-selected") === "true").textContent.trim()).toBe("Work");
  }, 25_000);
});

describe("the Tasks tab", () => {
  const many = Array.from({ length: 14 }, (_, i) => ({
    id: `t${i}`, label: `batch ${i}`, createdAt: Date.now() - (i + 1) * 3_600_000,
  }));
  const withTasks = {
    projects: [{
      ...seed.projects[0],
      tasks: [...many, { id: "r1", label: "batch handed in", createdAt: Date.now() - 86_400_000,
        state: "submitted", stateAt: Date.now() - 3_600_000, submittedAt: Date.now() - 3_600_000 }],
    }],
    sessions: [],
  };

  for (const id of ["classic", "pocket", "almanac"]) {
    it(`${id}: lists tasks by where they stand, shows the rest on asking, and a task opens its project`, async () => {
      const dom = await boot(withTasks, { "meter:look": id });
      const d = dom.window.document;
      await settle();
      await clickTab(d, "Tasks");
      const text = () => d.querySelector(".mtr").textContent;
      // The newest open ones; the oldest waits behind "more".
      expect(text()).toMatch(/batch 0/);
      expect(text()).not.toMatch(/batch 13/);
      btn(d, /more/).click();
      await settle();
      expect(text()).toMatch(/batch 13/);
      // Classic and Pocket show one state at a time; Almanac all four columns.
      // Handed in on a project that pays for it then, it is done, not in review.
      if (id !== "almanac") {
        expect(text()).not.toMatch(/batch handed in/);
        [...d.querySelectorAll("[role=tab]")].find((t) => /^Done/.test(t.textContent.trim())).click();
        await settle();
      }
      expect(text()).toMatch(/batch handed in/);
      // A card is not a button (it holds its own moves), but acts as one.
      const task = [...d.querySelectorAll("[role=button]")].find((b) => /batch handed in/.test(b.textContent));
      task.click();
      await settle();
      expect(d.querySelector(".plate-name")?.textContent).toMatch(/Orion/);
    }, 25_000);
  }
});

describe("handed-in work, as each kind of project reads it", () => {
  const day = 86_400_000;
  const task = (id, state, extra = {}) => ({
    id, label: id, createdAt: Date.now() - 9 * day,
    ...(state ? { state, stateAt: Date.now() - day, submittedAt: Date.now() - day } : {}), ...extra,
  });
  const seedOf = (project) => {
    const start = Date.now() - 2 * day;
    return {
      projects: [{ ...seed.projects[0], ...project }],
      sessions: [{
        id: "s1", projectId: seed.projects[0].id, taskId: "t1", kind: "billed", rate: 20, currency: "USD",
        createdAt: start, closedAt: start + 3_600_000, deletedAt: null,
        segments: [{ startedAt: start, endedAt: start + 3_600_000 }],
      }],
    };
  };

  it("calls it in review where the project pays once accepted, and handed in where it pays on hand-in", async () => {
    for (const [paysOnAcceptance, column, tag] of [[true, "In review", "in review"], [false, "Done", "handed in"]]) {
      const dom = await boot(seedOf({ paysOnAcceptance, tasks: [task("t1", "submitted")] }), { "meter:look": "console" });
      const d = dom.window.document;
      await settle();
      await clickTab(d, "Tasks");
      expect(d.querySelector(`.cs-col[aria-label="${column}"]`).textContent).toMatch(/t1/);
      d.querySelector(".cs-task").click();
      await settle();
      expect([...d.querySelectorAll(".trow .tag")].map((t) => t.textContent)).toContain(tag);
    }
  }, 40_000);
});

describe("moving tasks along from the Tasks tab", () => {
  const day = 86_400_000;
  const start = Date.now() - 2 * day;
  const seed2 = {
    projects: [
      { ...seed.projects[0], paysOnAcceptance: true,
        tasks: [{ id: "t1", label: "alpha", createdAt: start }, { id: "t2", label: "bravo", createdAt: start }] },
      { ...seed.projects[0], id: "b", name: "Lyra", paysOnAcceptance: true,
        tasks: [{ id: "t3", label: "charlie", createdAt: start }] },
    ],
    sessions: ["t1", "t2", "t3"].map((taskId, i) => ({
      id: `s${i}`, projectId: taskId === "t3" ? "b" : "a", taskId, kind: "billed", rate: 20, currency: "USD",
      createdAt: start + i * 3_600_000, closedAt: start + (i + 1) * 3_600_000, deletedAt: null,
      segments: [{ startedAt: start + i * 3_600_000, endedAt: start + (i + 1) * 3_600_000 }],
    })),
  };
  const stored = (dom) => JSON.parse(dom.window.localStorage.getItem("meter:v1"));
  const taskOf = (dom, id) => stored(dom).projects.flatMap((p) => p.tasks).find((t) => t.id === id);

  it("hands one in from its card at the time asked, dated by its last sitting by default", async () => {
    const dom = await boot(seed2, { "meter:look": "console" });
    const d = dom.window.document;
    await settle();
    await clickTab(d, "Tasks");
    const card = () => [...d.querySelectorAll(".cs-task")].find((c) => /alpha/.test(c.textContent));
    [...card().querySelectorAll(".tm-moves button")].find((b) => b.textContent === "Hand in").click();
    await settle();
    // Asked, not done yet.
    expect(card().querySelector(".tm-asking input[type=datetime-local]")).not.toBeNull();
    expect(taskOf(dom, "t1").state).toBeUndefined();
    [...card().querySelectorAll(".tm-asking button")].find((b) => b.textContent === "Hand in").click();
    await settle();
    expect(taskOf(dom, "t1")).toMatchObject({ state: "submitted", submittedAt: start + 3_600_000 });
    expect(d.querySelector('.cs-col[aria-label="In review"]').textContent).toMatch(/alpha/);
  }, 25_000);

  it("ticks tasks across projects and answers them together, undoably", async () => {
    const dom = await boot(seed2, { "meter:look": "console" });
    const d = dom.window.document;
    await settle();
    await clickTab(d, "Tasks");
    for (const c of d.querySelectorAll(".cs-task .tm-check")) c.click();
    await settle();
    btn(d, /^Hand in 3$/).click();
    await settle();
    expect(["t1", "t2", "t3"].map((id) => taskOf(dom, id).state)).toEqual(["submitted", "submitted", "submitted"]);
    for (const c of d.querySelectorAll(".cs-task .tm-check")) c.click();
    await settle();
    btn(d, /^Accept 3$/).click();
    await settle();
    expect(["t1", "t2", "t3"].map((id) => taskOf(dom, id).state)).toEqual(["accepted", "accepted", "accepted"]);
    btn(d, /^Undo$/).click();
    await settle();
    expect(taskOf(dom, "t3").state).toBe("submitted");
  }, 25_000);
});
