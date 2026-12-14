import { describe, it, expect } from "vitest";
import { APP_ICONS, MATCH, iconBody, iconFor, iconSvg } from "../src/ui/appIcon.js";
import { groupByRecentTask } from "../src/domain/order.js";

describe("app icons", () => {
  it("come to the one picked, the style's own for Match style, or the usual one", () => {
    expect(iconFor("ocean", "pocket")).toBe("ocean");
    expect(iconFor(MATCH, "console")).toBe("terminal");
    expect(iconFor(MATCH, "classic")).toBe("jade");
    expect(iconFor("", "almanac")).toBe("jade");
    expect(iconFor("gone", "pocket")).toBe("jade");
  });

  it("each draw a whole SVG, and two copies never share a gradient id", () => {
    for (const { id } of APP_ICONS) expect(iconSvg(id)).toMatch(/^<svg [^>]*viewBox="0 0 512 512"/);
    expect(iconBody("jade", "x1")).toContain('id="ai-x1"');
    expect(iconBody("jade", "x1")).not.toContain("$");
    expect(iconBody("jade", "x2")).not.toContain("ai-x1");
  });
});

describe("sessions by recent task", () => {
  const row = (id, task, at) => ({ id, task, at });
  const rows = [row("a", "t1", 1), row("b", "t2", 5), row("c", "t1", 9), row("d", null, 3)];
  const run = (desc) => groupByRecentTask(rows, (r) => r.task, (r) => r.at, desc)
    .map((g) => [g.key, g.rows.map((r) => r.id)]);

  it("puts the task worked last first, newest first inside each", () => {
    expect(run(true)).toEqual([["t1", ["c", "a"]], ["t2", ["b"]], [null, ["d"]]]);
  });

  it("turns the groups round, not the rows inside them", () => {
    expect(run(false)).toEqual([[null, ["d"]], ["t2", ["b"]], ["t1", ["c", "a"]]]);
  });
});
