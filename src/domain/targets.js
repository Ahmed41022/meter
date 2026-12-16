import { CAMPAIGN, MEASURE, daySpan, liveCampaigns, localDay, projectsOf, taskKey } from "./campaigns.js";
import { EARNING, PAY } from "./earnings.js";
import { isUnpaidSession, isUnpaidTask } from "./taskState.js";

/**
 * Target bonuses (campaigns.js, `CAMPAIGN.TARGET`): one sum once a target is
 * reached over a stretch of days. "+$500 at 40 hours this week", "+$300 for 10
 * accepted tasks this month".
 *
 * What counts, inside the target's days (the owner's calendar) and its
 * projects (one, or a company's less those left out):
 *  - HOURS: time worked, not idle, on paid sittings of paid tasks;
 *  - ACCEPTED: tasks accepted, dated when they were;
 *  - HANDED_IN: tasks handed in, dated when they were; one rejected does not
 *    count, unless the target says it does (`countRejected`), as some
 *    platforms count every hand-in whatever its answer.
 * A day left out (`offDays`) or a task left out (`offTasks`) does not count.
 *
 * Its money is one line (`lineId`), written by `settleTargets` the moment the
 * target is reached, so it lands on that day's payday, and taken back if the
 * target stops being reached (a task rejected after all, a sitting deleted).
 * The line's id comes from the campaign's, so two devices writing it write
 * the same line, and a merge keeps one.
 */

/** The id of a target's line. */
export const lineId = (campaignId) => `target-${campaignId}`;

/** The instants a target's days cover: from the start of its first day to the
 *  end of its last. */
export const targetSpan = (campaign) => [daySpan(campaign.from)[0], daySpan(campaign.until)[1]];

const counted = (campaign, project) => !campaign.offProjects.includes(project.id);

/** Each piece of time worked toward an hours target: [start, end) instants, in
 *  order, cut to its days, the days left out taken away. */
const pieces = (state, campaign, projects, now) => {
  const [lo, hi] = targetSpan(campaign);
  const top = Math.min(hi, now);
  const byId = new Map(projects.map((p) => [p.id, p]));
  const out = [];
  for (const s of state?.sessions ?? []) {
    const project = byId.get(s.projectId);
    if (!project || s.deletedAt || s.kind === "idle" || s.status === "cancelled" || isUnpaidSession(s)) continue;
    const task = (project.tasks ?? []).find((t) => t.id === s.taskId);
    if (isUnpaidTask(task) || campaign.offTasks.includes(taskKey(s.projectId, s.taskId))) continue;
    for (const seg of s.segments ?? []) {
      const a = Math.max(lo, seg.startedAt);
      const b = Math.min(top, seg.endedAt ?? now);
      if (!(b > a)) continue;
      // Split at each midnight, so a day left out can be taken away.
      for (let x = a; x < b;) {
        const day = localDay(x);
        const end = Math.min(b, daySpan(day)[1]);
        if (!campaign.offDays.includes(day)) {
          out.push({ from: x, to: end, day, projectId: s.projectId, taskId: s.taskId ?? null });
        }
        x = end;
      }
    }
  }
  return out.sort((x, y) => x.from - y.from);
};

/** The tasks counted toward a tasks target, in the order they got there. */
const taskEvents = (campaign, projects) => {
  const [lo, hi] = targetSpan(campaign);
  const out = [];
  for (const project of projects) {
    for (const task of project.tasks ?? []) {
      if (task.deletedAt || isUnpaidTask(task)) continue;
      if (campaign.measure === MEASURE.HANDED_IN && task.state === "rejected" && !campaign.countRejected) continue;
      if (campaign.offTasks.includes(taskKey(project.id, task.id))) continue;
      const at = campaign.measure === MEASURE.ACCEPTED
        ? (task.state === "accepted" ? task.stateAt : null)
        : (task.state == null ? null : task.submittedAt ?? task.stateAt);
      if (!Number.isFinite(at) || at < lo || at >= hi) continue;
      if (campaign.offDays.includes(localDay(at))) continue;
      out.push({ at, day: localDay(at), projectId: project.id, taskId: task.id });
    }
  }
  return out.sort((x, y) => x.at - y.at);
};

/**
 * How far a target has got at `now`: `done` and `goal` (milliseconds for an
 * hours target, a count for a tasks one), when it was reached (or null), and
 * what counted, by day and by task, for its Manage view. `projects` lists the
 * projects it covers, each with whether it is left out.
 */
export const targetProgress = (state, campaign, now) => {
  const all = projectsOf(campaign, state?.projects).filter((p) => !p.deletedAt);
  const projects = all.filter((p) => counted(campaign, p));
  const hours = campaign.measure === MEASURE.HOURS;
  const goal = hours ? Math.round(campaign.goal * 3_600_000) : campaign.goal;
  const days = new Map();
  const tasks = new Map();
  const note = (day, projectId, taskId, amount) => {
    days.set(day, (days.get(day) ?? 0) + amount);
    const key = taskKey(projectId, taskId);
    const t = tasks.get(key) ?? { key, projectId, taskId, amount: 0 };
    t.amount += amount;
    tasks.set(key, t);
  };
  let done = 0;
  let reachedAt = null;
  if (hours) {
    for (const p of pieces(state, campaign, projects, now)) {
      const ms = p.to - p.from;
      if (reachedAt === null && done + ms >= goal) reachedAt = p.from + (goal - done);
      done += ms;
      note(p.day, p.projectId, p.taskId, ms);
    }
  } else {
    for (const e of taskEvents(campaign, projects)) {
      done += 1;
      if (reachedAt === null && done >= goal) reachedAt = e.at;
      note(e.day, e.projectId, e.taskId, 1);
    }
  }
  return {
    done, goal, reachedAt, hours,
    share: Math.min(1, goal > 0 ? done / goal : 0),
    days: [...days].map(([day, amount]) => ({ day, amount })).sort((a, b) => (a.day < b.day ? -1 : 1)),
    tasks: [...tasks.values()].sort((a, b) => b.amount - a.amount),
    // Every project it could count, the left-out ones too, to tick back on.
    projects: all.map((p) => ({ id: p.id, name: p.name, off: !counted(campaign, p) })),
    // The tasks left out, to list and tick back on.
    offTasks: campaign.offTasks,
  };
};

/**
 * Where a target stands against a steady pace: how much should be done by
 * `now` if the goal were spread evenly over its days (`expected`), and how far
 * ahead (positive) or behind (negative) the work is. Before its first day
 * nothing is expected; after its last, all of it. `p` is targetProgress's.
 */
export const targetPace = (campaign, p, now) => {
  const [from, to] = targetSpan(campaign);
  const share = to > from ? Math.min(1, Math.max(0, (now - from) / (to - from))) : 1;
  const expected = p.hours ? Math.round(p.goal * share) : Math.floor(p.goal * share);
  return { share, expected, ahead: p.done - expected };
};

/** A target's line as it should stand, or null where it has not been reached
 *  or has nowhere to be booked. */
const lineFor = (state, campaign, now) => {
  const home = (state?.projects ?? []).find((p) => p.id === campaign.projectId && !p.deletedAt);
  if (!home) return null;
  const { reachedAt } = targetProgress(state, campaign, now);
  if (reachedAt === null) return null;
  return {
    id: lineId(campaign.id), projectId: home.id, kind: EARNING.BONUS,
    cents: Math.round(campaign.amount * 100), currency: campaign.currency || home.currency,
    at: reachedAt, note: `${campaign.name || "Target bonus"} · target reached`,
    status: PAY.PAID, bonusId: campaign.id, target: true,
  };
};

const sameLine = (a, b) => a.projectId === b.projectId && a.cents === b.cents && a.currency === b.currency
  && a.at === b.at && a.note === b.note && !a.deletedAt;

/**
 * Bring every target's line in step with its progress: written when reached
 * (or brought back), changed when its terms or the moment it was reached
 * changed, deleted (soft, as every line) when it is no longer reached or the
 * target was deleted. The same state, untouched, when nothing changes, so it
 * can be asked after every change.
 */
export const settleTargets = (state, now) => {
  const live = new Map(liveCampaigns(state).filter((c) => c.kind === CAMPAIGN.TARGET).map((c) => [c.id, c]));
  const earnings = state?.earnings ?? [];
  let changed = false;
  const seen = new Set();
  const next = earnings.map((e) => {
    if (!e.target || !e.bonusId) return e;
    seen.add(e.bonusId);
    const campaign = live.get(e.bonusId);
    const want = campaign ? lineFor(state, campaign, now) : null;
    if (!want) {
      if (e.deletedAt) return e;
      changed = true;
      return { ...e, deletedAt: now };
    }
    if (sameLine(e, want)) return e;
    changed = true;
    return { ...e, ...want, deletedAt: null };
  });
  for (const campaign of live.values()) {
    if (seen.has(campaign.id)) continue;
    const want = lineFor(state, campaign, now);
    if (!want) continue;
    changed = true;
    next.push({ ...want, deletedAt: null, createdAt: now });
  }
  return changed ? { ...state, earnings: next } : state;
};
