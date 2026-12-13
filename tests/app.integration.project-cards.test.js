/**
 * The project cards on the Work tab: where their tasks stand, how lately they
 * were worked, and a button that starts or stops the meter without opening
 * the project.
 * @vitest-environment node
 */
import { describe, it, expect } from "vitest";
import { settle, boot, toProjects, guardBuiltApp } from "./app.integration.helpers.js";

guardBuiltApp();

const H = 3_600_000;
const now = Date.now();
const project = (id, name, extra = {}) => ({
  id, name, currentRate: 40, currency: "USD", createdAt: now - 30 * H,
  sessionGoal: null, overallGoal: null, ...extra,
});
const seed = {
  projects: [
    project("a", "Alpha", {
      paysOnAcceptance: true,
      tasks: [
        { id: "t1", label: "first", createdAt: now - 30 * H },
        { id: "t2", label: "second", createdAt: now - 30 * H, state: "submitted", stateAt: now - 2 * H },
      ],
    }),
    project("b", "Beta"),
  ],
  sessions: [{
    id: "s1", projectId: "a", kind: "billed", taskId: "t2", rate: 40, currency: "USD",
    createdAt: now - 3 * H, closedAt: now - 2 * H, deletedAt: null,
    segments: [{ startedAt: now - 3 * H, endedAt: now - 2 * H }],
  }],
  earnings: [],
};
const stored = (dom) => JSON.parse(dom.window.localStorage.getItem("meter:v1"));
const cardOf = (d, name) => [...d.querySelectorAll(".card")].find((c) => c.querySelector(".card-name").textContent.startsWith(name));
const goOf = (d, name) => cardOf(d, name).querySelector(".pc-go");

describe("project cards", () => {
  it("say where the tasks stand and when the project was last worked", async () => {
    const dom = await boot(seed);
    await settle();
    const d = dom.window.document;
    await toProjects(d, "Work");
    const alpha = cardOf(d, "Alpha");
    expect([...alpha.querySelectorAll(".pc-chip")].map((c) => c.textContent)).toEqual(["1 open", "1 in review"]);
    expect(alpha.querySelector(".pc-last").textContent).toMatch(/^Last worked (today|yesterday)$/);
    expect(alpha.querySelectorAll(".pc-spark i")).toHaveLength(14);
    expect(cardOf(d, "Beta").querySelector(".pc-tasks")).toBeNull();
    expect(cardOf(d, "Beta").querySelector(".pc-last").textContent).toBe("Not started yet");
  }, 30_000);

  it("start and stop the meter from the list, and say Switch where a start would stop one", async () => {
    const dom = await boot(seed);
    await settle();
    const d = dom.window.document;
    await toProjects(d, "Work");
    expect(goOf(d, "Beta").getAttribute("aria-label")).toBe("Start Beta");

    goOf(d, "Beta").click();
    await settle();
    const running = () => stored(dom).sessions.filter((s) => !s.closedAt);
    expect(running().map((s) => s.projectId)).toEqual(["b"]);
    // Still on the list, not inside the project.
    expect(cardOf(d, "Beta")).toBeTruthy();
    expect(cardOf(d, "Beta").classList.contains("live")).toBe(true);
    expect(goOf(d, "Beta").getAttribute("aria-label")).toBe("Stop Beta");
    expect(goOf(d, "Alpha").getAttribute("aria-label")).toBe("Switch Alpha");

    goOf(d, "Alpha").click();
    await settle();
    expect(running().map((s) => s.projectId)).toEqual(["a"]);

    goOf(d, "Alpha").click();
    await settle();
    expect(running()).toEqual([]);
    expect(goOf(d, "Alpha").getAttribute("aria-label")).toBe("Start Alpha");
  }, 30_000);

  it("offer no start on a paused project", async () => {
    const dom = await boot({ ...seed, projects: [project("b", "Beta", { status: "paused", statusAt: now - H })] });
    await settle();
    const d = dom.window.document;
    await toProjects(d, "Work");
    expect(goOf(d, "Beta")).toBeNull();
  }, 30_000);
});
