/**
 * Unpaid work, in the app: a task marked unpaid from its editor, and single
 * sessions marked unpaid from the session list.
 * @vitest-environment node
 */
import { describe, it, expect } from "vitest";
import { settle, boot, btn, toProjects, guardBuiltApp } from "./app.integration.helpers.js";

guardBuiltApp();

const H = 3_600_000;
const now = Date.now();
/** $80 an hour, paid once accepted, $10 for each task handed in. */
const seed = {
  projects: [{
    id: "a", name: "Gateway", currentRate: 80, onCompletion: 10, paysOnAcceptance: true, currency: "USD",
    createdAt: now - 30 * H, sessionGoal: null, overallGoal: null,
    tasks: [{ id: "t1", label: "onboarding", createdAt: now - 30 * H }],
  }],
  sessions: [1, 2].map((n) => ({
    id: `s${n}`, projectId: "a", kind: "billed", taskId: "t1", rate: 80, currency: "USD",
    createdAt: now - (n + 2) * H, closedAt: now - (n + 1) * H, deletedAt: null,
    segments: [{ startedAt: now - (n + 2) * H, endedAt: now - (n + 1) * H }],
  })),
  earnings: [],
};
const stored = (dom) => JSON.parse(dom.window.localStorage.getItem("meter:v1"));
const open = async () => {
  const dom = await boot(seed);
  await settle();
  const d = dom.window.document;
  await toProjects(d, "Work");
  d.querySelector(".card").click();
  await settle();
  return { dom, d };
};

describe("unpaid work", () => {
  it("a task marked unpaid earns nothing, and handed in it is done with nothing in review", async () => {
    const { dom, d } = await open();
    [...d.querySelectorAll(".trow button.linkish")].find((b) => b.textContent === "edit").click();
    await settle();
    d.querySelector(".unpaid-check input").click();
    await settle();
    btn(d, /^Save$/).click();
    await settle();
    expect(stored(dom).projects[0].tasks[0].unpaid).toBe(true);
    const row = () => d.querySelector(".trow").textContent;
    expect(row()).toMatch(/unpaid/);
    expect(row()).toMatch(/\$0\.00/);
    btn(d, /^Select all 1$/)?.click() ?? d.querySelector(".trow input[type=checkbox]").click();
    await settle();
    btn(d, /^Submit 1$/).click();
    await settle();
    expect(stored(dom).earnings.filter((e) => !e.deletedAt)).toEqual([]);
    expect(row()).toMatch(/handed in/);
    expect(row()).not.toMatch(/in review|not claimed/);
  }, 30_000);

  it("sessions marked unpaid keep their time and lose their money", async () => {
    const { dom, d } = await open();
    if (!d.querySelector(".row.pick")) { btn(d, /sessions/i)?.click(); await settle(); }
    d.querySelector(".row.pick .row-check").click();
    await settle();
    btn(d, /^Unpaid time$/).click();
    await settle();
    const unpaid = stored(dom).sessions.filter((s) => s.unpaid);
    expect(unpaid).toHaveLength(1);
    const rows = [...d.querySelectorAll(".row.pick")].map((r) => r.textContent);
    expect(rows.filter((t) => /Unpaid/.test(t))).toHaveLength(1);
    // One hour paid at $80, one unpaid.
    expect(d.querySelector(".trow").textContent).toMatch(/\$80\.00/);
  }, 30_000);
});
