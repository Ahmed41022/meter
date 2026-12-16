import { companyOf } from "./projects.js";
import { earningsCents } from "./money.js";
import { overlapMs } from "./time.js";
import { isUnpaidSession, isUnpaidTask } from "./taskState.js";
import { BONUS_ON, BONUS_PER, MAX_LATER } from "./bonuses.js";

/**
 * Bonus campaigns kept in the ledger's own `campaigns` list.
 *
 * Two kinds:
 *
 *  - A RATE BOOST pays more for the hours worked inside a window: "$150 an
 *    hour until Friday 23:59 UTC", either in place of the rate ("replace") or
 *    on top of it ("add"). Its money is never written down: like every hourly
 *    figure it is worked out from the time, by `pricer` (terms.js) through
 *    `rateOf.boost` and `sessionCents`. A sitting that crosses the window's
 *    start or end is split there, so nobody has to stop the meter at the
 *    cutoff.
 *  - A TARGET BONUS pays one sum once a target is reached over a stretch of
 *    days: hours worked, tasks accepted or tasks handed in ("+$500 at 40
 *    hours this week"). Its money is one line, written the moment the target
 *    is reached and taken back if it stops being reached (targets.js).
 *  - A TASK BONUS for a whole company: the same as a project's own campaign
 *    (bonuses.js, settle.js) — per task or per hour of the task, on acceptance
 *    or on completion — but for every project of that company. A project's
 *    own task bonuses stay on the project, as they always were.
 *
 * Either kind is for one project or for every project of a company (`scope`),
 * and either can leave things out without losing them: a day (`offDays`, the
 * owner's own calendar days), a task (`offTasks`, "projectId|taskId") or, for
 * a company's, a project (`offProjects`). Left out means no bonus; the hours
 * and their ordinary pay are untouched. Unpaid tasks and sittings never count,
 * and nor does idle time.
 *
 * A list of its own rather than a field older builds already read: a build
 * that has never heard of a rate boost keeps the list through a sync (merge.js
 * keeps any list of records) and does nothing with it, where the same record
 * in a project's `bonuses` would be paid as a bonus per task.
 */

export const CAMPAIGN = { RATE: "rate", TASK: "task", TARGET: "target" };
export const BOOST = { REPLACE: "replace", ADD: "add" };
/**
 * What a rate boost counts. WORKED: the hours worked while it runs, wherever
 * their task ends up. SUBMITTED: every hour of a task handed in while it runs,
 * whenever those hours were worked; a task not handed in yet is paid its
 * ordinary rate until it is. Platforms announce both kinds.
 */
export const BASIS = { WORKED: "worked", SUBMITTED: "submitted" };
/** What a target bonus counts: hours worked, tasks accepted, tasks handed in. */
export const MEASURE = { HOURS: "hours", ACCEPTED: "accepted", HANDED_IN: "handedIn" };

const DAY = /^\d{4}-\d{2}-\d{2}$/;
const ids = (list) => (Array.isArray(list) ? [...new Set(list.map(String))] : []);

/** The owner's calendar day an instant falls on, "2026-12-16". */
export const localDay = (at) => {
  const d = new Date(at);
  const pad = (n) => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
};
/** When a calendar day starts and ends, in the owner's time. */
export const daySpan = (day) => {
  const [y, m, d] = day.split("-").map(Number);
  return [new Date(y, m - 1, d).getTime(), new Date(y, m - 1, d + 1).getTime()];
};

/** The key a task is left out by. */
export const taskKey = (projectId, taskId) => `${projectId}|${taskId ?? ""}`;

/**
 * A campaign as kept, or null for one that cannot pay anything: no amount
 * above zero, a kind or scope it does not know, a window that ends before it
 * starts. Deleted ones are kept by `liveCampaigns`' caller deciding, not here.
 */
export const normaliseCampaign = (c) => {
  if (!c || typeof c !== "object" || !c.id) return null;
  const amount = Number(c.amount);
  if (!Number.isFinite(amount) || amount <= 0) return null;
  const scope = c.scope?.project ? { project: String(c.scope.project) }
    : c.scope?.company && String(c.scope.company).trim() ? { company: String(c.scope.company).trim() }
      : null;
  if (!scope) return null;
  const common = {
    id: String(c.id), name: String(c.name ?? "").trim(), amount, scope,
    offDays: ids(c.offDays).filter((d) => DAY.test(d)),
    offTasks: ids(c.offTasks), offProjects: ids(c.offProjects),
    createdAt: Number.isFinite(c.createdAt) ? c.createdAt : 0,
    deletedAt: c.deletedAt ?? null,
  };
  if (c.kind === CAMPAIGN.RATE) {
    const from = Number(c.from);
    const until = c.until == null ? null : Number(c.until);
    if (!Number.isFinite(from) || (until !== null && (!Number.isFinite(until) || until <= from))) return null;
    return {
      ...common, kind: CAMPAIGN.RATE,
      mode: c.mode === BOOST.ADD ? BOOST.ADD : BOOST.REPLACE,
      basis: c.basis === BASIS.SUBMITTED ? BASIS.SUBMITTED : BASIS.WORKED,
      currency: typeof c.currency === "string" ? c.currency : null,
      from, until,
      // Which clock the window was entered on, to show it back the same way.
      // "local", "UTC", or a named zone such as "America/Los_Angeles": only
      // how the times are typed and read back; `from` and `until` are instants.
      zone: typeof c.zone === "string" && c.zone ? c.zone : "local",
    };
  }
  if (c.kind === CAMPAIGN.TARGET) {
    const day = (v) => (typeof v === "string" && DAY.test(v) ? v : null);
    const from = day(c.from);
    const until = day(c.until);
    const goal = Number(c.goal);
    if (!from || !until || until < from || !Number.isFinite(goal) || goal <= 0) return null;
    const measure = Object.values(MEASURE).includes(c.measure) ? c.measure : MEASURE.HOURS;
    return {
      ...common, kind: CAMPAIGN.TARGET, measure,
      // Hours are kept as hours ("40"), tasks as a whole count.
      goal: measure === MEASURE.HOURS ? goal : Math.max(1, Math.round(goal)),
      // Counting tasks handed in: whether one later rejected still counts.
      // Platforms differ; most do not count it, so it is off unless asked for.
      countRejected: measure === MEASURE.HANDED_IN && c.countRejected === true,
      currency: typeof c.currency === "string" ? c.currency : null,
      // The project its money is booked to: the one it was made in. For a
      // project's own target that is the project itself.
      projectId: String(c.projectId ?? c.scope?.project ?? ""),
      from, until,
    };
  }
  if (c.kind === CAMPAIGN.TASK) {
    const isDayOrNull = (v) => (typeof v === "string" && DAY.test(v) ? v : null);
    const from = isDayOrNull(c.from);
    const until = isDayOrNull(c.until);
    if (from && until && until < from) return null;
    return {
      ...common, kind: CAMPAIGN.TASK,
      per: c.per === BONUS_PER.HOUR ? BONUS_PER.HOUR : BONUS_PER.TASK,
      on: c.on === BONUS_ON.COMPLETION ? BONUS_ON.COMPLETION : BONUS_ON.ACCEPTANCE,
      later: Math.min(MAX_LATER, Math.max(0, Math.trunc(Number(c.later) || 0))),
      from, until,
    };
  }
  return null;
};

/** Every campaign that can pay and has not been deleted, oldest first. */
export const liveCampaigns = (state) =>
  (Array.isArray(state?.campaigns) ? state.campaigns : [])
    .filter((c) => c && !c.deletedAt).map(normaliseCampaign).filter(Boolean)
    .sort((a, b) => a.createdAt - b.createdAt);

const sameCompany = (a, b) => a.toLowerCase() === b.toLowerCase();

/** Whether a campaign is for this project: its own, or its company's and the
 *  project not left out. */
export const appliesTo = (campaign, project) => {
  if (!campaign || !project) return false;
  if (campaign.scope.project) return campaign.scope.project === project.id;
  const company = companyOf(project);
  return Boolean(company && sameCompany(company, campaign.scope.company))
    && !campaign.offProjects.includes(project.id);
};

/** The rate boosts a project's sittings are priced with. */
export const boostsFor = (campaigns, project) =>
  (campaigns ?? []).filter((c) => c.kind === CAMPAIGN.RATE && appliesTo(c, project));

/** Whether a sitting can earn a boost at all: work, paid, on a task not left out. */
const boostable = (campaign, session, project) => {
  if (!session || session.deletedAt || session.kind === "idle") return false;
  if (isUnpaidSession(session)) return false;
  const task = (project?.tasks ?? []).find((t) => t.id === session.taskId);
  if (isUnpaidTask(task)) return false;
  if (campaign.currency && session.currency && campaign.currency !== session.currency) return false;
  return !campaign.offTasks.includes(taskKey(session.projectId, session.taskId));
};

/**
 * What a boost adds to an hour of this sitting at `rate`: the difference to
 * the boosted rate, never less than nothing, or the amount added.
 */
export const boostExtra = (campaign, rate) =>
  (campaign.mode === BOOST.ADD ? campaign.amount : Math.max(0, campaign.amount - rate));

/** A session's milliseconds inside [from, to). */
const msIn = (session, from, to, now) =>
  (session.segments ?? []).reduce((total, s) => total + overlapMs(s, from, to, now), 0);

/**
 * When a sitting's task counts as handed in, for a boost counting hand-ins:
 * when it was, or, while it is still open, `now`. An open task is shown at
 * what it would earn if it were handed in this instant, so its money does not
 * jump at the hand-in; once the boost is over it is back to its normal rate
 * until it is handed in. Null for a sitting with no task, which can never be
 * handed in.
 */
const handedInAt = (session, project, now) => {
  const task = (project?.tasks ?? []).find((t) => t.id === session.taskId);
  if (!task) return null;
  if (task.state == null) return now;
  const at = task.submittedAt ?? task.stateAt;
  return Number.isFinite(at) ? at : null;
};

/** Whether a task handed in at `at` counts for a boost counting hand-ins. */
const handedInWithin = (campaign, at) =>
  at !== null && at >= campaign.from && (campaign.until === null || at < campaign.until)
  && !campaign.offDays.includes(localDay(at));

/**
 * A sitting's time in [from, to) that a boost pays for. Counting the hours
 * worked: its time inside the window, less the days left out, the window cut
 * to [from, to) so a figure for a period only counts that period's share.
 * Counting hand-ins: all of its time in [from, to), where its task was handed
 * in inside the window on a day not left out (or, still open, would be if
 * handed in now), and none otherwise. `project` is the sitting's, for its task.
 */
export const boostedMs = (campaign, session, from, to, now, project = null) => {
  if (campaign.basis === BASIS.SUBMITTED) {
    return handedInWithin(campaign, handedInAt(session, project, now)) ? msIn(session, from, to, now) : 0;
  }
  const lo = Math.max(from, campaign.from);
  const hi = Math.min(to, campaign.until ?? Infinity);
  if (!(hi > lo)) return 0;
  let ms = msIn(session, lo, hi, now);
  for (const day of campaign.offDays) {
    const [a, b] = daySpan(day);
    const dLo = Math.max(lo, a);
    const dHi = Math.min(hi, b);
    if (dHi > dLo) ms -= msIn(session, dLo, dHi, now);
  }
  return Math.max(0, ms);
};

/**
 * The money boosts add to a sitting's time in [from, to), in cents. `rate` is
 * the sitting's own rate; `limit` the moment its task ran past a time limit
 * and the share it pays from then (terms.js), so a boosted hour over the limit
 * pays the same share of its boost.
 */
export const boostCents = (boosts, session, project, rate, from, to, now, limit = null) => {
  let cents = 0;
  for (const campaign of boosts ?? []) {
    if (!boostable(campaign, session, project)) continue;
    const extra = boostExtra(campaign, rate);
    if (extra <= 0) continue;
    if (!limit) { cents += earningsCents(extra, boostedMs(campaign, session, from, to, now, project)); continue; }
    const full = boostedMs(campaign, session, from, Math.min(to, limit.at), now, project);
    const over = boostedMs(campaign, session, Math.max(from, limit.at), to, now, project);
    cents += earningsCents(extra, full) + earningsCents(extra * limit.factor, over);
  }
  return cents;
};

/* ── where a campaign stands ──────────────────────────────────────────────── */

export const STATUS = { UPCOMING: "upcoming", ACTIVE: "active", ENDED: "ended" };

/** Whether a campaign has started, is running, or is over, at `now`. */
export const statusOf = (campaign, now) => {
  if (campaign.kind === CAMPAIGN.RATE) {
    if (now < campaign.from) return STATUS.UPCOMING;
    return campaign.until !== null && now >= campaign.until ? STATUS.ENDED : STATUS.ACTIVE;
  }
  const today = localDay(now);
  if (campaign.from && today < campaign.from) return STATUS.UPCOMING;
  return campaign.until && today > campaign.until ? STATUS.ENDED : STATUS.ACTIVE;
};

/** How long a campaign has left, in milliseconds, or null where it has no end. */
export const timeLeft = (campaign, now) => {
  if (campaign.kind === CAMPAIGN.RATE) return campaign.until === null ? null : Math.max(0, campaign.until - now);
  if (!campaign.until) return null;
  return Math.max(0, daySpan(campaign.until)[1] - now);
};

/** The projects a campaign covers, left-out ones included (marked by the caller). */
export const projectsOf = (campaign, projects) =>
  (projects ?? []).filter((p) => (campaign.scope.project ? p.id === campaign.scope.project
    : Boolean(companyOf(p) && sameCompany(companyOf(p), campaign.scope.company))));

/**
 * A rate boost day by day and task by task, for its Manage view: the time
 * worked inside its window and what the boost added, with what is left out
 * shown at no bonus. `price` values a sitting as everywhere else (terms.js);
 * a day still to come is listed with nothing on it.
 */
export const boostBreakdown = (state, campaign, now, price) => {
  const projects = projectsOf(campaign, state?.projects);
  const byId = new Map(projects.map((p) => [p.id, p]));
  // Every day the window touches, to its end, or to today where it has none.
  const lastDay = localDay(Math.max(campaign.from, (campaign.until ?? Math.max(now, campaign.from + 1)) - 1));
  const days = new Map();
  for (let day = localDay(campaign.from); day <= lastDay && days.size < 400; day = localDay(daySpan(day)[1])) {
    days.set(day, { day, ms: 0, cents: 0, off: campaign.offDays.includes(day), future: daySpan(day)[0] > now });
  }
  const tasks = new Map();
  const asIfAll = { ...campaign, offDays: [], offTasks: [], offProjects: [] };
  let ms = 0;
  let cents = 0;
  for (const s of state?.sessions ?? []) {
    const project = byId.get(s.projectId);
    if (!project || s.deletedAt || s.kind === "idle") continue;
    const rate = price ? price(s) : s.rate;
    const limit = price?.limit?.(s) ?? null;
    const key = taskKey(s.projectId, s.taskId);
    const projectOff = campaign.offProjects.includes(project.id);
    // Counting hand-ins, a sitting belongs to the day its task was handed in,
    // all of it; counting hours, to each day it ran on, that day's share.
    const handIn = campaign.basis === BASIS.SUBMITTED ? handedInAt(s, project, now) : null;
    for (const [day, row] of days) {
      if (campaign.basis === BASIS.SUBMITTED && (handIn === null || localDay(handIn) !== day)) continue;
      const [a, b] = campaign.basis === BASIS.SUBMITTED ? [-Infinity, Infinity] : daySpan(day);
      const raw = boostedMs(asIfAll, s, a, b, now, project);
      if (!raw || !boostable(asIfAll, s, project)) continue;
      const counted = projectOff ? 0 : boostCents([campaign], s, project, rate, a, b, now, limit);
      row.ms += raw;
      row.cents += counted;
      const t = tasks.get(key) ?? {
        key, projectId: s.projectId, taskId: s.taskId ?? null, ms: 0, cents: 0,
        off: campaign.offTasks.includes(key), projectOff,
      };
      t.ms += raw;
      t.cents += counted;
      tasks.set(key, t);
      ms += raw;
      cents += counted;
    }
  }
  return {
    days: [...days.values()], tasks: [...tasks.values()].sort((x, y) => y.ms - x.ms),
    projects: projects.map((p) => ({ id: p.id, name: p.name, off: campaign.offProjects.includes(p.id) })),
    ms, cents,
  };
};

/** What a task campaign has paid: its lines that stand, in cents per currency. */
export const taskCampaignPaid = (state, campaign) => {
  const out = {};
  for (const e of state?.earnings ?? []) {
    if (e.deletedAt || e.bonusId !== campaign.id || e.status === "cancelled") continue;
    out[e.currency] = (out[e.currency] ?? 0) + (e.cents ?? 0);
  }
  return out;
};

/* ── changing them ────────────────────────────────────────────────────────── */

const list = (state) => (Array.isArray(state?.campaigns) ? state.campaigns : []);
const editOne = (state, id, fn) => ({
  ...state,
  campaigns: list(state).map((c) => (c.id === id && !c.deletedAt ? fn(c) : c)),
});

/** A new campaign; refused (state unchanged) when it could not pay anything. */
export const addCampaign = (state, campaign, now) => {
  const kept = normaliseCampaign({ ...campaign, createdAt: now });
  if (!kept || list(state).some((c) => c.id === kept.id)) return state;
  const record = { ...kept };
  delete record.deletedAt;
  return { ...state, campaigns: [...list(state), record] };
};

/** Change a campaign's terms; refused when the result could not pay anything. */
export const updateCampaign = (state, id, patch) => {
  const found = list(state).find((c) => c.id === id && !c.deletedAt);
  if (!found || !normaliseCampaign({ ...found, ...patch })) return state;
  return editOne(state, id, (c) => ({ ...c, ...patch, id: c.id, kind: c.kind }));
};

/** End a rate boost now (or a task campaign today); it keeps what it earned. */
export const endCampaign = (state, id, now) => {
  const found = liveCampaigns(state).find((c) => c.id === id);
  if (!found) return state;
  if (found.kind === CAMPAIGN.RATE) return updateCampaign(state, id, { until: Math.max(found.from + 1, now) });
  return updateCampaign(state, id, { until: localDay(now) });
};

/** Delete a campaign (soft: `restoreCampaign` puts it back). A rate boost's
 *  money goes with it, since it was only ever worked out from it. */
export const removeCampaign = (state, id, now) => editOne(state, id, (c) => ({ ...c, deletedAt: now }));
export const restoreCampaign = (state, id) => ({
  ...state,
  campaigns: list(state).map((c) => (c.id === id ? { ...c, deletedAt: null } : c)),
});

const toggle = (values, value, on) => {
  const rest = (values ?? []).filter((v) => v !== value);
  return on ? rest : [...rest, value];
};
/** Count a day for a campaign again (`on`), or leave it out. */
export const setDayCounted = (state, id, day, on) =>
  (DAY.test(day) ? editOne(state, id, (c) => ({ ...c, offDays: toggle(c.offDays, day, on) })) : state);
/** Count a task again, or leave it out ("projectId|taskId"). */
export const setTaskCounted = (state, id, key, on) =>
  editOne(state, id, (c) => ({ ...c, offTasks: toggle(c.offTasks, key, on) }));
/** Count a company's project again, or leave it out. */
export const setProjectCounted = (state, id, projectId, on) =>
  editOne(state, id, (c) => ({ ...c, offProjects: toggle(c.offProjects, projectId, on) }));

/* ── for the screens ──────────────────────────────────────────────────────── */

/**
 * The rate boost counting for this sitting right now, for the badge on a
 * running meter: the campaign, the hourly rate the sitting is paid at with
 * it, and how long it has left (null for no end). Null where none is: no
 * boost running, or this day, task or project left out, or unpaid or idle
 * work. Where several run at once, the one paying most.
 */
export const boostNow = (campaigns, project, session, rate, now) => {
  let best = null;
  for (const c of boostsFor(campaigns, project)) {
    if (statusOf(c, now) !== STATUS.ACTIVE || c.offDays.includes(localDay(now))) continue;
    if (!boostable(c, session, project)) continue;
    const extra = boostExtra(c, rate);
    if (extra <= 0 || (best && extra <= best.extra)) continue;
    // Counting hand-ins, the running task earns it once handed in in time.
    best = { campaign: c, extra, rate: rate + extra, leftMs: timeLeft(c, now), onHandIn: c.basis === BASIS.SUBMITTED };
  }
  return best;
};

/** Whether any rate boost is running at `now`, today not left out: what the
 *  bonus tab's dot on the menu says. */
export const boostRunning = (campaigns, now) => (campaigns ?? []).some((c) => c.kind === CAMPAIGN.RATE
  && statusOf(c, now) === STATUS.ACTIVE && !c.offDays.includes(localDay(now)));

/**
 * The rate boosts that touch the week holding `now` (Monday to Sunday, the
 * owner's calendar), `offset` weeks on, for the week strip: each with the part
 * of the week it covers as shares of it (`start`, `end`, 0 to 1). A boost
 * with no end runs to the week's end. `days` are the week's seven days.
 */
export const boostWeek = (campaigns, now, offset = 0) => {
  const d = new Date(now);
  const monday = new Date(d.getFullYear(), d.getMonth(), d.getDate() - ((d.getDay() + 6) % 7) + offset * 7);
  const days = Array.from({ length: 7 }, (_, i) => localDay(new Date(monday.getFullYear(), monday.getMonth(), monday.getDate() + i).getTime()));
  const from = daySpan(days[0])[0];
  const to = daySpan(days[6])[1];
  const span = to - from;
  const boosts = (campaigns ?? [])
    .filter((c) => c.kind === CAMPAIGN.RATE && c.from < to && (c.until === null || c.until > from))
    .sort((a, b) => a.from - b.from)
    .map((c) => ({
      campaign: c,
      start: Math.max(0, (c.from - from) / span),
      end: Math.min(1, ((c.until ?? to) - from) / span),
    }));
  return { days, from, to, boosts, now: now >= from && now < to ? (now - from) / span : null };
};

/**
 * What campaigns brought in over [from, to), in cents per currency: rate
 * boosts for the time worked in the period (through `price`, which must be a
 * pricer given the campaigns), and task campaigns' lines dated in it, a
 * project's own and a company's alike. Cancelled lines and rejected work are
 * left out, as from every money figure.
 */
export const campaignCentsIn = (state, from, to, now, price) => {
  const out = {};
  const add = (currency, cents) => { if (cents) out[currency] = (out[currency] ?? 0) + cents; };
  for (const s of state?.sessions ?? []) {
    if (s.deletedAt || s.kind === "idle" || s.status === "cancelled" || !price?.boostCents) continue;
    add(s.currency, price.boostCents(s, from, to, now, price.limit?.(s) ?? null));
  }
  for (const e of state?.earnings ?? []) {
    if (e.deletedAt || !e.bonusId || e.status === "cancelled") continue;
    if (e.at >= from && e.at < to) add(e.currency, e.cents ?? 0);
  }
  return out;
};

/**
 * What bonuses brought in over [from, to), by kind, in cents per currency:
 * `boost` for rate boosts on the time worked, `task` for task bonuses' lines
 * (a project's own and a company's), `target` for targets reached. The same
 * money as campaignCentsIn, split.
 */
export const bonusCentsByKind = (state, from, to, now, price) => {
  const out = { boost: {}, task: {}, target: {} };
  const add = (kind, currency, cents) => { if (cents) out[kind][currency] = (out[kind][currency] ?? 0) + cents; };
  for (const s of state?.sessions ?? []) {
    if (s.deletedAt || s.kind === "idle" || s.status === "cancelled" || !price?.boostCents) continue;
    add("boost", s.currency, price.boostCents(s, from, to, now, price.limit?.(s) ?? null));
  }
  for (const e of state?.earnings ?? []) {
    if (e.deletedAt || !e.bonusId || e.status === "cancelled") continue;
    if (e.at >= from && e.at < to) add(e.target ? "target" : "task", e.currency, e.cents ?? 0);
  }
  return out;
};

/** The last `count` weeks to the one holding `now` (Monday to Sunday, the
 *  owner's calendar), oldest first, each with its bonus money by kind. */
export const bonusWeeks = (state, now, price, count = 8) => {
  const d = new Date(now);
  const monday = new Date(d.getFullYear(), d.getMonth(), d.getDate() - ((d.getDay() + 6) % 7));
  return Array.from({ length: count }, (_, i) => {
    const back = count - 1 - i;
    const from = new Date(monday.getFullYear(), monday.getMonth(), monday.getDate() - back * 7).getTime();
    const to = new Date(monday.getFullYear(), monday.getMonth(), monday.getDate() - back * 7 + 7).getTime();
    return { from, to, ...bonusCentsByKind(state, from, Math.min(to, now), now, price) };
  });
};
