// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from "vitest";
import { createElement, act } from "react";
import { createRoot } from "react-dom/client";
import { KIND, startSession } from "../src/domain/sessions.js";
import { TASK } from "../src/domain/taskState.js";
import {
  commandFor, taskbarMenuFor, taskbarMenuKey, useTaskbarMenu,
} from "../src/ui/app/useTaskbarMenu.js";

globalThis.IS_REACT_ACT_ENVIRONMENT = true;

const T = 1_700_000_000_000;
const MIN = 60_000;
const tasks = [
  { id: "t1", label: "one" }, { id: "t2", label: "two" }, { id: "t3", label: "three" },
  { id: "t4", label: "four" }, { id: "t5", label: "five" }, { id: "t6", label: "six", state: TASK.ACCEPTED },
];
const A = { id: "A", name: "A", currentRate: 60, currency: "USD", tasks };
const base = { projects: [A], sessions: [] };
const running = startSession(base, A, { now: T, id: "s1", kind: KIND.BILLED, taskId: "t1" });
const session = running.sessions[0];

describe("what the taskbar menu offers", () => {
  it("is empty when nothing runs", () => {
    expect(taskbarMenuFor(base, null, T)).toEqual({ items: [], stop: null });
  });

  it("offers at most four other tasks that still take time, and the meter to stop", () => {
    const menu = taskbarMenuFor(running, session, T + MIN);
    expect(menu.stop).toBe("s1");
    expect(menu.items).toHaveLength(4);
    expect(menu.items.map((i) => i.taskId)).not.toContain("t1");
    expect(menu.items.map((i) => i.taskId)).not.toContain("t6");
    expect(menu.items.every((i) => i.sessionId === "s1")).toBe(true);
    expect(menu.items.find((i) => i.taskId === "t2").label).toBe("two");
  });

  it("has the same key from one tick to the next, and another when it changes", () => {
    const a = taskbarMenuKey(taskbarMenuFor(running, session, T + MIN));
    expect(taskbarMenuKey(taskbarMenuFor(running, session, T + 2 * MIN))).toBe(a);
    const renamed = { ...running, projects: [{ ...A, tasks: tasks.map((t) => (t.id === "t2" ? { ...t, label: "2" } : t)) }] };
    expect(taskbarMenuKey(taskbarMenuFor(renamed, session, T + MIN))).not.toBe(a);
  });
});

describe("which commands from the taskbar are carried out", () => {
  it("only those that name the meter running now", () => {
    expect(commandFor({ type: "switch", sessionId: "s1", taskId: "t2" }, session)).toEqual({ type: "switch", taskId: "t2" });
    expect(commandFor({ type: "stop", sessionId: "s1" }, session)).toEqual({ type: "stop" });
    expect(commandFor({ type: "stop", sessionId: "old" }, session)).toBeNull();
    expect(commandFor({ type: "stop", sessionId: "s1" }, null)).toBeNull();
    expect(commandFor({ type: "switch", sessionId: "s1" }, session)).toBeNull();
    expect(commandFor({ type: "other", sessionId: "s1" }, session)).toBeNull();
    expect(commandFor(null, session)).toBeNull();
  });
});

describe("the hook", () => {
  let root;
  let host;
  afterEach(() => {
    act(() => root?.unmount());
    host?.remove();
    delete globalThis.meterShell;
  });

  const mount = (props) => {
    host = document.createElement("div");
    root = createRoot(host);
    const Probe = (p) => { useTaskbarMenu(p); return null; };
    const render = (p) => act(() => root.render(createElement(Probe, p)));
    render(props);
    return render;
  };

  it("does nothing without a shell, or with an older one", () => {
    const props = { state: running, now: T, running: session, onSwitch: vi.fn(), onStop: vi.fn() };
    expect(() => mount(props)).not.toThrow();
    act(() => root.unmount());
    globalThis.meterShell = { setTitleBar() {} };
    expect(() => mount(props)).not.toThrow();
  });

  it("sends the menu once, not every tick, and clears it when the meter stops", () => {
    const setJumpList = vi.fn();
    globalThis.meterShell = { setJumpList, onCommand: () => () => {} };
    const props = { state: running, now: T + MIN, running: session, onSwitch: vi.fn(), onStop: vi.fn() };
    const render = mount(props);
    render({ ...props, now: T + 2 * MIN });
    render({ ...props, now: T + 3 * MIN });
    expect(setJumpList).toHaveBeenCalledTimes(1);
    expect(setJumpList.mock.calls[0][0].stop).toBe("s1");
    render({ ...props, state: base, running: null });
    expect(setJumpList).toHaveBeenCalledTimes(2);
    expect(setJumpList.mock.calls[1][0]).toEqual({ items: [], stop: null });
  });

  it("passes on commands for the running meter only, and stops listening on unmount", () => {
    let deliver;
    const off = vi.fn();
    globalThis.meterShell = { setJumpList() {}, onCommand: (cb) => { deliver = cb; return off; } };
    const onSwitch = vi.fn();
    const onStop = vi.fn();
    mount({ state: running, now: T, running: session, onSwitch, onStop });
    deliver({ type: "switch", sessionId: "s1", taskId: "t3" });
    deliver({ type: "switch", sessionId: "gone", taskId: "t3" });
    deliver({ type: "stop", sessionId: "s1" });
    deliver({ type: "stop", sessionId: "gone" });
    expect(onSwitch.mock.calls).toEqual([["s1", "t3"]]);
    expect(onStop.mock.calls).toEqual([["s1"]]);
    act(() => root.unmount());
    expect(off).toHaveBeenCalledTimes(1);
  });

  it("survives a shell that throws", () => {
    globalThis.meterShell = { setJumpList() { throw new Error("no"); }, onCommand() { throw new Error("no"); } };
    expect(() => mount({ state: running, now: T, running: session })).not.toThrow();
  });
});
