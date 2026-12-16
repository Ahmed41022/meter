import { formatMoney } from "../../domain/money.js";
import { BONUS_ON, BONUS_PER } from "../../domain/bonuses.js";
import { BASIS, BOOST, CAMPAIGN } from "../../domain/campaigns.js";

/** Words and clock arithmetic for bonus campaigns, shared by the project's
 *  settings and the badge on the running timer. */

const DAYS = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];
const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
const pad = (n) => String(n).padStart(2, "0");

/** "$150" or "$12.50": whole amounts without the cents. */
export const plainMoney = (amount, currency) =>
  formatMoney(Math.round(amount * 100), currency).replace(/[.,]00(?!\d)/, "");

/** "$150/h" */
export const perHourWords = (amount, currency) => `${plainMoney(amount, currency)}/h`;

/** An instant in the owner's own time: "Sat 19 Dec 01:59". */
export const whenWords = (at) => {
  const d = new Date(at);
  return `${DAYS[d.getDay()]} ${d.getDate()} ${MONTHS[d.getMonth()]} ${pad(d.getHours())}:${pad(d.getMinutes())}`;
};

/** How long is left: "2d 1h", "5h 20m", "45m". */
export const leftWords = (ms) => {
  const minutes = Math.max(1, Math.round(ms / 60_000));
  const days = Math.floor(minutes / 1440);
  const hours = Math.floor((minutes % 1440) / 60);
  if (days > 0) return hours > 0 ? `${days}d ${hours}h` : `${days}d`;
  if (hours > 0) return `${hours}h ${minutes % 60}m`.replace(" 0m", "");
  return `${minutes}m`;
};

/** The text of a date-and-time box ("2026-12-19T01:59") for an instant, read on
 *  the owner's clock or UTC's. */
export const stampOf = (at, zone) => {
  const d = new Date(at);
  if (zone === "UTC") return d.toISOString().slice(0, 16);
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
};

/** The instant a date-and-time box's text means on that clock, or null. */
export const instantOf = (stamp, zone) => {
  if (!/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}$/.test(stamp ?? "")) return null;
  const at = zone === "UTC" ? new Date(`${stamp}:00Z`).getTime() : new Date(stamp).getTime();
  return Number.isFinite(at) ? at : null;
};

/** Where a campaign applies: "this project" or "all Alignerr projects". */
export const scopeWords = (campaign) =>
  (campaign.scope?.company ? `all ${campaign.scope.company} projects` : "this project");

/** A campaign in one line. */
export const campaignLine = (campaign, currency) => {
  const money = campaign.currency ?? currency;
  if (campaign.kind === CAMPAIGN.RATE) {
    const amount = perHourWords(campaign.amount, money);
    const what = (campaign.mode === BOOST.ADD ? `+${amount} on top of the rate` : `${amount} instead of the rate`)
      + (campaign.basis === BASIS.SUBMITTED ? " for tasks handed in" : "");
    const end = campaign.until === null ? "no end" : `ends ${whenWords(campaign.until)}`;
    return `${what} · ${end} · ${scopeWords(campaign)}`;
  }
  const amount = plainMoney(campaign.amount, money);
  const done = campaign.on === BONUS_ON.COMPLETION ? "handed in" : "accepted";
  const what = campaign.per === BONUS_PER.HOUR ? `+${amount}/h on each task ${done}` : `+${amount} per ${done} task`;
  const end = campaign.until ? ` · until ${campaign.until}` : "";
  return `${what}${end} · ${scopeWords(campaign)}`;
};

export const campaignName = (campaign) =>
  campaign.name || (campaign.kind === CAMPAIGN.RATE ? "Rate boost" : "Task bonus");
