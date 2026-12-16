import { useEffect, useRef } from "react";
import { BASIS, CAMPAIGN, STATUS, statusOf } from "../../domain/campaigns.js";
import { targetProgress } from "../../domain/targets.js";
import { isRunning } from "../../domain/time.js";
import { plainMoney, perHourWords } from "../settings/campaignWords.js";
import { notify } from "../notify.js";

/**
 * Saying, once, that a rate boost is about to start or to end, and that a
 * target bonus has been reached.
 *
 *  - A rate boost an hour or less from its start: "starts in 45 min, at 18:00",
 *    so there is time to plan the work into it. Remembered like an ending.
 *  - A rate boost an hour or less from its end: "ends in 45 min, at 01:59".
 *    Said on opening the app inside that hour too, since that is when it is
 *    news. Remembered on this device (`meter:reminded`), so a reload does not
 *    say it again.
 *  - A target reached while this page watched it: opening the app on one
 *    already reached says nothing, as with goals (useGoalMet.js).
 *
 * Each shows in the app, and as a system notification from the device holding
 * a meter, or from every open one when none is running, so one event is not
 * announced by every device at once.
 */
export const SOON_MS = 60 * 60_000;
const KEY = "meter:reminded";

const remembered = () => {
  try {
    const list = JSON.parse(localStorage.getItem(KEY) ?? "[]");
    return new Set(Array.isArray(list) ? list : []);
  } catch {
    return new Set();
  }
};
const remember = (set) => {
  try {
    localStorage.setItem(KEY, JSON.stringify([...set].slice(-200)));
  } catch {
    // Private mode or a full store: it may be said again after a reload.
  }
};

const clock = (at) => new Date(at).toLocaleTimeString(undefined, { hour: "2-digit", minute: "2-digit" });

/** "December rate boost ends in 45 min, at 01:59. $150/h until then." */
export const endingWords = (campaign, now) => {
  const mins = Math.max(1, Math.ceil((campaign.until - now) / 60_000));
  const rate = perHourWords(campaign.amount, campaign.currency ?? "USD");
  const tail = campaign.basis === BASIS.SUBMITTED
    ? `Hand in tasks before then to get ${rate}.`
    : `${campaign.mode === "add" ? `+${rate}` : rate} until then.`;
  return `${campaign.name || "Rate boost"} ends in ${mins} min, at ${clock(campaign.until)}. ${tail}`;
};

/** "Weekend boost starts in 45 min, at 18:00. $120/h until Sun 23:59." */
export const startingWords = (campaign, now) => {
  const mins = Math.max(1, Math.ceil((campaign.from - now) / 60_000));
  const rate = perHourWords(campaign.amount, campaign.currency ?? "USD");
  const pay = campaign.mode === "add" ? `+${rate}` : rate;
  const until = campaign.until === null ? ""
    : ` until ${new Date(campaign.until).toLocaleString(undefined, { weekday: "short", hour: "2-digit", minute: "2-digit" })}`;
  const what = campaign.basis === BASIS.SUBMITTED ? `${pay} for tasks handed in${until}.` : `${pay}${until}.`;
  return `${campaign.name || "Rate boost"} starts in ${mins} min, at ${clock(campaign.from)}. ${what}`;
};

/** "Ten hours: target reached, +$300." */
export const reachedWords = (campaign) =>
  `${campaign.name || "Target bonus"}: target reached, +${plainMoney(campaign.amount, campaign.currency ?? "USD")}.`;

export function useCampaignReminders({ campaigns, state, now, ready, meterHere, flash }) {
  const said = useRef(null);
  const seen = useRef(new Map());
  useEffect(() => {
    if (!ready) return;
    if (said.current === null) said.current = remembered();
    const quiet = !meterHere && (state.sessions ?? []).some(isRunning);
    const tell = (key, title, message) => {
      said.current.add(key);
      remember(said.current);
      flash(message);
      if (!quiet) notify(title, message, key);
    };
    for (const c of campaigns) {
      if (c.kind === CAMPAIGN.RATE && statusOf(c, now) === STATUS.UPCOMING) {
        const key = `starting|${c.id}|${c.from}`;
        if (c.from - now <= SOON_MS && !said.current.has(key)) tell(key, "Rate boost starting soon", startingWords(c, now));
      }
      if (c.kind === CAMPAIGN.RATE && c.until !== null && statusOf(c, now) === STATUS.ACTIVE) {
        const key = `ending|${c.id}|${c.until}`;
        if (c.until - now <= SOON_MS && !said.current.has(key)) tell(key, "Rate boost ending soon", endingWords(c, now));
      }
      if (c.kind === CAMPAIGN.TARGET) {
        const reached = targetProgress(state, c, now).reachedAt !== null;
        const key = `reached|${c.id}|${c.goal}|${c.measure}|${c.from}|${c.until}`;
        const was = seen.current.get(c.id);
        seen.current.set(c.id, { key, reached });
        if (reached && was && was.key === key && !was.reached && !said.current.has(key)) {
          tell(key, "Target reached", reachedWords(c));
        }
      }
    }
  });
}
