/**
 * Random scenarios for what a task is paid: projects paid per task or by the
 * hour, paid once accepted or as worked, with or without a completion price,
 * and with up to three bonus campaigns that may overlap; then tasks handed in,
 * accepted, rejected and reopened in a random order on random days.
 *
 * After every step the ledger is checked against a model kept here, which
 * knows only the rules: what each task should hold, line by line and state by
 * state. At the end the forecast is checked against the ledger. A failure
 * names its seed and the steps that led to it.
 */
import { describe, it, expect } from "vitest";
import {
  answerTasks, applyBonusToPast, applyCompletionToPast, bonusMissedBy, reopenTasks, submitTasks,
} from "../src/domain/settle.js";
import { PAY, payStateOf } from "../src/domain/earnings.js";
import { bonusesAt, bonusesOf, completionPrice } from "../src/domain/bonuses.js";
import { forecastRows } from "../src/domain/payout.js";
import { TASK } from "../src/domain/taskState.js";

const H = 3_600_000;
const DAY = 24 * H;
const T0 = new Date(2026, 10, 1, 9).getTime();
const day = (t) => {
  const d = new Date(t);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
};

/** mulberry32: the same seed, the same scenario. */
const rng = (seed) => {
  let a = seed >>> 0;
  const next = () => {
    a = (a + 0x6D2B79F5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
  return {
    next,
    int: (lo, hi) => lo + Math.floor(next() * (hi - lo + 1)),
    pick: (list) => list[Math.floor(next() * list.length)],
    chance: (p) => next() < p,
  };
};

const RULES = [
  { kind: "weekly", cutoff: 1, payday: 5, after: 1, closesAt: 180 },
  { kind: "weekly", cutoff: 7, payday: 3, after: 0 },
  { kind: "monthly", cutoff: 1, payday: 15, after: 0 },
];

const scenario = (r) => {
  const perTaskModel = r.chance(0.5);
  const rate = perTaskModel ? 0 : r.int(10, 60);
  const reward = perTaskModel ? "perTask" : r.pick(["none", "perTask", "perHour"]);
  const bonuses = [];
  for (let i = r.int(0, 3); i > 0; i--) {
    const from = r.chance(0.7) ? day(T0 + r.int(-5, 40) * DAY) : null;
    const until = r.chance(0.6) ? day((from ? new Date(from).getTime() : T0) + r.int(0, 30) * DAY) : null;
    bonuses.push({
      id: `b${i}`, name: r.chance(0.5) ? `Campaign ${i}` : "", amount: r.int(1, 300) + (r.chance(0.3) ? 0.5 : 0),
      per: r.chance(0.3) ? "hour" : "task", on: r.chance(0.6) ? "acceptance" : "completion",
      later: r.int(0, 3), from, until,
    });
  }
  const tasks = [];
  const sessions = [];
  for (let i = r.int(1, 4); i > 0; i--) {
    tasks.push({ id: `t${i}`, label: `Task ${i}`, createdAt: T0 - 30 * DAY });
    for (let k = r.int(0, 2); k > 0; k--) {
      const start = T0 - r.int(2, 20) * DAY + r.int(0, 23) * H;
      const end = start + r.int(1, 8) * H / r.pick([1, 2, 4]);
      sessions.push({
        id: `s${i}${k}`, projectId: "p", taskId: `t${i}`, kind: "billed", rate, currency: "USD",
        createdAt: start, segments: [{ startedAt: start, endedAt: end }], closedAt: end, deletedAt: null,
      });
    }
  }
  const paysOnAcceptance = perTaskModel || r.chance(0.5);
  for (const s of sessions) if (paysOnAcceptance) s.status = PAY.PENDING;
  const project = {
    id: "p", name: "Random", company: "Client", currentRate: rate, currency: "USD", createdAt: T0 - 60 * DAY,
    tasks, paysOnAcceptance,
    ...(reward === "perTask" ? { perTask: r.int(1, 500) } : {}),
    ...(reward === "perHour" ? { bonusPerHour: r.int(1, 20) } : {}),
    ...(r.chance(0.7) ? { onCompletion: r.int(1, 200) } : {}),
    ...(bonuses.length ? { bonuses } : {}),
  };
  return {
    projects: [project], sessions, earnings: [],
    companies: [{ id: "co", name: "Client", payPeriod: r.pick(RULES), createdAt: 1, deletedAt: null }],
  };
};

/** Checks that build their message only when they fail: a history's log is
 *  long, and joining it for every passing check made this slow. */
const fail = (got, want, where) => { throw new Error(`got ${JSON.stringify(got)}, want ${JSON.stringify(want)}
${where()}`); };
const eq = (got, want, where) => { if (!Object.is(got, want)) fail(got, want, where); };
const same = (got, want, where) => { if (JSON.stringify(got) !== JSON.stringify(want)) fail(got, want, where); };
const ok = (cond, where) => { if (!cond) fail(cond, true, where); };

const linesOf = (s, taskId) => s.earnings.filter((e) => !e.deletedAt && (e.taskIds ?? []).includes(taskId));
const stateWord = { open: null, submitted: TASK.SUBMITTED, accepted: TASK.ACCEPTED, rejected: TASK.CANCELLED };

/** What the rules say a task's lines should be, from the model's memory of it. */
const check = (s, model, log) => {
  const project = s.projects[0];
  const price = completionPrice(project);
  for (const [taskId, m] of model) {
    const where = () => `${taskId} ${JSON.stringify(m)}\n${log.join("\n")}`;
    const task = project.tasks.find((t) => t.id === taskId);
    eq(task.state ?? null, stateWord[m.state], where);
    const lines = linesOf(s, taskId);
    for (const e of lines) eq(Number.isInteger(e.cents) && e.cents > 0, true, where);

    // The completion price: one line, from the first hand-in on, paid unless
    // the task is open again.
    const done = lines.filter((e) => e.onCompletion && !e.bonusId);
    eq(done.length, price !== null && m.handedIn ? 1 : 0, where);
    for (const e of done) {
      eq(e.cents, Math.round(price * 100), where);
      eq(payStateOf(e), m.state === "open" ? PAY.PENDING : PAY.PAID, where);
    }

    // Each campaign at most once, and exactly those that ran when it got there.
    const byCampaign = new Map();
    for (const e of lines.filter((x) => x.bonusId)) {
      eq(byCampaign.has(e.bonusId), false, where);
      byCampaign.set(e.bonusId, e);
    }
    same([...byCampaign.keys()].sort(), [...m.completionBonuses, ...m.acceptanceBonuses].sort(), where);
    for (const id of m.completionBonuses) {
      const e = byCampaign.get(id);
      eq(e.onCompletion, true, where);
      eq(payStateOf(e), m.state === "open" ? PAY.PENDING : PAY.PAID, where);
    }
    for (const id of m.acceptanceBonuses) {
      const e = byCampaign.get(id);
      eq(e.onAcceptance, true, where);
      const want = m.state === "accepted" ? PAY.PAID : m.state === "rejected" ? PAY.CANCELLED : PAY.PENDING;
      eq(payStateOf(e), want, where);
      eq(e.later ?? 0, bonusesOf(project).find((b) => b.id === id).later, where);
    }

    // The acceptance reward: written by a hand-in, never by an answer alone.
    const reward = lines.filter((e) => !e.onCompletion && !e.bonusId && !e.onAcceptance);
    ok(reward.length <= 1, where);
    if (!m.submitted) eq(reward.length, 0, where);
    for (const e of reward) {
      const want = m.state === "accepted" ? PAY.PAID : m.state === "rejected" ? PAY.CANCELLED : PAY.PENDING;
      eq(payStateOf(e), want, where);
    }

    // The hours move with the answer, never with what handing in earned.
    for (const x of s.sessions.filter((y) => y.taskId === taskId)) {
      if (m.state === "accepted") eq(payStateOf(x), PAY.PAID, where);
      if (m.state === "rejected") eq(payStateOf(x), PAY.CANCELLED, where);
    }
  }
};

/** The forecast lists every line still coming, and nothing of a rejection
 *  but what handing in earned; a campaign's late money comes after the rest. */
const checkForecast = (s, model, now, log) => {
  const { due, waiting } = forecastRows(s, now);
  const listed = [...due, ...waiting].flatMap((row) => row.tasks.map((t) => ({ ...t, date: row.date })));
  for (const [taskId, m] of model) {
    const where = () => `${taskId} ${JSON.stringify(m)}\n${log.join("\n")}`;
    const mine = listed.filter((t) => t.taskId === taskId);
    if (m.state === "open") { same(mine, [], where); continue; }
    if (m.state === "rejected") eq(mine.some((t) => t.part === "hours"), false, where);
    const coming = linesOf(s, taskId).filter((e) => payStateOf(e) !== PAY.CANCELLED
      && (m.state !== "rejected" || e.onCompletion));
    const shown = mine.filter((t) => t.part !== "hours").reduce((a, t) => a + t.cents, 0);
    eq(shown, coming.reduce((a, e) => a + e.cents, 0), where);
    const late = coming.filter((e) => e.later > 0).map((e) => e.id);
    const base = mine.filter((t) => !(t.earningIds ?? []).some((id) => late.includes(id)));
    const behind = mine.filter((t) => (t.earningIds ?? []).some((id) => late.includes(id)));
    if (base.length && behind.length) {
      const first = base.map((t) => t.date).sort()[0];
      for (const t of behind) eq(t.date > first, true, where);
    }
  }
};

const run = (seed) => {
  const r = rng(seed);
  let s = scenario(r);
  const project = () => s.projects[0];
  const rule = s.companies[0].payPeriod;
  let n = 0;
  const nextId = () => `e${++n}`;
  const model = new Map(project().tasks.map((t) => [t.id, {
    state: "open", handedIn: false, submitted: false, completionBonuses: [], acceptanceBonuses: [],
  }]));
  const log = [`seed ${seed}: ${JSON.stringify({ ...project(), tasks: undefined })} ${JSON.stringify(rule)}`];
  const running = (on, at) => bonusesAt(project(), rule, on, at).map((b) => b.id);
  const join = (list, more) => [...new Set([...list, ...more])];
  let now = T0;
  for (let step = r.int(4, 18); step > 0; step--) {
    now += r.int(0, 6) * DAY + r.int(0, 23) * H;
    const ids = [...model.keys()].filter(() => r.chance(0.6));
    if (ids.length === 0) continue;
    const op = r.pick(["submit", "submit", "accept", "accept", "reject", "reopen"]);
    log.push(`${new Date(now).toISOString()} ${op} ${ids.join(",")}`);
    if (op === "submit") {
      s = submitTasks(s, project(), ids, now, nextId, now);
      for (const id of ids) {
        const m = model.get(id);
        if (m.state !== "open") continue;
        m.state = "submitted"; m.handedIn = true; m.submitted = true;
        m.completionBonuses = join(m.completionBonuses, running("completion", now));
      }
    } else if (op === "accept" || op === "reject") {
      s = answerTasks(s, project(), ids, op === "accept" ? TASK.ACCEPTED : TASK.CANCELLED, now, nextId);
      for (const id of ids) {
        const m = model.get(id);
        if (m.state === "open") {
          m.handedIn = true;
          m.completionBonuses = join(m.completionBonuses, running("completion", now));
        }
        m.state = op === "accept" ? "accepted" : "rejected";
        if (op === "accept") m.acceptanceBonuses = join(m.acceptanceBonuses, running("acceptance", now));
      }
    } else {
      s = reopenTasks(s, project(), ids, now);
      for (const id of ids) model.get(id).state = "open";
    }
    // A per-hour campaign on a task with no hours pays nothing, and writes nothing.
    for (const [id, m] of model) {
      const hours = s.sessions.some((x) => x.taskId === id);
      const pays = (bid) => hours || bonusesOf(project()).find((b) => b.id === bid).per !== "hour";
      m.completionBonuses = m.completionBonuses.filter(pays);
      m.acceptanceBonuses = m.acceptanceBonuses.filter(pays);
    }
    check(s, model, log);
  }
  checkForecast(s, model, now, log);
  return { s, now, nextId, model };
};

describe("random scenarios of what a task is paid", () => {
  it("holds every rule through 600 random histories", () => {
    for (let seed = 1; seed <= 600; seed++) run(seed);
  });

  it("brings a completion price to the past, and again changes nothing", () => {
    for (let seed = 1001; seed <= 1200; seed++) {
      const r = rng(seed);
      const { s: start, now, nextId, model } = run(seed);
      const price = r.chance(0.2) ? null : r.int(1, 300);
      const set = (s) => ({ ...s, projects: [{ ...s.projects[0], onCompletion: price }] });
      const once = applyCompletionToPast(set(start), "p", now, nextId);
      const twice = applyCompletionToPast(once, "p", now, nextId);
      for (const [taskId, m] of model) {
        const done = (s) => linesOf(s, taskId).filter((e) => e.onCompletion && !e.bonusId);
        const where = `seed ${seed} ${taskId} ${JSON.stringify(m)}`;
        // An open task is not handed in, and is left as it was.
        if (m.state === "open") expect(done(once), where).toEqual(done(start));
        else expect(done(once).length, where).toBe(price !== null ? 1 : 0);
        if (m.state !== "open" && price !== null) expect(done(once)[0].cents, where).toBe(price * 100);
        expect(done(twice).map((e) => [e.id, e.cents]), where).toEqual(done(once).map((e) => [e.id, e.cents]));
      }
    }
  });

  it("gives a campaign to the tasks it missed, once", () => {
    for (let seed = 2001; seed <= 2200; seed++) {
      const { s, now, nextId } = run(seed);
      for (const bonus of bonusesOf(s.projects[0])) {
        const missed = bonusMissedBy(s, s.projects[0], bonus.id);
        const once = applyBonusToPast(s, s.projects[0], bonus.id, now, nextId);
        const where = `seed ${seed} ${bonus.id}`;
        expect(bonusMissedBy(once, once.projects[0], bonus.id)
          .filter((id) => bonus.per !== "hour" || once.sessions.some((x) => x.taskId === id)), where).toEqual([]);
        const twice = applyBonusToPast(once, once.projects[0], bonus.id, now, nextId);
        expect(twice.earnings.length, where).toBe(once.earnings.length);
        for (const id of missed) {
          expect(linesOf(once, id).filter((e) => e.bonusId === bonus.id).length, where).toBeLessThanOrEqual(1);
        }
      }
    }
  });
});
