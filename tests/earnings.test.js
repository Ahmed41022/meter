import { describe, it, expect } from "vitest";
import {
  EARNING, PAY, addEarning, earningTotals, earningsFor, earningsIn, isCancelled,
  isPending, isSettled, liveEarnings, paysOnAcceptance, payStateOf, removeEarning,
  isPerTask, perTask, perTaskCents, priceFor, earningsForSession, sessionEarnedCents,
  restoreEarning, setPayState, setPayStateMany, setEarningTasks, setEarningKind, earningsForTask,
  tasksOf, taskPay, setEarningPayday, setEarningReceived,
} from "../src/domain/earnings.js";
import { performanceIn, untimedShare, byProject, byCompany } from "../src/domain/performance.js";
import { KIND } from "../src/domain/sessions.js";

const T = new Date(2026, 4, 5, 12).getTime();
const HOUR = 3_600_000;
const project = { id: "p1", name: "orion", currentRate: 20.5, currency: "USD" };
const empty = { projects: [project], sessions: [], earnings: [] };

describe("money that is not an hour of work", () => {
  it("records an amount with no duration anywhere on it", () => {
    // The whole point: sessions derive money from time, and this cannot.
    const s = addEarning(empty, project, { cents: 300_000, kind: EARNING.PIECE, at: T }, T, "e1");
    expect(s.earnings[0]).toMatchObject({
      projectId: "p1", cents: 300_000, currency: "USD", kind: EARNING.PIECE, at: T,
    });
    expect(s.earnings[0]).not.toHaveProperty("segments");
    expect(s.earnings[0]).not.toHaveProperty("rate");
  });

  it("keeps how many accepted items the money covers", () => {
    // "6 tasks at $500" is the fact; "$3,000" is only the consequence.
    const s = addEarning(empty, project,
      { cents: 300_000, kind: EARNING.PIECE, at: T, units: 6 }, T, "e1");
    expect(s.earnings[0].units).toBe(6);
  });

  it("refuses an amount of nothing", () => {
    expect(addEarning(empty, project, { cents: 0, at: T }, T, "e1").earnings).toHaveLength(0);
    expect(addEarning(empty, project, { cents: NaN, at: T }, T, "e1").earnings).toHaveLength(0);
  });

  it("refuses a day that is not one, rather than storing money no period holds", () => {
    // A form whose date box was cleared hands over NaN. Stored, it counted in
    // no week at all, and the CSV would have dated it 1970.
    expect(addEarning(empty, project, { cents: 4_000, at: NaN }, T, "e1")).toBe(empty);
    expect(addEarning(empty, project, { cents: 4_000, at: Infinity }, T, "e1")).toBe(empty);
    // Absent still means the moment it was recorded.
    expect(addEarning(empty, project, { cents: 4_000 }, T, "e1").earnings[0].at).toBe(T);
  });

  it("takes a negative amount, because a clawback is a real thing", () => {
    const s = addEarning(empty, project,
      { cents: -5_000, kind: EARNING.ADJUSTMENT, at: T }, T, "e1");
    expect(s.earnings[0].cents).toBe(-5_000);
  });

  it("removes and restores without losing the record", () => {
    const s = addEarning(empty, project, { cents: 1_000, at: T }, T, "e1");
    const gone = removeEarning(s, "e1", T + 1);
    expect(liveEarnings(gone)).toHaveLength(0);
    expect(gone.earnings).toHaveLength(1);
    expect(liveEarnings(restoreEarning(gone, "e1"))).toHaveLength(1);
  });

  it("reads a store written before earnings existed as having none", () => {
    expect(liveEarnings({ projects: [], sessions: [] })).toEqual([]);
    expect(earningsFor({ projects: [], sessions: [] }, "p1")).toEqual([]);
  });

  it("belongs to a window by its instant, having no span to overlap", () => {
    const at = (h) => new Date(2026, 4, 5, h).getTime();
    const list = [
      { id: "a", at: at(9), currency: "USD", cents: 100 },
      { id: "b", at: at(23), currency: "USD", cents: 100 },
    ];
    expect(earningsIn(list, at(0), at(12)).map((e) => e.id)).toEqual(["a"]);
    // half-open, like every other window in the app
    expect(earningsIn(list, at(9), at(23)).map((e) => e.id)).toEqual(["a"]);
  });
});

describe("whether money has landed", () => {
  it("reads an absent status as settled, so nothing already stored changed", () => {
    expect(payStateOf({ id: "s1" })).toBe(PAY.PAID);
    expect(isSettled({ id: "s1" })).toBe(true);
    expect(isPending({ id: "s1" })).toBe(false);
  });

  it("moves a record between states and clears back to absent", () => {
    const s = { ...empty, sessions: [{ id: "s1", projectId: "p1" }] };
    expect(setPayState(s, "s1", PAY.PENDING).sessions[0].status).toBe(PAY.PENDING);
    const back = setPayState(setPayState(s, "s1", PAY.PENDING), "s1", PAY.PAID);
    // absent rather than "paid", because absent is what settled has always meant
    expect(back.sessions[0]).not.toHaveProperty("status");
    expect(isSettled(back.sessions[0])).toBe(true);
  });

  it("moves earnings by the same call", () => {
    const s = addEarning(empty, project, { cents: 1_000, at: T }, T, "e1");
    expect(setPayState(s, "e1", PAY.CANCELLED).earnings[0].status).toBe(PAY.CANCELLED);
  });

  it("splits settled from pending and drops cancelled", () => {
    const list = [
      { currency: "USD", cents: 100 },
      { currency: "USD", cents: 50, status: PAY.PENDING },
      { currency: "USD", cents: 999, status: PAY.CANCELLED },
    ];
    expect(earningTotals(list)).toEqual({ settled: { USD: 100 }, pending: { USD: 50 } });
  });

  it("knows a project that only pays once the work is accepted", () => {
    expect(paysOnAcceptance(project)).toBe(false);
    expect(paysOnAcceptance({ ...project, paysOnAcceptance: true })).toBe(true);
  });

  it("keeps cancelled work rather than deleting it", () => {
    // The hours were still worked. Erasing the record would leave them in the
    // ledger with no account of where their money went.
    const s = addEarning(empty, project, { cents: 1_181, at: T }, T, "e1");
    const killed = setPayState(s, "e1", PAY.CANCELLED);
    expect(liveEarnings(killed)).toHaveLength(1);
    expect(isCancelled(liveEarnings(killed)[0])).toBe(true);
  });
});

describe("reporting money that no clock measured", () => {
  const at = (d, h = 9) => new Date(2026, 4, d, h).getTime();
  const from = at(1, 0);
  const to = at(31, 0);
  const now = at(30);
  const session = (id, hours, extra = {}) => ({
    id, projectId: "p1", kind: KIND.BILLED, rate: 20.5, currency: "USD", deletedAt: null,
    segments: [{ startedAt: at(10), endedAt: at(10) + hours * HOUR }],
    closedAt: at(10) + hours * HOUR, ...extra,
  });
  const earning = (id, cents, extra = {}) =>
    ({ id, projectId: "p1", currency: "USD", cents, at: at(12), kind: EARNING.PIECE, deletedAt: null, ...extra });

  it("adds money with no hours into the total without moving the clock", () => {
    const r = performanceIn([session("s1", 2)], from, to, now, undefined, [earning("e1", 300_000)]);
    expect(r.billedMs).toBe(2 * HOUR);
    expect(r.billedCents.USD).toBe(4_100 + 300_000);
    // and the timed part is kept apart, so a rate can be quoted either way
    expect(r.timedCents.USD).toBe(4_100);
  });

  it("reports what share of the money no clock measured", () => {
    const r = performanceIn([session("s1", 2)], from, to, now, undefined, [earning("e1", 300_000)]);
    expect(untimedShare(r, "USD")).toBeCloseTo(300_000 / 304_100, 6);
    expect(untimedShare(performanceIn([session("s1", 2)], from, to, now), "USD")).toBe(0);
    expect(untimedShare(performanceIn([], from, to, now), "USD")).toBeNull();
  });

  it("keeps pending money out of the headline and on its own line", () => {
    const r = performanceIn(
      [session("s1", 2, { status: PAY.PENDING })], from, to, now, undefined,
      [earning("e1", 50_000, { status: PAY.PENDING })]);
    expect(r.billedCents.USD ?? 0).toBe(0);
    expect(r.pendingCents.USD).toBe(4_100 + 50_000);
    // the hours still happened, whoever has not paid for them yet
    expect(r.billedMs).toBe(2 * HOUR);
  });

  it("counts cancelled money nowhere but keeps its hours", () => {
    const r = performanceIn(
      [session("s1", 2, { status: PAY.CANCELLED })], from, to, now, undefined,
      [earning("e1", 999_00, { status: PAY.CANCELLED })]);
    expect(r.billedCents.USD ?? 0).toBe(0);
    expect(r.pendingCents.USD ?? 0).toBe(0);
    // The work was done and then turned down. Two hours happened.
    expect(r.billedMs).toBe(2 * HOUR);
  });

  it("names the amount a cancellation took away, so the zero has a reason", () => {
    const r = performanceIn(
      [session("s1", 2, { status: PAY.CANCELLED })], from, to, now, undefined,
      [earning("e1", 999_00, { status: PAY.CANCELLED })]);
    expect(r.cancelledCents.USD).toBe(4_100 + 999_00);
  });

  it("keeps a project whose work was all turned down in the breakdown", () => {
    // Hours against no money is the whole point of the row: the time was
    // spent. Dropping it hid a week of work and left the heat map shading
    // days the figures above it called empty.
    const project = { id: "p1", name: "Taiga", currency: "USD", currentRate: 20.5 };
    const rows = byProject(
      [project], [session("s1", 2, { status: PAY.CANCELLED })], from, to, now,
      (x) => x.rate);
    expect(rows).toHaveLength(1);
    expect(rows[0].billedMs).toBe(2 * HOUR);
    expect(rows[0].billedCents.USD ?? 0).toBe(0);
    expect(rows[0].cancelledCents.USD).toBe(4_100);
  });

  it("keeps a piece-rate project in the breakdown though it has no session", () => {
    // Its entire income was paid per accepted item. Filtering on hours alone
    // would drop the project that earned the most.
    const rows = byProject([project], [], from, to, now, undefined, [earning("e1", 975_000)]);
    expect(rows).toHaveLength(1);
    expect(rows[0].billedCents.USD).toBe(975_000);
    expect(rows[0].billedMs).toBe(0);
  });

  it("keeps such a project in the company breakdown too", () => {
    const withCo = { ...project, company: "Northwind" };
    const rows = byCompany([withCo], [], from, to, now, undefined, [earning("e1", 975_000)]);
    expect(rows.map((r) => r.company)).toEqual(["Northwind"]);
    expect(rows[0].billedCents.USD).toBe(975_000);
  });

  it("files each earning under its own project", () => {
    const other = { id: "p2", name: "lumen", currentRate: 7.5, currency: "USD" };
    const rows = byProject([project, other], [], from, to, now, undefined,
      [earning("e1", 100_00), { ...earning("e2", 25_00), projectId: "p2" }]);
    const byId = Object.fromEntries(rows.map((r) => [r.project.id, r]));
    expect(byId.p1.billedCents.USD).toBe(100_00);
    expect(byId.p2.billedCents.USD).toBe(25_00);
  });
});

describe("a project that only pays once the work is accepted", () => {
  const onAcceptance = { ...project, paysOnAcceptance: true };

  it("starts its meter pending rather than counted", async () => {
    const { startSession } = await import("../src/domain/sessions.js");
    const s = startSession(empty, onAcceptance, { now: T, id: "s1" });
    expect(s.sessions[0].status).toBe(PAY.PENDING);
    expect(isPending(s.sessions[0])).toBe(true);
  });

  it("does the same for time typed in after the fact", async () => {
    const { addManualSession } = await import("../src/domain/sessions.js");
    const s = addManualSession(empty, onAcceptance,
      { startedAt: T, endedAt: T + HOUR }, T, "m1");
    expect(s.sessions[0].status).toBe(PAY.PENDING);
  });

  it("leaves an ordinary project's sessions with no status at all", async () => {
    const { startSession } = await import("../src/domain/sessions.js");
    expect(startSession(empty, project, { now: T, id: "s1" }).sessions[0])
      .not.toHaveProperty("status");
  });
});

describe("work priced per accepted item", () => {
  it("reads a project written before per-item pricing existed as having none", () => {
    expect(perTask(project)).toBeNull();
    expect(isPerTask(project)).toBe(false);
  });

  it("takes a price per item and multiplies it out", () => {
    const p = { ...project, perTask: 250 };
    expect(perTask(p)).toBe(250);
    expect(isPerTask(p)).toBe(true);
    expect(perTaskCents(p, 6)).toBe(150_000); // 6 x $250
  });

  it("refuses a price that is not one", () => {
    for (const bad of [0, -5, "", null, "abc", NaN]) {
      expect(perTask({ ...project, perTask: bad })).toBeNull();
    }
  });

  it("says null rather than zero when there is nothing to multiply", () => {
    // A confident $0.00 reads as "these items are worth nothing", which is a
    // different claim from "this project has no per-item price".
    expect(perTaskCents(project, 6)).toBeNull();
    expect(perTaskCents({ ...project, perTask: 250 }, 0)).toBeNull();
    expect(perTaskCents({ ...project, perTask: 250 }, "")).toBeNull();
  });

  it("lets a project carry both an hourly rate and a per-item price", () => {
    // Some work pays by the hour AND throws in per-item bonuses; neither field
    // says anything about the other.
    const both = { ...project, currentRate: 20.5, perTask: 500 };
    expect(perTask(both)).toBe(500);
    expect(both.currentRate).toBe(20.5);
  });
});

describe("two prices on one project", () => {
  const piece = { id: "p1", name: "Gateway", currency: "USD", perTask: 1500, tasks: [] };
  const cl = { id: "t2", label: "CL", price: 300 };

  it("takes the task's price over the project's", () => {
    // The case this exists for: 1,500 per accepted task and 300 per accepted
    // CL, on the same project, from the same sitting.
    expect(priceFor(piece, null)).toBe(1500);
    expect(priceFor(piece, cl)).toBe(300);
  });

  it("prices a batch under whichever task it was", () => {
    expect(perTaskCents(piece, 2)).toBe(300_000);
    expect(perTaskCents(piece, 2, cl)).toBe(60_000);
  });

  it("falls back to the project when the task has no price of its own", () => {
    expect(priceFor(piece, { id: "t3", label: "other" })).toBe(1500);
    expect(priceFor({ ...piece, perTask: null }, { id: "t3" })).toBeNull();
  });
});

describe("money attached to the time that earned it", () => {
  const piece = { id: "p1", name: "Gateway", currency: "USD", perTask: 1500, tasks: [] };
  const base = { projects: [piece], sessions: [], earnings: [] };

  it("links an earning to the session it came from", () => {
    const s = addEarning(base, piece, { cents: 150_000, sessionId: "s1", units: 1 }, T, "e1");
    expect(earningsForSession(s, "s1").map((e) => e.id)).toEqual(["e1"]);
  });

  it("lets one session earn more than once", () => {
    // 1,500 for the task and 300 for the changelist, both for one sitting.
    let s = addEarning(base, piece, { cents: 150_000, sessionId: "s1" }, T, "e1");
    s = addEarning(s, piece, { cents: 30_000, sessionId: "s1" }, T, "e2");
    expect(sessionEarnedCents(s, "s1")).toBe(180_000);
  });

  it("leaves cancelled money out of what a session earned", () => {
    let s = addEarning(base, piece, { cents: 150_000, sessionId: "s1" }, T, "e1");
    s = addEarning(s, piece, { cents: 30_000, sessionId: "s1" }, T, "e2");
    s = setPayState(s, "e2", PAY.CANCELLED);
    expect(sessionEarnedCents(s, "s1")).toBe(150_000);
  });

  it("counts pending money, because it was still earned", () => {
    const s = addEarning(base, piece, { cents: 150_000, sessionId: "s1", status: PAY.PENDING }, T, "e1");
    expect(sessionEarnedCents(s, "s1")).toBe(150_000);
  });

  it("writes no link on money that belongs to no session", () => {
    const s = addEarning(base, piece, { cents: 5_000 }, T, "e1");
    expect(s.earnings[0]).not.toHaveProperty("sessionId");
    expect(earningsForSession(s, "s1")).toEqual([]);
    expect(sessionEarnedCents(s, null)).toBe(0);
  });

  it("drops the link when the earning is deleted", () => {
    let s = addEarning(base, piece, { cents: 150_000, sessionId: "s1" }, T, "e1");
    s = removeEarning(s, "e1", T + 1);
    expect(earningsForSession(s, "s1")).toEqual([]);
  });
});

describe("an unpaid task on a paid project", () => {
  const piece = { id: "p1", name: "CoAT", currency: "USD", perTask: 70, tasks: [] };

  it("is worth nothing, not the project's price", () => {
    expect(priceFor(piece, { id: "t1", label: "Onboarding", price: 0 })).toBe(0);
  });

  it("does not drag other tasks down with it", () => {
    expect(priceFor(piece, { id: "t2", label: "item" })).toBe(70);
  });

  it("prices a batch of them at nothing", () => {
    expect(perTaskCents(piece, 5, { id: "t1", price: 0 })).toBe(0);
    expect(perTaskCents(piece, 5)).toBe(35_000);
  });

  it("keeps null meaning inherit", () => {
    expect(priceFor(piece, { id: "t3", price: null })).toBe(70);
  });
});

describe("which task the money was for", () => {
  const piece = {
    id: "p1", name: "CoAT", currency: "USD", currentRate: 80, perTask: 10,
    tasks: [{ id: "t1", label: "1234" }, { id: "t2", label: "1235" }],
  };
  const base = { projects: [piece], sessions: [], earnings: [] };

  it("writes a list, so one payment can cover a batch", () => {
    const s = addEarning(base, piece, { cents: 10_000, taskIds: ["t1", "t2"] }, T, "e1");
    expect(s.earnings[0].taskIds).toEqual(["t1", "t2"]);
    expect(tasksOf(s.earnings[0])).toEqual(["t1", "t2"]);
  });

  it("leaves the field off entirely when no task is named", () => {
    // Absent has to keep meaning "money no one task can be pointed at",
    // which an empty array written out would blur.
    const s = addEarning(base, piece, { cents: 5_000 }, T, "e1");
    expect(s.earnings[0]).not.toHaveProperty("taskIds");
    expect(s.earnings[0]).not.toHaveProperty("taskId");
    expect(tasksOf(s.earnings[0])).toEqual([]);
  });

  it("still reads the singular field an older build wrote", () => {
    expect(tasksOf({ taskId: "t1" })).toEqual(["t1"]);
    expect(tasksOf({ taskId: null })).toEqual([]);
    expect(tasksOf(undefined)).toEqual([]);
  });

  it("re-files an earning, dropping the old singular field with it", () => {
    const legacy = { ...base, earnings: [{ id: "e1", projectId: "p1", cents: 1_000, taskId: "t1" }] };
    const moved = setEarningTasks(legacy, "e1", ["t2"]);
    expect(moved.earnings[0]).not.toHaveProperty("taskId");
    expect(tasksOf(moved.earnings[0])).toEqual(["t2"]);
  });

  it("unfiles when handed nothing", () => {
    const s = addEarning(base, piece, { cents: 1_000, taskIds: ["t1"] }, T, "e1");
    const loose = setEarningTasks(s, "e1", []);
    expect(loose.earnings[0]).not.toHaveProperty("taskIds");
  });

  it("finds every earning naming a task, and skips deleted ones", () => {
    let s = addEarning(base, piece, { cents: 1_000, taskIds: ["t1"] }, T, "e1");
    s = addEarning(s, piece, { cents: 2_000, taskIds: ["t1", "t2"] }, T, "e2");
    s = addEarning(s, piece, { cents: 4_000, taskIds: ["t2"] }, T, "e3");
    expect(earningsForTask(s.earnings, "t1").map((e) => e.id)).toEqual(["e1", "e2"]);
    expect(earningsForTask(removeEarning(s, "e1", T).earnings, "t1").map((e) => e.id))
      .toEqual(["e2"]);
  });
});

describe("where one task stands with the money", () => {
  const piece = {
    id: "p1", name: "CoAT", currency: "USD", currentRate: 80, perTask: 10,
    tasks: [{ id: "t1", label: "1234" }, { id: "t2", label: "1235" }],
  };
  const base = { projects: [piece], sessions: [], earnings: [] };

  it("says nothing has been claimed, which is not the same as nothing owed", () => {
    expect(taskPay([], "t1")).toMatchObject({ claimed: false, settled: 0, pending: 0 });
  });

  it("separates what has landed from what has only been accepted", () => {
    let s = addEarning(base, piece, { cents: 1_000, taskIds: ["t1"], status: PAY.PENDING }, T, "e1");
    s = addEarning(s, piece, { cents: 3_000, taskIds: ["t1"] }, T, "e2");
    expect(taskPay(s.earnings, "t1")).toMatchObject({
      claimed: true, claims: 2, pending: 1_000, settled: 3_000, shared: 0,
    });
  });

  it("counts a batch reward without giving the task a share of it", () => {
    // Fifty tasks covered by one payment are each paid for, and none of them
    // is worth a fiftieth of it — that price was never quoted.
    const s = addEarning(base, piece,
      { cents: 10_000, taskIds: ["t1", "t2"], status: PAY.PENDING }, T, "e1");
    expect(taskPay(s.earnings, "t1")).toMatchObject({
      claimed: true, shared: 1, pending: 0, settled: 0,
    });
  });

  it("does not let a rejected line read as a claim", () => {
    const s = addEarning(base, piece,
      { cents: 1_000, taskIds: ["t1"], status: PAY.CANCELLED }, T, "e1");
    expect(taskPay(s.earnings, "t1")).toMatchObject({ claimed: false, cancelled: 1 });
  });

  it("ignores earnings filed against another task", () => {
    const s = addEarning(base, piece, { cents: 1_000, taskIds: ["t2"] }, T, "e1");
    expect(taskPay(s.earnings, "t1").claimed).toBe(false);
  });
});

describe("marking a batch off in one go", () => {
  const piece = { id: "p1", name: "CoAT", currency: "USD", perTask: 10, tasks: [] };

  it("moves several earnings at once", () => {
    let s = { projects: [piece], sessions: [], earnings: [] };
    s = addEarning(s, piece, { cents: 1_000, status: PAY.PENDING }, T, "e1");
    s = addEarning(s, piece, { cents: 1_000, status: PAY.PENDING }, T, "e2");
    s = addEarning(s, piece, { cents: 1_000, status: PAY.PENDING }, T, "e3");
    const paid = setPayStateMany(s, ["e1", "e3"], PAY.PAID);
    expect(paid.earnings.map(isPending)).toEqual([false, true, false]);
  });

  it("reaches sessions and earnings alike, the way the single one does", () => {
    const s = {
      projects: [piece],
      sessions: [{ id: "s1", status: PAY.PENDING }],
      earnings: [{ id: "e1", status: PAY.PENDING }],
    };
    const paid = setPayStateMany(s, ["s1", "e1"], PAY.PAID);
    expect(paid.sessions[0]).not.toHaveProperty("status");
    expect(paid.earnings[0]).not.toHaveProperty("status");
  });

  it("leaves everything alone when handed an empty list", () => {
    const s = { projects: [piece], sessions: [], earnings: [{ id: "e1", status: PAY.PENDING }] };
    expect(setPayStateMany(s, [], PAY.PAID).earnings[0].status).toBe(PAY.PENDING);
  });
});

describe("choosing where an earning is paid", () => {
  const piece = { id: "p1", name: "Orion", currentRate: 0, currency: "USD", tasks: [] };
  const s0 = { projects: [piece], sessions: [], earnings: [] };
  const base = { cents: 2_500, kind: EARNING.BONUS, at: T };
  const written = (opts) => addEarning(s0, piece, { ...base, ...opts }, T, "e1").earnings[0];

  it("writes neither field unless one was chosen, so absent keeps its meaning", () => {
    const e = written({});
    expect(e).not.toHaveProperty("payday");
    expect(e).not.toHaveProperty("received");
    expect(written({ received: false })).not.toHaveProperty("received");
  });

  it("keeps a payday that is a real date, and drops anything vaguer", () => {
    expect(written({ payday: "2026-11-25" }).payday).toBe("2026-11-25");
    expect(written({ payday: "next" })).not.toHaveProperty("payday");
    expect(written({ payday: "2026-02-31" })).not.toHaveProperty("payday");
  });

  it("marks money as received without making it pending", () => {
    const e = written({ received: true });
    expect(e.received).toBe(true);
    expect(isPending(e)).toBe(false);
    expect(payStateOf(e)).toBe(PAY.PAID);
  });

  it("sets and clears both after the fact, as new records the sync can see", () => {
    const s = addEarning(s0, piece, base, T, "e1");
    const moved = setEarningPayday(s, "e1", "2026-12-02");
    expect(moved.earnings[0]).toMatchObject({ payday: "2026-12-02" });
    expect(moved.earnings[0]).not.toBe(s.earnings[0]);
    expect(setEarningPayday(moved, "e1", null).earnings[0]).not.toHaveProperty("payday");
    const paid = setEarningReceived(s, "e1", true);
    expect(paid.earnings[0].received).toBe(true);
    expect(setEarningReceived(paid, "e1", false).earnings[0]).not.toHaveProperty("received");
  });
});

describe("saying what a line of money was for", () => {
  const state = {
    earnings: [
      { id: "e1", kind: "piece", cents: 10_000, currency: "USD", at: 1, units: 1, taskIds: ["t1"] },
      { id: "e2", kind: "bonus", cents: 500, currency: "USD", at: 2 },
    ],
  };

  it("changes the kind and nothing else", () => {
    const next = setEarningKind(state, "e1", EARNING.BONUS);
    expect(next.earnings[0]).toEqual({ ...state.earnings[0], kind: "bonus" });
    expect(next.earnings[1]).toBe(state.earnings[1]);
  });

  it("refuses a kind that does not exist, and leaves a line already of that kind alone", () => {
    expect(setEarningKind(state, "e1", "gift")).toBe(state);
    expect(setEarningKind(state, "e2", EARNING.BONUS).earnings[1]).toBe(state.earnings[1]);
    expect(setEarningKind(state, "nope", EARNING.BONUS).earnings).toEqual(state.earnings);
  });
});
