/**
 * What the Campaigns tab shows: every campaign, the owner's own and the
 * project's, put into one list and described in plain words.
 *
 * Pure, and read-only: nothing here changes a ledger. The rules themselves are
 * in campaigns.js (rate boosts, company task bonuses) and bonuses.js (a
 * project's own task bonuses).
 */
import { formatMoney, formatShortDuration } from "./money.js";
import { BONUS_ON, BONUS_PER, bonusName, bonusesOf } from "./bonuses.js";
import {
  BOOST, CAMPAIGN, STATUS, boostBreakdown, daySpan, projectsOf, statusOf, taskCampaignPaid, timeLeft,
} from "./campaigns.js";

/** Every campaign to show: the ledger's list, then each project's own task
 *  bonuses shaped like a task campaign (`own` marks them: read-only here). */
export const campaignItems = (campaigns, projects) => {
  const own = (projects ?? []).flatMap((p) => bonusesOf(p).map((b) => ({
    ...b, kind: CAMPAIGN.TASK, scope: { project: p.id }, offDays: [], offProjects: [],
    offTasks: b.offTasks ?? [], currency: p.currency, createdAt: 0, own: true, name: bonusName(b),
  })));
  const listed = (campaigns ?? []).map((c) => ({
    ...c, own: false,
    name: c.name || (c.kind === CAMPAIGN.RATE ? "Rate boost" : c.kind === CAMPAIGN.TARGET ? "Target bonus" : "Task bonus"),
  }));
  return [...listed, ...own];
};

/** The campaigns in the order a section lists them: those ending soonest first
 *  (ones with no end last), upcoming ones by their start, ended ones by their end, latest first. */
export const sortedSection = (items, status, now) => {
  const endOf = (c) => (c.kind === CAMPAIGN.RATE ? c.until : c.until ? daySpan(c.until)[1] : null);
  const startOf = (c) => (c.kind === CAMPAIGN.RATE ? c.from : c.from ? daySpan(c.from)[0] : 0);
  const mine = items.filter((c) => statusOf(c, now) === status);
  if (status === STATUS.ENDED) return mine.sort((a, b) => (endOf(b) ?? 0) - (endOf(a) ?? 0));
  if (status === STATUS.UPCOMING) return mine.sort((a, b) => startOf(a) - startOf(b));
  return mine.sort((a, b) => (endOf(a) ?? Infinity) - (endOf(b) ?? Infinity));
};

/** The currency a campaign's amounts are in. */
export const currencyOf = (item, projects) =>
  item.currency || projectsOf(item, projects)[0]?.currency || "USD";

/** "$150" for 150, "$12.50" for 12.5: a rate in a sentence has no spare zeros. */
const rateText = (amount, currency) =>
  formatMoney(Math.round(amount * 100), currency).replace(/[.,]00(?!\d)/, "");

/** What a campaign pays, in a phrase: "$150/h instead of the rate". */
export const termsText = (item, currency) => {
  const amount = rateText(item.amount, currency);
  if (item.kind === CAMPAIGN.RATE) {
    return (item.mode === BOOST.ADD ? `+${amount}/h on top` : `${amount}/h instead of the rate`)
      + (item.basis === "submitted" ? " for tasks handed in" : "");
  }
  if (item.kind === CAMPAIGN.TARGET) {
    const n = item.goal;
    const goal = item.measure === "hours" ? `${n} hour${n === 1 ? "" : "s"} worked`
      : `${n} task${n === 1 ? "" : "s"} ${item.measure === "accepted" ? "accepted"
        : item.countRejected ? "handed in, rejected ones too" : "handed in"}`;
    return `+${amount} at ${goal}`;
  }
  const when = item.on === BONUS_ON.COMPLETION ? "handed in" : "accepted";
  return item.per === BONUS_PER.HOUR
    ? `+${amount} per hour of the task once ${when}`
    : item.on === BONUS_ON.COMPLETION ? `+${amount} per task handed in` : `+${amount} per ${when} task`;
};

/** What a campaign covers: the project's name, or every project of a company. */
export const coverText = (item, projects) => {
  if (item.scope.project) return (projects ?? []).find((p) => p.id === item.scope.project)?.name ?? "A project";
  return `All ${item.scope.company} projects`;
};

const dayText = (day) => {
  const [y, m, d] = day.split("-").map(Number);
  return new Date(y, m - 1, d).toLocaleDateString(undefined, { weekday: "short", day: "numeric", month: "short" });
};
export { dayText };

const stamp = (at) => new Date(at).toLocaleString(undefined, {
  weekday: "short", day: "numeric", month: "short", hour: "2-digit", minute: "2-digit",
});

/** A countdown: "2d 4h left", "3h 12m left", "under a minute left". */
export const leftText = (ms) => {
  const m = Math.floor(ms / 60_000);
  if (m < 1) return "under a minute left";
  if (m < 60) return `${m}m left`;
  const h = Math.floor(m / 60);
  if (h < 24) return `${h}h ${String(m % 60).padStart(2, "0")}m left`;
  return `${Math.floor(h / 24)}d ${h % 24}h left`;
};

/** When it starts, runs to or ended, in the owner's time, with the countdown
 *  of one that is running. `left` is null where there is nothing to count. */
export const windowText = (item, now) => {
  const status = statusOf(item, now);
  const isRate = item.kind === CAMPAIGN.RATE;
  const endAt = isRate ? item.until : null;
  const end = isRate ? (endAt === null ? null : stamp(endAt)) : item.until ? dayText(item.until) : null;
  if (status === STATUS.UPCOMING) {
    const start = isRate ? stamp(item.from) : dayText(item.from);
    return { line: `Starts ${start}${end ? `, ends ${end}` : ""}`, left: null };
  }
  if (status === STATUS.ENDED) return { line: `Ended ${end}`, left: null };
  const left = timeLeft(item, now);
  return { line: end ? `Ends ${end}` : "No end date", left: left === null ? null : leftText(left) };
};

const plural = (n, word) => `${n} ${word}${n === 1 ? "" : "s"}`;
/** "1 day and 1 task left out", or "" when nothing is. */
export const leftOutText = (item) => {
  const parts = [
    item.offDays.length && plural(item.offDays.length, "day"),
    item.offTasks.length && plural(item.offTasks.length, "task"),
    item.offProjects.length && plural(item.offProjects.length, "project"),
  ].filter(Boolean);
  if (!parts.length) return "";
  return `${parts.length > 1 ? `${parts.slice(0, -1).join(", ")} and ${parts.at(-1)}` : parts[0]} left out`;
};

/**
 * What a campaign has brought in, in cents per currency, and for a boost the
 * time it covered. A company boost is worked out project by project, so each
 * project's money is in its own currency.
 */
export const earnedBy = (state, item, now, price) => {
  if (item.kind !== CAMPAIGN.RATE) return { figures: taskCampaignPaid(state, item), ms: 0 };
  const figures = {};
  let ms = 0;
  const projects = projectsOf(item, state.projects);
  for (const p of projects) {
    const one = boostBreakdown(state, { ...item, scope: { project: p.id } }, now, price);
    const cur = item.currency || p.currency;
    if (one.cents) figures[cur] = (figures[cur] ?? 0) + one.cents;
    ms += one.ms;
  }
  return { figures, ms };
};

/** "+$96.00 · 3h 12m" figures as text. `show` is useMoney's. */
export const plusMoney = (show, figures) => {
  const d = show(figures);
  if (d.mode === "converted") return `${d.approx ? "≈ " : ""}+${formatMoney(d.cents, d.cur)}`;
  const entries = d.entries.filter(([, c]) => c);
  return entries.length ? entries.map(([cur, c]) => `+${formatMoney(c, cur)}`).join(" · ") : "";
};

export const hoursText = (ms) => formatShortDuration(ms);
