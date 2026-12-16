/**
 * Settings that belong to this device rather than to the ledger.
 *
 * They are deliberately NOT in the synced state: they are configuration, not
 * work, and each is a question with a different answer on each device.
 *
 * Every read and write is guarded. A private window, blocked site data, or a
 * thumbnail render can each make storage throw on access rather than return
 * empty, and a settings read is never worth taking the app down for.
 */
export const SETTING = {
  /** Light, dark, or follow the operating system. Per device on purpose: which
   *  theme suits a phone at night and a desktop at noon are different
   *  questions, and syncing the answer would make one of them wrong. */
  THEME: "meter:theme",
  /** Which style the app is drawn in (see ui/looks/). Per device, like the
   *  theme: a phone and a desk can each wear the one that suits them. */
  LOOK: "meter:look",
  /** Whether a style's side menu is kept open with its names ("open") or left
   *  as a rail of icons (unset). Per device: a wide desk has room for it, a
   *  laptop at 150% does not. */
  SIDE: "meter:side",
  /** The app icon picked on this device (see ui/appIcon.js), or unset for the
   *  default. Per device, like the style it may follow. */
  ICON: "meter:icon",
  /** Whether a project's ledger leaves out the sessions of tasks already
   *  handed in, accepted or rejected ("1"), and whether its earnings leave out
   *  bonuses ("1"). Per device: what is worth seeing differs by screen. */
  HIDE_DONE_TASKS: "meter:hide-done-tasks",
  HIDE_BONUSES: "meter:hide-bonuses",
  /** The same, for the By task list and for the earnings list: each has its
   *  own switch, so hiding finished work in one does not empty the other. */
  HIDE_DONE_BY_TASK: "meter:hide-done-by-task",
  HIDE_DONE_EARNINGS: "meter:hide-done-earnings",
  /** The span this device last looked at on the Overview. Per device, not work,
   *  so it is not in the ledger. It is what the synced default "last used"
   *  (the `overviewPeriod` preference, see domain/prefs.js) means: when that
   *  preference names a span, it wins and this is only kept up to date; when
   *  it is "last", this decides. */
  PERIOD: "meter:period",
  /** Which machine this is. Minted once and never synced — it is the one fact
   *  about a device that must NOT travel with the ledger, because its whole
   *  job is to tell this copy apart from the others. */
  DEVICE: "meter:device",
  /** Whether the one-time question about past paydays has been answered on
   *  this device. Not synced: it is a nag that has been dealt with, not work,
   *  and the answers it leads to ARE in the ledger and do travel. A second
   *  device that has not been asked yet can be asked once, which is correct. */
  PAYOUTS_ASKED: "meter:payouts-asked",
  /** The day the notice about a passed payday was last put off with Later, as
   *  this device's calendar day. A reminder snoozed, so per device. */
  PAYOUT_LATER: "meter:payout-later",
  /** The span the Payments history was last filtered to ("year", or
   *  "custom|from|to"). Per device, like the Overview's span: what is worth
   *  looking back over differs between a phone and a desk. */
  STATEMENT_PERIOD: "meter:statement-period",
  /** The last good exchange rates (see fx/rates.js). Public data fetched for
   *  this device, so it is a cache, not work, and stays out of the ledger. */
  RATES: "meter:rates",
  /** How much the app moves: "full" (unset), "subtle" or "off" (ui/motion.js).
   *  Per device: a fast desk and a slow old phone want different answers, and
   *  whoever finds movement tiring on one screen should not have to say so on
   *  every device. The system's own "less motion" wins whatever this says. */
  MOTION: "meter:motion",
};

export const THEME = { SYSTEM: "system", LIGHT: "light", DARK: "dark" };

export const loadSetting = (key, fallback = "", win = globalThis) => {
  try {
    return win.localStorage.getItem(key) ?? fallback;
  } catch {
    return fallback;
  }
};

export const saveSetting = (key, value, win = globalThis) => {
  try {
    if (value === null || value === "") win.localStorage.removeItem(key);
    else win.localStorage.setItem(key, value);
    return true;
  } catch {
    return false;
  }
};

/**
 * Device settings of features Meter no longer has, taken off on start so they
 * do not sit in storage for ever. `meter:google-client` was the Google Drive
 * sync's client id, until Meter Sync replaced Drive in 1.10.
 */
export const RETIRED = ["meter:google-client"];
export const forgetRetired = (win = globalThis) => {
  for (const key of RETIRED) saveSetting(key, null, win);
};

/**
 * A stable name for this device, minted on first use.
 *
 * It exists so a session can say where it is running. Without it, a meter
 * started on a laptop and seen from a phone is indistinguishable from a meter
 * that crashed: both look like a session whose heartbeat stopped arriving, and
 * the phone would offer to close it at a timestamp that is simply wrong.
 *
 * Falls back to a fresh id every call where storage cannot be written, which
 * reads as "a device that has never been seen before" — the safe answer, since
 * it only ever costs the caller a heartbeat it was not entitled to write.
 */
export const deviceId = (win = globalThis) => {
  const found = loadSetting(SETTING.DEVICE, "", win);
  if (found) return found;
  const minted = `d${Date.now().toString(36)}${Math.random().toString(36).slice(2, 8)}`;
  saveSetting(SETTING.DEVICE, minted, win);
  return minted;
};
