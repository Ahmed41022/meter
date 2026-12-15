import { describe, expect, it } from "vitest";
import { KIND, liveSessions, pauseSession, startSession, stopSession } from "../src/domain/sessions.js";
import { SWITCH_GRACE_MS, switchKind, switchTargets, switchTask, undoSwitch } from "../src/domain/switchTask.js";
import { isRunning, elapsedMs } from "../src/domain/time.js";
import { TASK } from "../src/domain/taskState.js";

const T = 1_700_000_000_000;
const MIN = 60_000;
const tasks = [{ id: "t1", label: "one" }, { id: "t2", label: "two" }, { id: "t3", label: "three" }];
const project = (id, extra = {}) => ({ id, name: id, currentRate: 60, currency: "USD", tasks, ...extra });
const A = project("A");
const B = project("B", { parallelTasks: true });
const base = { projects: [A, B], sessions: [] };
const begin = (p, taskId, at = T, id = "s1", kind = KIND.BILLED, state = base) =>
  startSession(state, p, { now: at, id, taskId, kind });
const live = (s) => liveSessions(s.sessions);
const byId = (s, id) => s.sessions.find((x) => x.id === id);

describe("switching the meter to another task", () => {
  it("ends the sitting at the switch and starts the next at the same instant", () => {
    const s0 = begin(A, "t1");
    const at = T + 20 * MIN;
    expect(switchKind(s0, "s1", "t2", at)).toBe("split");
    const s1 = switchTask(s0, "s1", "t2", { now: at, id: "s2", device: "pc" });
    expect(byId(s1, "s1")).toMatchObject({ closedAt: at, taskId: "t1" });
    expect(byId(s1, "s1").segments.at(-1).endedAt).toBe(at);
    expect(byId(s1, "s2")).toMatchObject({ taskId: "t2", createdAt: at, kind: KIND.BILLED, device: "pc", rate: 60 });
    expect(byId(s1, "s2").segments[0].startedAt).toBe(at);
    expect(live(s1).filter(isRunning).map((x) => x.id)).toEqual(["s2"]);
  });

  it("keeps idle time idle", () => {
    const s1 = switchTask(begin(A, "t1", T, "s1", KIND.IDLE), "s1", "t2", { now: T + 5 * MIN, id: "s2" });
    expect(byId(s1, "s2").kind).toBe(KIND.IDLE);
  });

  it("re-files a sitting under a minute old instead of leaving a scrap", () => {
    const s0 = begin(A, "t1");
    const at = T + SWITCH_GRACE_MS - 1;
    expect(switchKind(s0, "s1", "t2", at)).toBe("refile");
    const s1 = switchTask(s0, "s1", "t2", { now: at, id: "s2" });
    expect(s1.sessions).toHaveLength(1);
    expect(byId(s1, "s1")).toMatchObject({ taskId: "t2", closedAt: null });
  });

  it("switches from a paused sitting too, and to no task", () => {
    const s0 = pauseSession(begin(A, "t1"), "s1", T + 10 * MIN);
    const s1 = switchTask(s0, "s1", null, { now: T + 30 * MIN, id: "s2" });
    expect(byId(s1, "s1").closedAt).toBe(T + 30 * MIN);
    expect(elapsedMs(byId(s1, "s1"), T + 30 * MIN)).toBe(10 * MIN);
    expect(byId(s1, "s2").taskId).toBe(null);
  });

  it("does nothing to the same task, a done task, a stopped sitting or a paused project", () => {
    const s0 = begin(A, "t1");
    const later = T + 10 * MIN;
    expect(switchTask(s0, "s1", "t1", { now: later, id: "s2" })).toBe(s0);
    const done = { ...s0, projects: [{ ...A, tasks: [tasks[0], { ...tasks[1], state: TASK.SUBMITTED }] }, B] };
    expect(switchKind(done, "s1", "t2", later)).toBe(null);
    expect(switchTask(done, "s1", "t2", { now: later, id: "s2" })).toBe(done);
    const stopped = stopSession(s0, "s1", later);
    expect(switchTask(stopped, "s1", "t2", { now: later + MIN, id: "s2" })).toBe(stopped);
    const paused = { ...s0, projects: [{ ...A, status: "paused" }, B] };
    expect(switchKind(paused, "s1", "t2", later)).toBe(null);
  });

  it("in a side-by-side project ends only the sitting left, and fronts a task already running", () => {
    let s = begin(B, "t1");
    s = startSession(s, B, { now: T + MIN, id: "s2", taskId: "t2" });
    s = startSession(s, B, { now: T + 2 * MIN, id: "s3", taskId: "t3" });
    const at = T + 30 * MIN;
    expect(switchKind(s, "s1", "t2", at)).toBe("join");
    const joined = switchTask(s, "s1", "t2", { now: at, id: "s4" });
    expect(byId(joined, "s1").closedAt).toBe(at);
    expect(byId(joined, "s4")).toBeUndefined();
    expect(byId(joined, "s2").mainAt).toBe(at);
    expect(live(joined).filter(isRunning).map((x) => x.id)).toEqual(["s2", "s3"]);
    // A task with no meter: a new sitting beside the others.
    const split = switchTask(stopSession(s, "s3", at), "s1", "t3", { now: at, id: "s4" });
    expect(live(split).filter(isRunning).map((x) => x.id)).toEqual(["s2", "s4"]);
  });
});

describe("undoing a switch", () => {
  it("joins a split back into one sitting and removes the new one", () => {
    const s0 = begin(A, "t1");
    const at = T + 20 * MIN;
    const s1 = switchTask(s0, "s1", "t2", { now: at, id: "s2" });
    const back = undoSwitch(s1, { fromId: "s1", prevTaskId: "t1", toId: "s2", at }, at + 5000, "pc");
    expect(byId(back, "s1")).toMatchObject({ closedAt: null, taskId: "t1", device: "pc" });
    expect(byId(back, "s1").segments).toHaveLength(1);
    expect(elapsedMs(byId(back, "s1"), at + 5000)).toBe(20 * MIN + 5000);
    expect(byId(back, "s2").deletedAt).toBe(at + 5000);
    expect(live(back).filter(isRunning).map((x) => x.id)).toEqual(["s1"]);
  });

  it("puts a re-filed sitting back on its task", () => {
    const s1 = switchTask(begin(A, "t1"), "s1", "t2", { now: T + 1000, id: "s2" });
    const back = undoSwitch(s1, { fromId: "s1", prevTaskId: "t1", toId: "s2", at: T + 1000 }, T + 3000);
    expect(byId(back, "s1").taskId).toBe("t1");
  });

  it("reopens the sitting left when the switch fronted another", () => {
    let s = begin(B, "t1");
    s = startSession(s, B, { now: T + MIN, id: "s2", taskId: "t2" });
    const at = T + 30 * MIN;
    const joined = switchTask(s, "s1", "t2", { now: at, id: "s3" });
    const back = undoSwitch(joined, { fromId: "s1", prevTaskId: "t1", toId: "s3", at }, at + 1000);
    expect(live(back).filter(isRunning).map((x) => x.id)).toEqual(["s1", "s2"]);
  });

  it("leaves things alone once they have moved on", () => {
    const at = T + 20 * MIN;
    const s1 = switchTask(begin(A, "t1"), "s1", "t2", { now: at, id: "s2" });
    const stoppedSince = stopSession(s1, "s2", at + 2000);
    expect(undoSwitch(stoppedSince, { fromId: "s1", prevTaskId: "t1", toId: "s2", at }, at + 3000)).toBe(stoppedSince);
    expect(undoSwitch(s1, { fromId: "s1", prevTaskId: "t1", toId: "s2", at: at - 1 }, at + 3000)).toBe(s1);
  });
});

describe("the tasks offered to switch to", () => {
  it("puts the task just left first, then the others by when they were last worked, never done ones", () => {
    let s = { ...base, projects: [{ ...A, tasks: [...tasks, { id: "t4", label: "four" }, { id: "t5", label: "five", state: TASK.ACCEPTED }] }, B] };
    const P = s.projects[0];
    s = startSession(s, P, { now: T, id: "s1", taskId: "t3" });
    s = switchTask(s, "s1", "t1", { now: T + 10 * MIN, id: "s2" });
    s = switchTask(s, "s2", "t2", { now: T + 20 * MIN, id: "s3" });
    const ids = switchTargets(s, P, "t2", T + 25 * MIN).map((t) => t.id);
    // t1 was just left, t3 before it; t4 never worked; t5 is done; t2 is the meter's own.
    expect(ids).toEqual(["t1", "t3", "t4"]);
    expect(switchTargets(s, P, "t2", T + 25 * MIN, 1).map((t) => t.id)).toEqual(["t1"]);
  });
});
