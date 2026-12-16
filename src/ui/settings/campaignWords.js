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

/**
 * The clocks a campaign's times can be typed on. Platforms announce offers on
 * UTC or a US clock; a named zone follows its own summer time (Pacific is PST
 * in winter, PDT in summer). Only the typing and the reading back use it: a
 * campaign keeps exact instants.
 */
export const ZONES = [
  ["local", "My time"],
  ["UTC", "UTC"],
  ["America/Los_Angeles", "Pacific (PT)"],
  ["America/Denver", "Mountain (MT)"],
  ["America/Chicago", "Central (CT)"],
  ["America/New_York", "Eastern (ET)"],
  ["Europe/London", "UK (London)"],
  ["Europe/Berlin", "Central Europe (CET)"],
  ["Asia/Kolkata", "India (IST)"],
];

/** A zone's name in the picker, or the zone itself. */
export const zoneName = (zone) => ZONES.find(([id]) => id === zone)?.[1] ?? zone;

/** An instant's wall-clock fields on a named zone. */
const fieldsIn = (at, zone) => {
  const parts = Object.fromEntries(new Intl.DateTimeFormat("en-US", {
    timeZone: zone, hourCycle: "h23", year: "numeric", month: "2-digit", day: "2-digit",
    hour: "2-digit", minute: "2-digit",
  }).formatToParts(new Date(at)).map((p) => [p.type, p.value]));
  return parts;
};

/** The text of a date-and-time box ("2026-12-19T01:59") for an instant, read on
 *  the owner's clock, UTC's or a named zone's. */
export const stampOf = (at, zone) => {
  const d = new Date(at);
  if (zone === "UTC") return d.toISOString().slice(0, 16);
  if (zone && zone !== "local") {
    const p = fieldsIn(at, zone);
    return `${p.year}-${p.month}-${p.day}T${p.hour}:${p.minute}`;
  }
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
};

/** The instant a date-and-time box's text means on that clock, or null. */
export const instantOf = (stamp, zone) => {
  if (!/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}$/.test(stamp ?? "")) return null;
  if (zone && zone !== "local" && zone !== "UTC") {
    // Read the text as UTC, then move it by the zone's offset at that moment;
    // a second pass settles a time near a summer-time change.
    const asUtc = new Date(`${stamp}:00Z`).getTime();
    if (!Number.isFinite(asUtc)) return null;
    const offset = (t) => { const p = fieldsIn(t, zone);
      return Date.UTC(+p.year, +p.month - 1, +p.day, +p.hour, +p.minute) - Math.floor(t / 60_000) * 60_000; };
    let at = asUtc - offset(asUtc);
    at = asUtc - offset(at);
    return at;
  }
  const at = zone === "UTC" ? new Date(`${stamp}:00Z`).getTime() : new Date(stamp).getTime();
  return Number.isFinite(at) ? at : null;
};

/** Where a campaign applies: "this project" or "all Alignerr projects". */
export const scopeWords = (campaign) =>
  (campaign.scope?.company ? `all ${campaign.scope.company} projects` : "this project");

/** What a target asks for, in a phrase: "40 hours worked", "10 tasks accepted". */
export const goalWords = (campaign) => {
  const n = campaign.goal;
  if (campaign.measure === "hours") return `${n} hour${n === 1 ? "" : "s"} worked`;
  return `${n} task${n === 1 ? "" : "s"} ${campaign.measure === "accepted" ? "accepted"
    : campaign.countRejected ? "handed in, rejected ones too" : "handed in"}`;
};

/** A target bonus in a phrase: "+$500 at 40 hours worked, 14 Dec to 20 Dec · this project". */
const dayWords = (day) => {
  const [y, m, d] = String(day).split("-").map(Number);
  return new Date(y, m - 1, d).toLocaleDateString(undefined, { weekday: "short", day: "numeric", month: "short" });
};
export const targetWords = (campaign, currency) =>
  `+${plainMoney(campaign.amount, campaign.currency ?? currency)} at ${goalWords(campaign)}, ${dayWords(campaign.from)} to ${dayWords(campaign.until)} · ${scopeWords(campaign)}`;

/** A campaign in one line. */
export const campaignLine = (campaign, currency) => {
  const money = campaign.currency ?? currency;
  if (campaign.kind === CAMPAIGN.TARGET) return targetWords(campaign, currency);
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

export const campaignName = (campaign) => campaign.name
  || (campaign.kind === CAMPAIGN.RATE ? "Rate boost" : campaign.kind === CAMPAIGN.TARGET ? "Target bonus" : "Task bonus");
