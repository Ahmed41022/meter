import { describe, expect, it } from "vitest";
import { KIND, pauseSession, resumeSession, startSession, stopSession } from "../src/domain/sessions.js";
import { switchTask } from "../src/domain/switchTask.js";
import {
  breakMsOf, sittingsOf, stopWorkSession, workSession, workSessionId,
} from "../src/domain/workSession.js";
import { isOpen } from "../src/domain/time.js";
import { prefOf, setPref } from "../src/domain/prefs.js";

const T = 1_700_000_000_000;
const MIN = 60_000;
const HOUR = 60 * MIN;
const tasks = [{ id: "t1", label: "one" }, { id: "t2", label: "two" }, { id: "t3", label: "three" }];
const A = { id: "A", name: "A", currentRate: 60, currency: "USD", tasks };
const B = { id: "B", name: "B", currentRate: 60, currency: "USD", tasks, parallelTasks: true };
const C = { id: "C", name: "C", currentRate: 60, currency: "USD", tasks };
const base = { projects: [A, B, C], sessions: [] };
const BREAK = breakMsOf(60);
const byId = (s, id) => s.sessions.find((x) => x.id === id);
const ws = (s, id, now) => workSession(s.sessions, byId(s, id), now, BREAK);

describe("one work session across switches", () => {
  it("keeps its clock and money going when the task changes", () => {
    let s = startSession(base, A, { now: T, id: "s1", taskId: "t1" });
    s = switchTask(s, "s1", "t2", { now: T + 20 * MIN, id: "s2" });
    s = switchTask(s, "s2", "t3", { now: T + 50 * MIN, id: "s3" });
    expect(byId(s, "s2").workSession).toBe("s1");
    expect(byId(s, "s3").workSession).toBe("s1");
    const now = T + 70 * MIN;
    expect(ws(s, "s3", now)).toMatchObject({ ms: 70 * MIN, cents: 7000, from: T });
    expect(sittingsOf(s.sessions, byId(s, "s3")).map((x) => x.id)).toEqual(["s1", "s2", "s3"]);
  });

  it("goes on through idle time but does not count it", () => {
    let s = startSession(base, A, { now: T, id: "s1", taskId: "t1" });
    s = startSession(s, A, { now: T + 30 * MIN, id: "i1", taskId: "t1", kind: KIND.IDLE });
    s = startSession(s, A, { now: T + 40 * MIN, id: "s2", taskId: "t1" });
    expect(workSessionId(byId(s, "i1"))).toBe("s1");
    expect(workSessionId(byId(s, "s2"))).toBe("s1");
    expect(ws(s, "s2", T + 60 * MIN)).toMatchObject({ ms: 50 * MIN, from: T });
  });

  it("starts again after a pause longer than the break, and not after a shorter one", () => {
    let s = startSession(base, A, { now: T, id: "s1", taskId: "t1" });
    s = pauseSession(s, "s1", T + 30 * MIN);
    s = resumeSession(s, "s1", T + 80 * MIN);
    expect(ws(s, "s1", T + 90 * MIN)).toMatchObject({ ms: 40 * MIN, from: T });
    s = pauseSession(s, "s1", T + 90 * MIN);
    s = resumeSession(s, "s1", T + 90 * MIN + HOUR + MIN);
    const now = T + 90 * MIN + HOUR + 11 * MIN;
    expect(ws(s, "s1", now)).toMatchObject({ ms: 10 * MIN, from: T + 90 * MIN + HOUR + MIN });
    // A longer break setting keeps it one session.
    expect(workSession(s.sessions, byId(s, "s1"), now, breakMsOf(90))).toMatchObject({ ms: 50 * MIN, from: T });
  });

  it("starts again after idling longer than the break", () => {
    let s = startSession(base, A, { now: T, id: "s1", taskId: "t1" });
    s = startSession(s, A, { now: T + 10 * MIN, id: "i1", kind: KIND.IDLE });
    s = startSession(s, A, { now: T + 10 * MIN + 2 * HOUR, id: "s2", taskId: "t2" });
    expect(ws(s, "s2", T + 2 * HOUR + 15 * MIN)).toMatchObject({ ms: 5 * MIN, from: T + 10 * MIN + 2 * HOUR });
  });

  it("begins anew after Stop, and on another project", () => {
    let s = startSession(base, A, { now: T, id: "s1", taskId: "t1" });
    s = stopSession(s, "s1", T + 10 * MIN);
    s = startSession(s, A, { now: T + 11 * MIN, id: "s2", taskId: "t2" });
    expect(byId(s, "s2").workSession).toBeUndefined();
    s = startSession(s, C, { now: T + 20 * MIN, id: "s3" });
    expect(byId(s, "s3").workSession).toBeUndefined();
    expect(ws(s, "s2", T + 20 * MIN).ms).toBe(9 * MIN);
  });

  it("counts tasks running side by side once, and Stop and save stops them all", () => {
    let s = startSession(base, B, { now: T, id: "s1", taskId: "t1" });
    s = startSession(s, B, { now: T + 10 * MIN, id: "s2", taskId: "t2" });
    expect(byId(s, "s2").workSession).toBe("s1");
    expect(ws(s, "s2", T + 30 * MIN).ms).toBe(30 * MIN);
    const stopped = stopWorkSession(s, "s2", T + 30 * MIN);
    expect(stopped.sessions.filter(isOpen)).toHaveLength(0);
  });

  it("leaves every sitting written before it a session of its own", () => {
    const old = { id: "o", projectId: "A", kind: "billed", rate: 60, currency: "USD", createdAt: T,
      segments: [{ startedAt: T, endedAt: T + HOUR }], closedAt: T + HOUR, deletedAt: null };
    expect(workSession([old], old, T + 2 * HOUR, BREAK)).toMatchObject({ ms: HOUR, from: T });
    // Asked with a list that does not hold it, it still counts itself.
    expect(workSession([], old, T + 2 * HOUR, BREAK).ms).toBe(HOUR);
  });

  it("keeps the break as a synced preference, an hour unless changed", () => {
    expect(prefOf({}, "sessionBreakMin")).toBe(60);
    const s = setPref({}, "sessionBreakMin", 30, T);
    expect(prefOf(s, "sessionBreakMin")).toBe(30);
    expect(setPref({}, "sessionBreakMin", 2, T)).toEqual({});
  });
});

describe("a pause longer than the break", () => {
  it("closes the sitting at the moment it was paused, and leaves shorter pauses and running ones open", async () => {
    const { endLongPauses } = await import("../src/domain/workSession.js");
    let s = startSession(base, A, { now: T, id: "s1", taskId: "t1" });
    s = pauseSession(s, "s1", T + 20 * MIN);
    // A task running beside it (a side-by-side project), which no pause touches.
    s = startSession(s, B, { now: T + 30 * MIN, id: "s2", taskId: "t1" });
    expect(endLongPauses(s, T + 20 * MIN + HOUR, BREAK)).toBe(s);
    const later = endLongPauses(s, T + 20 * MIN + HOUR + 1, BREAK);
    expect(byId(later, "s1").closedAt).toBe(T + 20 * MIN);
    expect(isOpen(byId(later, "s2"))).toBe(true);
    // Doing it again, here or on another device, changes nothing.
    expect(endLongPauses(later, T + 5 * HOUR, BREAK)).toBe(later);
  });
});
