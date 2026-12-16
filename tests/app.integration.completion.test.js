/**
 * What completion pays, bonus campaigns, and the "?" beside a setting.
 * Drives the built artifact.
 */
import { describe, it, expect } from "vitest";
import { boot, btn, guardBuiltApp, setValue, settle, toProjects } from "./app.integration.helpers.js";

guardBuiltApp();

const H = 3_600_000;
const WEEKLY = { kind: "weekly", cutoff: 1, payday: 5, after: 1, closesAt: 180, zone: null };
const day = (t) => {
  const d = new Date(t);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
};
const seed = (project = {}, earnings = []) => {
  const now = Date.now();
  const s = (id, taskId, ago) => ({
    id, projectId: "p", taskId, kind: "billed", rate: 0, currency: "USD", createdAt: now - ago,
    segments: [{ startedAt: now - ago, endedAt: now - ago + 2 * H }], closedAt: now - ago + 2 * H,
    deletedAt: null, status: "pending",
  });
  return {
    projects: [{
      id: "p", name: "Code Behavior", company: "Alignerr", currentRate: 0, perTask: 500, paysOnAcceptance: true,
      currency: "USD", createdAt: 1, sessionGoal: null, overallGoal: null,
      tasks: [
        { id: "no", label: "Rejected one", createdAt: 1, state: "cancelled", stateAt: now - 20 * H, submittedAt: now - 30 * H },
        { id: "yes", label: "Accepted one", createdAt: 1, state: "accepted", stateAt: now - 20 * H, submittedAt: now - 30 * H },
        { id: "wait", label: "Waiting one", createdAt: 1, state: "submitted", stateAt: now - 10 * H, submittedAt: now - 10 * H },
      ],
      ...project,
    }],
    sessions: [s("a", "no", 40 * H), s("b", "yes", 36 * H), s("c", "wait", 12 * H)],
    earnings,
    companies: [{ id: "co:alignerr", name: "Alignerr", payPeriod: WEEKLY, createdAt: 1, deletedAt: null }],
    prefs: [{ id: "newsSeen", value: "9.9.9", createdAt: 1, deletedAt: null }],
  };
};
const stored = (dom) => JSON.parse(dom.window.localStorage.getItem("meter:v1"));
const proj = (dom) => stored(dom).projects[0];
const section = (d) => [...d.querySelectorAll(".sec")].find((x) => /^Settings/.test(x.querySelector(".sec-head")?.textContent ?? ""));
const open = async (state) => {
  const dom = await boot(state);
  const d = dom.window.document;
  await toProjects(d, "Work");
  d.querySelector(".card").click();
  await settle();
  section(d).querySelector(".sec-head button").click();
  await settle();
  return { dom, d };
};
const field = (root, label) => [...root.querySelectorAll("label.field")]
  .find((l) => l.querySelector(".eyebrow")?.textContent.startsWith(label))?.querySelector("input, select");
const type = async (dom, el, v) => { setValue(dom.window, el, v); await settle(); };
const save = (d) => [...section(d).querySelectorAll("button")].find((b) => /Save changes/.test(b.textContent));
const reach = async (d, words) => {
  [...d.querySelectorAll('[aria-label="How far the change reaches"] button')].find((b) => b.textContent === words).click();
  await settle();
};
const linesOf = (dom, taskId) => (stored(dom).earnings ?? []).filter((e) => !e.deletedAt && (e.taskIds ?? []).includes(taskId));
const addBonus = async (dom, d, kind, { amount, later = "0", name = "", from = "" }) => {
  await type(dom, d.querySelector('select[aria-label="Add a bonus"]'), kind);
  await type(dom, d.querySelector('[aria-label="Bonus amount"]'), amount);
  await type(dom, d.querySelector('[aria-label="Bonus arrives"]'), later);
  if (name) await type(dom, d.querySelector('[aria-label="Bonus name"]'), name);
  if (from) await type(dom, d.querySelector('[aria-label="Bonus from"]'), from);
  btn(d, /^Add bonus$/).click();
  await settle();
};

describe("what completion pays, in a project's settings", () => {
  it("asks for it beside the acceptance price, and pays the tasks already in when the past is included", async () => {
    const { dom, d } = await open(seed());
    expect(field(section(d), "On acceptance").value).toBe("500");
    await type(dom, field(section(d), "On acceptance"), "400");
    await type(dom, field(section(d), "On completion"), "100");
    expect(section(d).textContent).toMatch(/Accepted pays \$500\.00 a task, rejected \$100\.00\./);
    expect(section(d).textContent).toMatch(/Apply the new completion price/);
    await reach(d, "Past included");
    expect(section(d).textContent).toMatch(/rejected ones too, is paid the new completion price/);
    save(d).click();
    await settle();
    expect(proj(dom)).toMatchObject({ perTask: 400, onCompletion: 100 });
    for (const id of ["no", "yes", "wait"]) {
      expect(linesOf(dom, id).map((e) => [e.cents, e.status, e.onCompletion])).toEqual([[10_000, "paid", true]]);
    }
    // The rejected task's $100 is coming on a payday.
    btn(d, /All projects/).click();
    await settle();
    await toProjects(d, "Payments");
    const upcoming = [...d.querySelectorAll(".sec")].find((x) => /Upcoming payments/.test(x.textContent));
    expect(upcoming.querySelector(".payrow .trow-sub").textContent).toBe("Alignerr · 2 tasks");
    upcoming.querySelector(".payrow .trow").click();
    await settle();
    // A line of its own, called what it is, never "per accepted item".
    expect([...upcoming.querySelectorAll(".payline-name")].map((x) => x.textContent))
      .toEqual(expect.arrayContaining(["On completion · Rejected one · Code Behavior"]));
  }, 30_000);

  it("from now on, leaves the tasks already in as they were, and refuses an amount that is not one", async () => {
    const { dom, d } = await open(seed());
    await type(dom, field(section(d), "On completion"), "-3");
    expect(save(d).disabled).toBe(true);
    expect(section(d).textContent).toMatch(/has to be a number above zero/);
    await type(dom, field(section(d), "On completion"), "100");
    save(d).click();
    await settle();
    expect(proj(dom).onCompletion).toBe(100);
    expect(stored(dom).earnings ?? []).toEqual([]);
  }, 30_000);
});

describe("bonus campaigns", () => {
  it("are none to begin with, added from a list, saved with the rest, and paid on acceptance", async () => {
    const { dom, d } = await open(seed());
    const picker = d.querySelector('select[aria-label="Add a bonus"]');
    expect(picker.value).toBe("");
    expect([...picker.options].map((o) => o.textContent)).toEqual([
      "No bonus", "Flat amount per accepted task", "Extra per hour once accepted",
      "Flat amount per task handed in", "Custom…", "Rate boost", "Target bonus",
    ]);
    await addBonus(dom, d, "accepted", { amount: "250", later: "1", name: "December" });
    expect(section(d).querySelector(".bonus-row").textContent)
      .toMatch(/December\$250\.00 for every task accepted, 1 payday after the task's\./);
    expect(section(d).textContent).toMatch(/Unsaved changes/);
    save(d).click();
    await settle();
    expect(proj(dom).bonuses).toEqual([expect.objectContaining({
      name: "December", amount: 250, per: "task", on: "acceptance", later: 1, from: null, until: null,
    })]);
    // Accepting the task waiting for an answer pays it, a payday behind.
    [...d.querySelectorAll(".trow")].find((r) => /Waiting one/.test(r.textContent)).querySelector("input.row-check").click();
    await settle();
    btn(d, /^Accepted 1$/).click();
    await settle();
    expect(d.querySelector(".toast").textContent).toMatch(/\$250\.00 in campaign bonuses, some on a later payday\./);
    expect(linesOf(dom, "wait").filter((e) => e.bonusId).map((e) => [e.cents, e.later, e.note]))
      .toEqual([[25_000, 1, "December · Waiting one"]]);
  }, 30_000);

  it("set up from scratch, can pay per hour on completion, and be changed and removed", async () => {
    const { dom, d } = await open(seed());
    await type(dom, d.querySelector('select[aria-label="Add a bonus"]'), "custom");
    await type(dom, d.querySelector('[aria-label="Bonus paid for"]'), "hour");
    await type(dom, d.querySelector('[aria-label="Bonus paid when"]'), "completion");
    await type(dom, d.querySelector('[aria-label="Bonus amount"]'), "15");
    await type(dom, d.querySelector('[aria-label="Bonus from"]'), "2026-12-10");
    await type(dom, d.querySelector('[aria-label="Bonus until"]'), "2026-12-01");
    expect(section(d).textContent).toMatch(/The last day is before the first\./);
    expect(btn(d, /^Add bonus$/).disabled).toBe(true);
    await type(dom, d.querySelector('[aria-label="Bonus until"]'), "2026-12-31");
    btn(d, /^Add bonus$/).click();
    await settle();
    expect(section(d).querySelector(".bonus-sub").textContent)
      .toMatch(/\$15\.00 an hour on every task handed in, .* to .*, with the task's pay\./);
    // Another beside it: they can run at the same time.
    await addBonus(dom, d, "completed", { amount: "20" });
    expect(section(d).querySelectorAll(".bonus-row")).toHaveLength(2);
    btn(section(d), /^Edit$/).click();
    await settle();
    await type(dom, d.querySelector('[aria-label="Bonus amount"]'), "18");
    btn(d, /^Keep changes$/).click();
    await settle();
    expect(section(d).querySelector(".bonus-sub").textContent).toMatch(/\$18\.00 an hour/);
    [...section(d).querySelectorAll("button")].find((b) => b.getAttribute("aria-label") === "Remove Bonus campaign"
      && b.closest(".bonus-row").textContent.includes("$20.00")).click();
    await settle();
    save(d).click();
    await settle();
    expect(proj(dom).bonuses.map((b) => [b.amount, b.per, b.on])).toEqual([[18, "hour", "completion"]]);
  }, 30_000);

  it("says which tasks it missed, and gives it to them with an undo", async () => {
    const from = day(Date.now() - 5 * 24 * H);
    const bonus = { id: "b1", name: "Week", amount: 250, per: "task", on: "acceptance", later: 1, from, until: null };
    const { dom, d } = await open(seed({ bonuses: [bonus] }));
    expect(section(d).textContent).toMatch(/1 task accepted while it ran doesn't have it\./);
    btn(section(d), /^Give it to it$/).click();
    await settle();
    expect(linesOf(dom, "yes").map((e) => [e.cents, e.bonusId, e.status])).toEqual([[25_000, "b1", "paid"]]);
    expect(section(d).textContent).not.toMatch(/doesn't have it/);
    btn(d, /^Undo$/).click();
    await settle();
    expect(linesOf(dom, "yes")).toEqual([]);
  }, 30_000);
});

describe("the create card", () => {
  it("takes what completion pays and a bonus, both optional", async () => {
    const dom = await boot(seed());
    const d = dom.window.document;
    await toProjects(d, "Work");
    btn(d, /^New project/i).click();
    await settle();
    const card = d.querySelector(".newproject");
    await type(dom, field(card, "Name"), "Evals");
    [...card.querySelectorAll('[aria-label="How this project pays"] button')].find((b) => b.textContent === "Per task").click();
    await settle();
    await type(dom, field(card, "On acceptance"), "400");
    await type(dom, field(card, "On completion"), "100");
    await addBonus(dom, d, "accepted", { amount: "250", later: "1" });
    btn(d, /^Add project$/).click();
    await settle();
    const p = stored(dom).projects.find((x) => x.name === "Evals");
    expect(p).toMatchObject({ perTask: 400, onCompletion: 100, paysOnAcceptance: true });
    expect(p.bonuses).toEqual([expect.objectContaining({ amount: 250, later: 1, on: "acceptance" })]);
  }, 30_000);
});

describe("the ? beside a setting", () => {
  it("opens what it means under the label, and closes it again", async () => {
    const { d } = await open(seed());
    const q = section(d).querySelector('.help-q[aria-label="About on completion"]');
    expect(q.getAttribute("aria-expanded")).toBe("false");
    expect(section(d).textContent).not.toMatch(/accepted or rejected, on the task's payday/);
    q.click();
    await settle();
    expect(q.getAttribute("aria-expanded")).toBe("true");
    expect(section(d).textContent).toMatch(/accepted or rejected, on the task's payday/);
    // The label is still just its words, and the box still takes what is typed.
    expect(q.closest(".eyebrow").textContent).toBe("On completion (USD)");
    q.click();
    await settle();
    expect(section(d).textContent).not.toMatch(/accepted or rejected, on the task's payday/);
  }, 30_000);
});
