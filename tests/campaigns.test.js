import { describe, it, expect } from "vitest";
import {
  BOOST, CAMPAIGN, STATUS, addCampaign, appliesTo, boostBreakdown, endCampaign, liveCampaigns,
  localDay, normaliseCampaign, removeCampaign, restoreCampaign, setDayCounted, setProjectCounted,
  setTaskCounted, statusOf, taskCampaignPaid, taskKey, timeLeft, updateCampaign,
} from "../src/domain/campaigns.js";
import { sessionCents } from "../src/domain/sessions.js";
import { pricer } from "../src/domain/terms.js";
import { answerTasks, setTaskInCampaign, submitTasks } from "../src/domain/settle.js";
import { TASK } from "../src/domain/taskState.js";

const MIN = 60_000;
const H = 60 * MIN;
const DAY = 24 * H;
// Wednesday 16 December 2026, 09:00 local.
const T = new Date(2026, 11, 16, 9).getTime();

const tasks = [{ id: "t1", label: "One" }, { id: "t2", label: "Two" }, { id: "t3", label: "Onboarding", unpaid: true }];
const A = { id: "A", name: "RCS", company: "Alignerr", currentRate: 120, currency: "USD", tasks };
const B = { id: "B", name: "Code Behaviors", company: "alignerr", currentRate: 90, currency: "USD", tasks };
const C = { id: "C", name: "Other", company: "Acme", currentRate: 50, currency: "USD", tasks };
const sitting = (id, projectId, taskId, from, to, rate, extra = {}) => ({
  id, projectId, taskId, kind: "billed", rate, currency: "USD", createdAt: from,
  segments: [{ startedAt: from, endedAt: to }], closedAt: to, deletedAt: null, ...extra,
});
const boost = (extra = {}) => ({
  id: "c1", kind: CAMPAIGN.RATE, name: "December boost", amount: 150, mode: BOOST.REPLACE,
  scope: { project: "A" }, currency: "USD", from: T, until: T + 3 * DAY, ...extra,
});
const withCampaigns = (state, list) => list.reduce((s, c) => addCampaign(s, c, T - DAY), state);
const cents = (state, s, now = T + 10 * DAY) => {
  const price = pricer(state.projects, state.sessions, liveCampaigns(state));
  return sessionCents(s, -Infinity, Infinity, now, price);
};

describe("rate boosts", () => {
  it("pay the boosted rate for the hours inside the window, split at its edges", () => {
    // 08:00 to 11:00: one hour before the boost starts, two inside it.
    const s = sitting("s1", "A", "t1", T - H, T + 2 * H, 120);
    const state = withCampaigns({ projects: [A], sessions: [s] }, [boost()]);
    expect(cents(state, s)).toBe(120_00 + 2 * 150_00);
    // A sitting crossing the end is paid the boost only up to it.
    const late = sitting("s2", "A", "t1", T + 3 * DAY - H, T + 3 * DAY + H, 120);
    const ending = withCampaigns({ projects: [A], sessions: [late] }, [boost()]);
    expect(cents(ending, late)).toBe(150_00 + 120_00);
  });

  it("add on top of the rate, and never take anything away", () => {
    const s = sitting("s1", "A", "t1", T, T + H, 120);
    expect(cents(withCampaigns({ projects: [A], sessions: [s] }, [boost({ mode: BOOST.ADD, amount: 30 })]), s)).toBe(150_00);
    expect(cents(withCampaigns({ projects: [A], sessions: [s] }, [boost({ amount: 100 })]), s)).toBe(120_00);
  });

  it("leave out a day, a task, unpaid work and idle time, keeping their ordinary pay", () => {
    const wed = sitting("s1", "A", "t1", T, T + H, 120);
    const thu = sitting("s2", "A", "t1", T + DAY, T + DAY + H, 120);
    const two = sitting("s3", "A", "t2", T + 2 * H, T + 3 * H, 120);
    const onboarding = sitting("s4", "A", "t3", T + 4 * H, T + 5 * H, 120);
    const unpaid = sitting("s5", "A", "t1", T + 6 * H, T + 7 * H, 120, { unpaid: true });
    const idle = sitting("s6", "A", "t1", T + 8 * H, T + 9 * H, 120, { kind: "idle" });
    let state = withCampaigns({ projects: [A], sessions: [wed, thu, two, onboarding, unpaid, idle] }, [boost()]);
    state = setDayCounted(state, "c1", localDay(T + DAY), false);
    state = setTaskCounted(state, "c1", taskKey("A", "t2"), false);
    expect(cents(state, wed)).toBe(150_00);
    expect(cents(state, thu)).toBe(120_00);
    expect(cents(state, two)).toBe(120_00);
    expect(cents(state, onboarding)).toBe(0);
    expect(cents(state, unpaid)).toBe(0);
    // Counted again, the day pays the boost again.
    expect(cents(setDayCounted(state, "c1", localDay(T + DAY), true), thu)).toBe(150_00);
  });

  it("pay the same share of the boost as of the rate over a task's time limit", () => {
    const limited = { ...A, taskLimits: [{ from: null, ms: H, factor: 0.5 }] };
    const s = sitting("s1", "A", "t1", T, T + 2 * H, 120);
    const state = withCampaigns({ projects: [limited], sessions: [s] }, [boost()]);
    expect(cents(state, s)).toBe(150_00 + 75_00);
  });

  it("for a company, reach each of its projects (any spelling) but not a project left out or another company's", () => {
    const company = boost({ scope: { company: "ALIGNERR" } });
    const a = sitting("a", "A", "t1", T, T + H, 120);
    const b = sitting("b", "B", "t1", T, T + H, 90);
    const c = sitting("c", "C", "t1", T, T + H, 50);
    let state = withCampaigns({ projects: [A, B, C], sessions: [a, b, c] }, [company]);
    expect([cents(state, a), cents(state, b), cents(state, c)]).toEqual([150_00, 150_00, 50_00]);
    state = setProjectCounted(state, "c1", "B", false);
    expect(cents(state, b)).toBe(90_00);
    const [kept] = liveCampaigns(state);
    expect([appliesTo(kept, A), appliesTo(kept, B), appliesTo(kept, C)]).toEqual([true, false, false]);
  });

  it("are listed day by day and task by task, with what is left out at no bonus", () => {
    const wed = sitting("s1", "A", "t1", T, T + H, 120);
    const thu = sitting("s2", "A", "t2", T + DAY, T + DAY + 2 * H, 120);
    let state = withCampaigns({ projects: [A], sessions: [wed, thu] }, [boost()]);
    state = setDayCounted(state, "c1", localDay(T + DAY), false);
    const [c] = liveCampaigns(state);
    const out = boostBreakdown(state, c, T + DAY + 3 * H, pricer(state.projects, state.sessions, []));
    expect(out.days.map((d) => [d.day, d.ms / H, d.cents, d.off, d.future])).toEqual([
      [localDay(T), 1, 30_00, false, false],
      [localDay(T + DAY), 2, 0, true, false],
      [localDay(T + 2 * DAY), 0, 0, false, true],
      // The window ends Saturday 09:00, so Saturday is in it too.
      [localDay(T + 3 * DAY), 0, 0, false, true],
    ]);
    expect(out.tasks.map((t) => [t.taskId, t.ms / H, t.cents])).toEqual([["t2", 2, 0], ["t1", 1, 30_00]]);
    expect(out.cents).toBe(30_00);
  });
});

describe("keeping campaigns", () => {
  it("refuse what could not pay, and keep what can", () => {
    expect(normaliseCampaign(boost({ amount: 0 }))).toBeNull();
    expect(normaliseCampaign(boost({ until: T - 1 }))).toBeNull();
    expect(normaliseCampaign(boost({ scope: {} }))).toBeNull();
    expect(normaliseCampaign({ ...boost(), kind: "mystery" })).toBeNull();
    expect(normaliseCampaign(boost({ until: null }))).toMatchObject({ until: null, mode: BOOST.REPLACE });
    expect(addCampaign({}, boost({ amount: -1 }), T)).toEqual({});
  });

  it("know whether they are upcoming, running or over, and how long is left", () => {
    const [c] = liveCampaigns(withCampaigns({}, [boost()]));
    expect(statusOf(c, T - 1)).toBe(STATUS.UPCOMING);
    expect(statusOf(c, T + DAY)).toBe(STATUS.ACTIVE);
    expect(statusOf(c, T + 3 * DAY)).toBe(STATUS.ENDED);
    expect(timeLeft(c, T + DAY)).toBe(2 * DAY);
  });

  it("can be changed, ended now, deleted and put back", () => {
    let state = withCampaigns({}, [boost()]);
    state = updateCampaign(state, "c1", { amount: 160 });
    expect(liveCampaigns(state)[0].amount).toBe(160);
    expect(updateCampaign(state, "c1", { amount: -5 })).toBe(state);
    state = endCampaign(state, "c1", T + DAY);
    expect(liveCampaigns(state)[0].until).toBe(T + DAY);
    state = removeCampaign(state, "c1", T + DAY);
    expect(liveCampaigns(state)).toEqual([]);
    expect(liveCampaigns(restoreCampaign(state, "c1"))).toHaveLength(1);
  });
});

describe("task bonuses for a whole company", () => {
  const RULE = { kind: "weekly", cutoff: 1, payday: 5, after: 1, closesAt: 180 };
  // Task ids are unique across projects in a real ledger (they are generated), and settle.js relies on it.
  const own = (p) => ({ ...p, tasks: [{ id: `${p.id}1`, label: "One" }] });
  const ledger = () => ({
    projects: [own(A), own(B), own(C)],
    sessions: [sitting("s1", "A", "A1", T - 4 * H, T - 2 * H, 120), sitting("s2", "B", "B1", T - 4 * H, T - 2 * H, 90)],
    earnings: [],
    companies: [{ id: "co", name: "Alignerr", payPeriod: RULE, createdAt: 1, deletedAt: null }],
  });
  const perTask = { id: "k1", kind: CAMPAIGN.TASK, name: "Holiday push", amount: 50, per: "task", on: "acceptance", scope: { company: "Alignerr" } };
  const ids = () => { let n = 0; return () => `e${++n}`; };
  const lines = (s, projectId) => s.earnings.filter((e) => !e.deletedAt && e.bonusId === "k1" && e.projectId === projectId);

  it("pay every project of the company on acceptance, once, and report what they paid", () => {
    const id = ids();
    let s = withCampaigns(ledger(), [perTask]);
    for (const p of ["A", "B", "C"]) {
      s = submitTasks(s, s.projects.find((x) => x.id === p), [`${p}1`], T, id);
      s = answerTasks(s, s.projects.find((x) => x.id === p), [`${p}1`], TASK.ACCEPTED, T + H, id);
    }
    expect(lines(s, "A").map((e) => e.cents)).toEqual([50_00]);
    expect(lines(s, "B").map((e) => e.cents)).toEqual([50_00]);
    expect(lines(s, "C")).toEqual([]);
    expect(taskCampaignPaid(s, liveCampaigns(s)[0])).toEqual({ USD: 100_00 });
  });

  it("can leave a task out, taking its line away, and count it again", () => {
    const id = ids();
    let s = withCampaigns(ledger(), [perTask]);
    s = submitTasks(s, s.projects[0], ["A1"], T, id);
    s = answerTasks(s, s.projects[0], ["A1"], TASK.ACCEPTED, T + H, id);
    s = setTaskInCampaign(s, s.projects[0], "k1", "A1", false, T + 2 * H, id);
    expect(lines(s, "A")).toEqual([]);
    expect(liveCampaigns(s)[0].offTasks).toEqual([taskKey("A", "A1")]);
    s = setTaskInCampaign(s, s.projects[0], "k1", "A1", true, T + 3 * H, id);
    expect(lines(s, "A").map((e) => e.cents)).toEqual([50_00]);
  });

  it("works the same for a project's own campaign", () => {
    const id = ids();
    const base = ledger();
    const mineP = { ...base.projects[0], bonuses: [{ id: "b1", name: "Own", amount: 20, per: "task", on: "acceptance" }] };
    let s = { ...base, projects: [mineP, ...base.projects.slice(1)] };
    s = submitTasks(s, mineP, ["A1"], T, id);
    s = answerTasks(s, s.projects[0], ["A1"], TASK.ACCEPTED, T + H, id);
    const mine = () => s.earnings.filter((e) => !e.deletedAt && e.bonusId === "b1");
    expect(mine()).toHaveLength(1);
    s = setTaskInCampaign(s, s.projects[0], "b1", "A1", false, T + 2 * H, id);
    expect(mine()).toHaveLength(0);
    expect(s.projects[0].bonuses[0].offTasks).toEqual([taskKey("A", "A1")]);
  });
});

describe("for the screens", () => {
  it("say which boost counts for a running sitting, and how long it has left", async () => {
    const { boostNow } = await import("../src/domain/campaigns.js");
    const s = sitting("s1", "A", "t1", T, null, 120);
    let state = withCampaigns({ projects: [A], sessions: [s] }, [boost(), boost({ id: "c2", mode: BOOST.ADD, amount: 10 })]);
    expect(boostNow(liveCampaigns(state), A, s, 120, T + H)).toMatchObject({ rate: 150, leftMs: 3 * DAY - H, campaign: { id: "c1" } });
    expect(boostNow(liveCampaigns(state), A, { ...s, taskId: "t3" }, 0, T + H)).toBeNull();
    state = setDayCounted(state, "c1", localDay(T), false);
    expect(boostNow(liveCampaigns(state), A, s, 120, T + H)).toMatchObject({ rate: 130, campaign: { id: "c2" } });
    expect(boostNow(liveCampaigns(state), A, s, 120, T + 4 * DAY)).toBeNull();
  });

  it("add up what campaigns brought in over a period", async () => {
    const { campaignCentsIn } = await import("../src/domain/campaigns.js");
    const s = sitting("s1", "A", "t1", T, T + 2 * H, 120);
    const state = withCampaigns({
      projects: [A], sessions: [s],
      earnings: [{ id: "e1", projectId: "A", bonusId: "k", cents: 50_00, currency: "USD", at: T + H, deletedAt: null }],
    }, [boost()]);
    const price = pricer(state.projects, state.sessions, liveCampaigns(state));
    expect(campaignCentsIn(state, T, T + H, T + DAY, price)).toEqual({ USD: 30_00 + 0 });
    expect(campaignCentsIn(state, T, T + DAY, T + DAY, price)).toEqual({ USD: 60_00 + 50_00 });
  });
});

describe("rate boosts counting hand-ins", () => {
  const submittedOn = (at, extra = {}) => ({
    ...A, tasks: [{ id: "t1", label: "One", state: "submitted", submittedAt: at, stateAt: at, ...extra }, tasks[1]],
  });
  const byHandIn = (extra = {}) => boost({ basis: "submitted", ...extra });

  it("pay every hour of a task handed in during the window, whenever it was worked", () => {
    // Worked the day before the boost began, handed in during it.
    const s = sitting("s1", "A", "t1", T - DAY, T - DAY + 2 * H, 120);
    const state = withCampaigns({ projects: [submittedOn(T + H)], sessions: [s] }, [byHandIn()]);
    expect(cents(state, s)).toBe(2 * 150_00);
  });

  it("show a task not handed in yet at what it would earn if handed in now, and the normal rate once the boost is over", () => {
    const s = sitting("s1", "A", "t1", T, T + H, 120);
    const state = withCampaigns({ projects: [A], sessions: [s] }, [byHandIn()]);
    expect(cents(state, s, T + 2 * H)).toBe(150_00);
    expect(cents(state, s, T + 4 * DAY)).toBe(120_00);
    // A sitting with no task can never be handed in.
    const loose = sitting("s2", "A", null, T, T + H, 120);
    expect(cents(withCampaigns({ projects: [A], sessions: [loose] }, [byHandIn()]), loose, T + 2 * H)).toBe(120_00);
  });

  it("pay nothing extra for a task handed in outside the window or on a day left out", () => {
    const s = sitting("s1", "A", "t1", T, T + H, 120);
    expect(cents(withCampaigns({ projects: [submittedOn(T + 4 * DAY)], sessions: [s] }, [byHandIn()]), s)).toBe(120_00);
    let state = withCampaigns({ projects: [submittedOn(T + H)], sessions: [s] }, [byHandIn()]);
    state = setDayCounted(state, "c1", localDay(T + H), false);
    expect(cents(state, s)).toBe(120_00);
  });

  it("list each task under the day it was handed in, and say the running task earns it once handed in", async () => {
    const { boostNow } = await import("../src/domain/campaigns.js");
    const early = sitting("s1", "A", "t1", T - DAY, T - DAY + H, 120);
    const state = withCampaigns({ projects: [submittedOn(T + DAY)], sessions: [early] }, [byHandIn()]);
    const [c] = liveCampaigns(state);
    const out = boostBreakdown(state, c, T + DAY + H, pricer(state.projects, state.sessions, []));
    expect(out.days.filter((d) => d.ms).map((d) => [d.day, d.ms / H, d.cents])).toEqual([[localDay(T + DAY), 1, 30_00]]);
    const running = sitting("s2", "A", "t2", T, null, 120);
    expect(boostNow([c], A, running, 120, T + H)).toMatchObject({ rate: 150, onHandIn: true });
  });
});

describe("typing a campaign's times on a named clock", () => {
  it("reads Pacific and Eastern times with their summer time, and writes them back", async () => {
    const { instantOf, stampOf } = await import("../src/ui/settings/campaignWords.js");
    // Winter: PST is UTC-8, EST is UTC-5.
    expect(instantOf("2026-12-18T15:59", "America/Los_Angeles")).toBe(Date.UTC(2026, 11, 18, 23, 59));
    expect(instantOf("2026-12-18T18:59", "America/New_York")).toBe(Date.UTC(2026, 11, 18, 23, 59));
    // Summer: PDT is UTC-7.
    expect(instantOf("2026-07-01T09:00", "America/Los_Angeles")).toBe(Date.UTC(2026, 6, 1, 16, 0));
    expect(stampOf(Date.UTC(2026, 11, 18, 23, 59), "America/Los_Angeles")).toBe("2026-12-18T15:59");
    expect(stampOf(Date.UTC(2026, 6, 1, 16, 0), "America/New_York")).toBe("2026-07-01T12:00");
    expect(instantOf("2026-12-18T23:59", "UTC")).toBe(Date.UTC(2026, 11, 18, 23, 59));
  });

  it("keeps a campaign's named clock", () => {
    const state = withCampaigns({ projects: [A], sessions: [] }, [boost({ zone: "America/New_York" })]);
    expect(liveCampaigns(state)[0].zone).toBe("America/New_York");
  });
});

describe("a boost running now, and the boosts in a week", () => {
  // Wednesday 16 Dec 2026, 10:00 on the owner's clock.
  const T = new Date(2026, 11, 16, 10, 0).getTime();
  const HR = 60 * MIN;
  const rate = (id, from, until, extra = {}) => ({ id, kind: CAMPAIGN.RATE, name: id, amount: 150, mode: BOOST.REPLACE,
    currency: "USD", from, until, scope: { project: "p" }, offDays: [], offTasks: [], offProjects: [], createdAt: 1, deletedAt: null, ...extra });

  it("knows whether a rate boost runs now, today not left out", async () => {
    const { boostRunning } = await import("../src/domain/campaigns.js");
    expect(boostRunning([rate("a", T - HR, T + HR)], T)).toBe(true);
    expect(boostRunning([rate("a", T + HR, T + 2 * HR)], T)).toBe(false);
    expect(boostRunning([rate("a", T - HR, T + HR, { offDays: [localDay(T)] })], T)).toBe(false);
    expect(boostRunning([{ ...rate("t", T - HR, T + HR), kind: CAMPAIGN.TARGET }], T)).toBe(false);
    expect(boostRunning([], T)).toBe(false);
  });

  it("lays the week Monday to Sunday, each boost as a share of it, with now", async () => {
    const { boostWeek } = await import("../src/domain/campaigns.js");
    const fri6pm = new Date(2026, 11, 18, 18, 0).getTime();
    const w = boostWeek([rate("weekend", fri6pm, null), rate("old", T - 30 * 24 * HR, T - 20 * 24 * HR)], T);
    expect(w.days).toEqual(["2026-12-14", "2026-12-15", "2026-12-16", "2026-12-17", "2026-12-18", "2026-12-19", "2026-12-20"]);
    expect(w.boosts.map((b) => b.campaign.id)).toEqual(["weekend"]);
    expect(w.boosts[0].start).toBeCloseTo((4 * 24 + 18) / (7 * 24), 2);
    expect(w.boosts[0].end).toBe(1);
    expect(w.now).toBeCloseTo((2 * 24 + 10) / (7 * 24), 2);
    const next = boostWeek([rate("weekend", fri6pm, null)], T, 1);
    expect(next.days[0]).toBe("2026-12-21");
    expect(next.now).toBeNull();
    expect(next.boosts[0]).toMatchObject({ start: 0, end: 1 });
  });
});

describe("bonus money by kind and by week", () => {
  const T = new Date(2026, 11, 16, 10, 0).getTime();
  const HR = 60 * MIN;
  it("splits boosts, task bonuses and targets, and lays eight weeks oldest first", async () => {
    const { bonusCentsByKind, bonusWeeks } = await import("../src/domain/campaigns.js");
    const price = Object.assign(() => 100, { boostCents: (s) => (s.id === "s1" ? 5000 : 0) });
    const state = {
      sessions: [{ id: "s1", currency: "USD", kind: "billed" }, { id: "s2", currency: "USD", kind: "idle" }],
      earnings: [
        { id: "e1", bonusId: "b", cents: 3000, currency: "USD", at: T - HR },
        { id: "e2", bonusId: "g", target: true, cents: 30000, currency: "USD", at: T - 2 * HR },
        { id: "e3", bonusId: "b", cents: 999, currency: "USD", at: T - HR, status: "cancelled" },
        { id: "e4", cents: 777, currency: "USD", at: T - HR },
      ],
    };
    expect(bonusCentsByKind(state, T - 24 * HR, T, T, price)).toEqual({
      boost: { USD: 5000 }, task: { USD: 3000 }, target: { USD: 30000 },
    });
    const weeks = bonusWeeks(state, T, price);
    expect(weeks.length).toBe(8);
    expect(new Date(weeks[7].from).getDay()).toBe(1);
    expect(weeks[7].from).toBe(new Date(2026, 11, 14).getTime());
    expect(weeks[0].from).toBe(new Date(2026, 9, 26).getTime());
    expect(weeks[7].task).toEqual({ USD: 3000 });
    expect(weeks[6].task).toEqual({});
  });
});
