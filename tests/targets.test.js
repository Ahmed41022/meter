import { describe, expect, it } from "vitest";
import { addCampaign, localDay, removeCampaign, setDayCounted, setProjectCounted, setTaskCounted } from "../src/domain/campaigns.js";
import { lineId, settleTargets, targetProgress } from "../src/domain/targets.js";
import { liveCampaigns } from "../src/domain/campaigns.js";

const H = 3_600_000;
const DAY = 24 * H;
// A Wednesday, 10:00 on the owner's clock.
const T = new Date(2026, 11, 16, 10, 0).getTime();

const task = (id, extra = {}) => ({ id, label: id, createdAt: 1, ...extra });
const project = (id, company, tasks = [], extra = {}) => ({
  id, name: `Project ${id}`, company, currentRate: 100, currency: "USD", createdAt: 1, tasks, ...extra,
});
const sitting = (id, projectId, taskId, from, to, extra = {}) => ({
  id, projectId, taskId, kind: "billed", rate: 100, currency: "USD", createdAt: from,
  segments: [{ startedAt: from, endedAt: to }], closedAt: to, deletedAt: null, ...extra,
});
const target = (extra = {}) => ({
  id: "g1", kind: "target", name: "Forty hours", amount: 500, goal: 40, measure: "hours",
  scope: { project: "A" }, projectId: "A", currency: "USD",
  from: localDay(T - 2 * DAY), until: localDay(T + 4 * DAY), createdAt: 1, ...extra,
});
const withTarget = (state, extra) => addCampaign(state, target(extra), 1);
const progress = (state, now) => targetProgress(state, liveCampaigns(state)[0], now);
const line = (state) => (state.earnings ?? []).find((e) => e.id === lineId("g1"));

describe("hours targets", () => {
  it("count the hours worked in its days and are reached the moment they cross the goal", () => {
    const state = withTarget({
      projects: [project("A", "Alignerr", [task("a1")])],
      sessions: [
        sitting("s1", "A", "a1", T - DAY, T - DAY + 3 * H),
        sitting("s2", "A", "a1", T, T + 4 * H),
        // Before its first day: not counted.
        sitting("s0", "A", "a1", T - 5 * DAY, T - 5 * DAY + 9 * H),
      ],
      earnings: [],
    }, { goal: 5 });
    const p = progress(state, T + 5 * H);
    expect(p.done).toBe(7 * H);
    expect(p.goal).toBe(5 * H);
    expect(p.reachedAt).toBe(T + 2 * H);
    expect(p.days.map((d) => d.amount / H)).toEqual([3, 4]);
  });

  it("leave out idle time, unpaid work, days and tasks left out, and other projects", () => {
    let state = withTarget({
      projects: [project("A", "Alignerr", [task("a1"), task("a2"), task("u", { unpaid: true })]), project("B", "Alignerr", [task("b1")])],
      sessions: [
        sitting("s1", "A", "a1", T, T + H),
        sitting("s2", "A", "a2", T - DAY, T - DAY + H),
        sitting("s3", "A", "u", T, T + H),
        sitting("s4", "A", "a1", T, T + H, { kind: "idle" }),
        sitting("s5", "B", "b1", T, T + H),
      ],
      earnings: [],
    });
    expect(progress(state, T + 2 * DAY).done).toBe(2 * H);
    state = setDayCounted(state, "g1", localDay(T - DAY), false);
    expect(progress(state, T + 2 * DAY).done).toBe(H);
    state = setTaskCounted(state, "g1", "A|a1", false);
    expect(progress(state, T + 2 * DAY).done).toBe(0);
  });

  it("count a running sitting up to now", () => {
    const state = withTarget({
      projects: [project("A", null, [task("a1")])],
      sessions: [sitting("s1", "A", "a1", T, null)],
      earnings: [],
    }, { goal: 1 });
    expect(progress(state, T + 30 * 60_000).reachedAt).toBeNull();
    expect(progress(state, T + 2 * H).reachedAt).toBe(T + H);
  });
});

describe("tasks targets", () => {
  const tasks = [
    task("a1", { state: "accepted", stateAt: T - DAY, submittedAt: T - 2 * DAY }),
    task("a2", { state: "accepted", stateAt: T, submittedAt: T - DAY }),
    task("a3", { state: "submitted", stateAt: T + H, submittedAt: T + H }),
    task("a4", { state: "rejected", stateAt: T + 2 * H, submittedAt: T + H }),
    task("a5"),
  ];

  it("count accepted tasks when they were accepted", () => {
    const state = withTarget({ projects: [project("A", null, tasks)], sessions: [], earnings: [] },
      { measure: "accepted", goal: 2 });
    const p = progress(state, T + DAY);
    expect(p.done).toBe(2);
    expect(p.reachedAt).toBe(T);
  });

  it("count tasks handed in when they were, leaving rejected ones out unless asked to count them", () => {
    const base = { projects: [project("A", null, tasks)], sessions: [], earnings: [] };
    const plain = progress(withTarget(base, { measure: "handedIn", goal: 3 }), T + DAY);
    expect(plain.done).toBe(3);
    expect(plain.reachedAt).toBe(T + H);
    const all = withTarget(base, { measure: "handedIn", goal: 4, countRejected: true });
    expect(liveCampaigns(all)[0].countRejected).toBe(true);
    expect(progress(all, T + DAY)).toMatchObject({ done: 4, reachedAt: T + H });
  });

  it("take a target's bonus back when a task that reached it is rejected", () => {
    const one = [task("a1", { state: "submitted", stateAt: T, submittedAt: T })];
    let state = withTarget({ projects: [project("A", null, one)], sessions: [], earnings: [] }, { measure: "handedIn", goal: 1 });
    state = settleTargets(state, T + H);
    expect(line(state).deletedAt).toBeNull();
    const rejected = [task("a1", { state: "rejected", stateAt: T + H, submittedAt: T })];
    state = settleTargets({ ...state, projects: [project("A", null, rejected)] }, T + 2 * H);
    expect(line(state).deletedAt).toBe(T + 2 * H);
  });

  it("count every project of a company but the ones left out", () => {
    const company = (id) => project(id, "Alignerr", [task(`${id}1`, { state: "accepted", stateAt: T })]);
    let state = withTarget({ projects: [company("A"), company("B"), project("C", "Other", [task("c1", { state: "accepted", stateAt: T })])], sessions: [], earnings: [] },
      { measure: "accepted", goal: 2, scope: { company: "alignerr" } });
    expect(progress(state, T + H).done).toBe(2);
    state = setProjectCounted(state, "g1", "B", false);
    const p = progress(state, T + H);
    expect(p.done).toBe(1);
    expect(p.projects).toEqual([
      { id: "A", name: "Project A", off: false }, { id: "B", name: "Project B", off: true },
    ]);
  });
});

describe("a target's line", () => {
  const seed = () => withTarget({
    projects: [project("A", null, [task("a1")])],
    sessions: [sitting("s1", "A", "a1", T, T + 3 * H)],
    earnings: [],
  }, { goal: 2 });

  it("is written once reached, dated the moment it was, and nothing changes when it already stands", () => {
    const before = settleTargets(seed(), T + H);
    expect(line(before)).toBeUndefined();
    const state = settleTargets(seed(), T + 4 * H);
    expect(line(state)).toMatchObject({
      projectId: "A", kind: "bonus", cents: 500_00, currency: "USD", at: T + 2 * H,
      bonusId: "g1", target: true, deletedAt: null, note: "Forty hours · target reached",
    });
    expect(settleTargets(state, T + 5 * H)).toBe(state);
  });

  it("follows the terms, is taken back when no longer reached, and comes back", () => {
    let state = settleTargets(seed(), T + 4 * H);
    state = settleTargets({ ...state, campaigns: state.campaigns.map((c) => ({ ...c, amount: 600 })) }, T + 4 * H);
    expect(line(state).cents).toBe(600_00);
    // The sitting is cut down: only one hour now.
    const shorter = { ...state, sessions: [sitting("s1", "A", "a1", T, T + H)] };
    state = settleTargets(shorter, T + 4 * H);
    expect(line(state).deletedAt).toBe(T + 4 * H);
    state = settleTargets({ ...state, sessions: [sitting("s1", "A", "a1", T, T + 3 * H)] }, T + 5 * H);
    expect(line(state).deletedAt).toBeNull();
    expect(state.earnings.filter((e) => e.id === lineId("g1"))).toHaveLength(1);
  });

  it("goes with the target when it is deleted", () => {
    let state = settleTargets(seed(), T + 4 * H);
    state = settleTargets(removeCampaign(state, "g1", T + 4 * H), T + 4 * H);
    expect(line(state).deletedAt).toBe(T + 4 * H);
  });

  it("is refused without a goal or days in order", () => {
    const base = { projects: [project("A", null)], sessions: [], earnings: [] };
    expect(withTarget(base, { goal: 0 }).campaigns ?? []).toHaveLength(0);
    expect(withTarget(base, { until: localDay(T - 9 * DAY) }).campaigns ?? []).toHaveLength(0);
  });
});
