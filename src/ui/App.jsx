import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { createStore } from "../storage/store.js";
import { elapsedMs, isOpen, isRunning, startedAt } from "../domain/time.js";
import { formatShortDuration } from "../domain/money.js";
import {
  allSessionsFor, idleSessionsFor, isBilled, isIdle, liveSessions, makeMain, ownedBy, pauseSession,
  resumeSession, sessionsFor, startSession, stopSession,
} from "../domain/sessions.js";
import { liveProjects } from "../domain/projects.js";
import { earningsFor, liveEarnings } from "../domain/earnings.js";
import { storedPeriodFor } from "../domain/payPeriod.js";
import { OUTCOME } from "../domain/payouts.js";
import { upcomingPay } from "../domain/payout.js";
import { backupState } from "../domain/backup.js";
import { useRates } from "./app/useRates.js";
import { CurrencyContext } from "./CurrencyContext.jsx";
import { SORT_PREFS, prefOf, setPref } from "../domain/prefs.js";
import { companyList } from "../domain/payPeriod.js";
import { liveGoals } from "../domain/workGoals.js";
import { RELEASES, newsFor } from "../whatsNew.js";
import { metersClash, runningMeters, tasksGoing, wouldStop } from "../domain/concurrency.js";
import { overlaps, stampChanges } from "../domain/merge.js";
import { paidTaskKeys } from "../domain/taskStage.js";
import { SETTING, THEME, deviceId, loadSetting, saveSetting } from "../storage/settings.js";
import RelayPanel from "./settingsTab/relay/RelayPanel.jsx";
import RelayPip from "./settingsTab/relay/RelayPip.jsx";
import { readFragment, stripFragment } from "../sync/relayFragments.js";
import { useRelaySync } from "./app/useRelaySync.js";
import { pricer } from "../domain/terms.js";
import RunningBar from "./RunningBar.jsx";
import { offClockProjects, workProjects } from "../domain/projects.js";
import { dayKey, liveObjectives, objectivesFor, toggleObjective } from "../domain/objectives.js";
import { liveTodos } from "../domain/todos.js";
import { CSS } from "./styles.js";
import { MOTION, MOTION_CSS, motionOf, withViewTransition } from "./motion.js";
import { ledgerWords } from "./words.js";
import { Notice, Toast } from "./parts.jsx";
import ProjectsView from "./ProjectsView.jsx";
import ProjectView from "./ProjectView.jsx";
import DashboardView from "./DashboardView.jsx";
import CampaignsView from "./CampaignsView.jsx";
import TodayView from "./TodayView.jsx";
import SettingsTab from "./SettingsTab.jsx";
import PaymentsView from "./payments/PaymentsView.jsx";

import { EMPTY, useStartup } from "./app/useStartup.js";
import { useOverLimit } from "./app/useOverLimit.js";
import { useClock } from "./app/useClock.js";
import { useWakeCatchUp } from "./app/useWakeCatchUp.js";
import { useHeartbeat } from "./app/useHeartbeat.js";
import UnreadableBanner from "./app/UnreadableBanner.jsx";
import AlreadyRunning from "./app/AlreadyRunning.jsx";
import { useAutoUpdate } from "./app/useAutoUpdate.js";
import { useGoalMet } from "./app/useGoalMet.js";
import { useCampaignReminders } from "./app/useCampaignReminders.js";
import { goalActions } from "./app/goalActions.js";
import WhatsNew from "./app/WhatsNew.jsx";
import { useShellTheme } from "./app/useShellTheme.js";
import { useAppIcon } from "./app/useAppIcon.js";
import { IconChoice } from "./looks/MeterMark.jsx";
import { answerWhileHolding } from "./app/otherTabs.js";
import { sessionActions } from "./app/sessionActions.js";
import { switchActions } from "./app/switchActions.js";
import { useSwitchShortcuts } from "./app/useSwitchShortcuts.js";
import { useTaskbarMenu } from "./app/useTaskbarMenu.js";
import { uid } from "./app/shared.js";
import { breakMsOf, endLongPauses, stopWorkSession, workSession } from "../domain/workSession.js";
import { settleTargets } from "../domain/targets.js";
import { boostRunning, liveCampaigns } from "../domain/campaigns.js";
import { campaignActions } from "./app/campaignActions.js";
import SwitchPrompt from "./SwitchPrompt.jsx";
import { taskActions } from "./app/taskActions.js";
import { boardActions } from "./app/boardActions.js";
import { moneyActions, paymentActions } from "./app/moneyActions.js";
import { checkActions } from "./app/checkActions.js";
import { projectActions, projectListActions } from "./app/projectActions.js";
import { objectiveActions } from "./app/objectiveActions.js";
import { todayActions } from "./app/todayActions.js";
import { navigation } from "./app/navigation.js";
import { companyActions } from "./app/companyActions.js";
import { DEFAULT_LOOK, LOOKS, lookById } from "./looks/index.js";
import { backupHandlers } from "./app/backup.js";
import VolatileNotice from "./app/VolatileNotice.jsx";
import SaveFailedNotice from "./app/SaveFailedNotice.jsx";
import RecoveryPrompt from "./app/RecoveryPrompt.jsx";
import PaydayNotice from "./app/PaydayNotice.jsx";
import BackupReminder from "./app/BackupReminder.jsx";

/** Replaced at build time; the fallback is what a dev server would show. */
const VERSION = typeof __METER_VERSION__ === "string" ? __METER_VERSION__ : "dev";
const TOAST_MS = 7_000;

const clockTime = (t) =>
  new Date(t).toLocaleTimeString(undefined, { hour: "2-digit", minute: "2-digit" });
const dayShort = (t) =>
  new Date(t).toLocaleDateString(undefined, { day: "numeric", month: "short" });

/** One side of a clash, by the two facts that let you recognise it: whose work
 *  it is and when it started. A session deleted since the merge is named
 *  rather than linked — there is nothing left to open. */
function SessionLink({ id, state, projects, onShow }) {
  const session = state.sessions.find((x) => x.id === id);
  if (!session || session.deletedAt) return <span>a deleted session</span>;
  const project = projects.find((p) => p.id === session.projectId);
  return (
    <button className="linkish" onClick={() => onShow(id)}>
      {project?.name ?? "a removed project"}, {clockTime(startedAt(session))}
    </button>
  );
}

export default function App({ store: injectedStore }) {
  // Created ONCE. A default parameter (`store = createStore()`) is evaluated on
  // every render, which made this a new object every time — so the load effect's
  // dependency changed on every render, re-ran, called setState with a freshly
  // parsed object, and re-rendered. A runaway loop that also re-armed the
  // startup banners, so dismissing one appeared to do nothing.
  const [store] = useState(() => injectedStore ?? createStore());
  /** Which machine this is, minted once and never synced. It is what lets a
   *  meter running on the laptop be told apart from one that crashed. */
  const [device] = useState(deviceId);

  const [state, setState] = useState(EMPTY);
  const [ready, setReady] = useState(false);
  const [openProjectId, setOpenProjectId] = useState(null);
  // Today leads: what you are doing now and what to start next is the reason
  // the app gets opened, and the Overview answers a different question — how
  // a month went — that nobody asks first. The project list is a tab of its
  // own, and a project opens as a drill-down from it, so closing one returns
  // there rather than to a screen the user was not looking at.
  //
  // An invite or join link opens on Settings instead, where its code is waiting:
  // read once here, removed from the address on mount (see relayFragments.js),
  // and held as `intent` until the Meter Sync panel has taken it.
  const [intent, setIntent] = useState(() => readFragment(window.location.hash));
  const [intentSeq, setIntentSeq] = useState(0);
  const [tab, setTab] = useState(intent ? "settings" : "today");
  const [now, setNow] = useState(() => Date.now());
  /** Meters found left running at startup, asked about one at a time. One that
   *  has since been stopped, here or elsewhere, has nothing left to ask. */
  const [recoveryIds, setRecoveryIds] = useState([]);
  const recovering = recoveryIds
    .map((id) => liveSessions(state.sessions).find((s) => s.id === id))
    .find((s) => s && isRunning(s)) ?? null;
  const recoveryId = recovering?.id ?? null;
  /** Which open meter a project's page shows, where it has several: the one
   *  picked, or else its main one. */
  const [shownMeter, setShownMeter] = useState(null);
  const [conflict, setConflict] = useState(false);
  /** A session the user has been sent to look at, from a warning that named
   *  it. Cleared on the way out, so returning later does not re-scroll. */
  const [focusSession, setFocusSession] = useState(null);
  const [toast, setToast] = useState(null);
  const [saveFailed, setSaveFailed] = useState(false);
  /** What the store found and could not read, if anything — see
   *  `store.unreadable`. Held here so the banner can be answered and put away. */
  const [unreadable, setUnreadable] = useState(null);
  /** A backup file that has been read and checked but not yet let in:
   *  `{ name, state }`, waiting on "Replace my ledger". */
  const [restoring, setRestoring] = useState(null);

  const stateRef = useRef(state);
  const toastTimer = useRef(null);
  /** Held in a ref so `commit` can ask for a push without depending on the sync
   *  machinery, which depends on `commit`. */
  const pushRef = useRef(() => {});

  /** Puts a state into React and storage together. Everything that changes the
   *  ledger goes through here or through `commit`, which wraps it. */
  const write = useCallback((next) => {
    stateRef.current = next;
    setState(next);
    store.save(next).then((ok) => setSaveFailed(!ok));
  }, [store]);

  /**
   * Single write path for the user's own changes.
   *
   * Stamps what the change touched, which is what lets two devices be merged
   * later: a record with no stamp loses to one that has been edited since. The
   * diff is a pointer comparison, because the reducers are pure and spread — see
   * domain/merge.js.
   *
   * `sync: false` is for writes that are not news. The heartbeat fires every
   * minute and pushing each one would be 1,400 uploads a day to say the meter is
   * still running; the next real change carries it.
   */
  const commit = useCallback((reduce, { sync = true } = {}) => {
    const before = stateRef.current;
    write(stampChanges(before, reduce(before), Date.now()));
    if (sync) pushRef.current();
  }, [write]);

  const flash = useCallback((message, action, run, ms = TOAST_MS) => {
    clearTimeout(toastTimer.current);
    setToast({ message, action, run });
    toastTimer.current = setTimeout(() => setToast(null), ms);
  }, []);
  /** Which running meter the "Other…" task picker is open for, from the bar or
   *  the Now card (the project page keeps its own prompt). */
  const [switchPick, setSwitchPick] = useState(null);
  const { switchMeter } = switchActions({ commit, flash, stateRef, device, showMeter: setShownMeter });
  useSwitchShortcuts({ stateRef, switchMeter });

  const { answerPayment, answerPayments, markPaymentLines, changePayment } = paymentActions({ commit, flash, stateRef });
  const checkActs = checkActions({ commit, flash, stateRef });

  useStartup({
    store, device, stateRef, toastTimer, setState, setUnreadable, setReady, setRecoveryIds,
    setConflict,
  });

  const anyRunning = useMemo(() => liveSessions(state.sessions).some(isRunning), [state.sessions]);
  /** The meters this device holds, the main one first: what it tells its other
   *  devices it is running. */
  const heldSessions = useMemo(
    () => runningMeters(state.sessions, liveProjects(state.projects))
      .filter(({ session }) => ownedBy(session, device)).map(({ session }) => session.id),
    [state.sessions, state.projects, device],
  );
  /** A meter THIS device is holding. Only it may write proof of life. */
  const meterHere = useMemo(
    () => liveSessions(state.sessions).some((s) => isRunning(s) && ownedBy(s, device)),
    [state.sessions, device],
  );
  /** Another tab of this browser opening on that meter asks whether one holds
   *  it; this one says yes while it does (app/otherTabs.js). */
  const holdingRef = useRef(meterHere);
  holdingRef.current = meterHere;
  useEffect(() => answerWhileHolding(() => holdingRef.current), []);
  // Off by default, and then it does nothing: see useRates.
  const fxOn = prefOf(state, "fxOn");
  const fx = useRates(fxOn);
  const backup = useMemo(() => backupState(state, now), [state, now]);

  /**
   * What is coming in, and when, once a minute rather than on every tick of
   * `now`: the "not before" date on work under review is the payday of the
   * period the clock is in, and a period shuts at a minute, not at midnight —
   * a cutoff is set to the minute, so no finer key is needed. Here, not in the
   * Overview, because the notice that follows a passed payday shows on every
   * tab. Read from the stored lists, which are stable between changes, so it
   * is not worked out again by a re-render.
   */
  const minute = Math.floor(now / 60_000);
  const pay = useMemo(
    () => upcomingPay({
      projects: state.projects, sessions: state.sessions, earnings: state.earnings,
      companies: state.companies, payouts: state.payouts,
    }, now),
    // eslint-disable-next-line react-hooks/exhaustive-deps -- see above: the minute, not the second
    [state.projects, state.sessions, state.earnings, state.companies, state.payouts, minute],
  );
  /** Which tasks are paid in full (domain/taskStage.js), for the screens that
   *  say so: the Tasks tab and a project. Worked out only while one of them is
   *  showing, and once a minute, like the forecast it reads. */
  const paidTasks = useMemo(
    () => (tab === "tasks" || openProjectId ? paidTaskKeys(state, now) : null),
    // eslint-disable-next-line react-hooks/exhaustive-deps -- the minute, not the second
    [tab, Boolean(openProjectId), state.projects, state.sessions, state.earnings, state.companies, state.payouts, minute],
  );
  // The one-time question about every past payday, and the day the notice
  // about the oldest was last put off. Both per device; see settings.js.
  const [payoutsAsked, setPayoutsAsked] = useState(() => loadSetting(SETTING.PAYOUTS_ASKED) === "1");
  const [laterDay, setLaterDay] = useState(() => loadSetting(SETTING.PAYOUT_LATER));

  // Bonus campaigns (domain/campaigns.js): rate boosts are part of what every
  // sitting is priced at, so they go to every pricer.
  const campaigns = useMemo(() => liveCampaigns({ campaigns: state.campaigns }), [state.campaigns]);
  const price = useMemo(
    () => pricer(liveProjects(state.projects), liveSessions(state.sessions), campaigns),
    [state.projects, state.sessions, campaigns],
  );
  const campaignActs = campaignActions({ commit, flash, stateRef });
  useOverLimit({ state, now, price, device, flash });

  /** The goals for work, and what they are read from: the same live records the
   *  rest of the app counts. `source` is what finished periods depend on. */
  const goals = useMemo(() => liveGoals(state), [state]);
  const goalSource = useMemo(() => ({
    projects: liveProjects(state.projects), sessions: liveSessions(state.sessions), earnings: liveEarnings(state),
  }), [state]);
  const endsAt = prefOf(state, "dayEndsAt");
  // How long a pause may last before a work session starts again (workSession.js).
  const breakMin = prefOf(state, "sessionBreakMin");
  const breakMs = breakMsOf(breakMin);
  // A sitting paused for longer than the break has ended its session: close it
  // at the moment it was paused, rather than leave it "paused" for hours.
  useEffect(() => {
    if (!ready) return;
    if (endLongPauses(stateRef.current, now, breakMs) !== stateRef.current) {
      commit((s) => endLongPauses(s, Date.now(), breakMs));
    }
    // A target bonus's line, written the moment it is reached, taken back if
    // it stops being reached (domain/targets.js). Asked again each tick and
    // after each change; it writes only when something moved.
    if (settleTargets(stateRef.current, now) !== stateRef.current) {
      commit((s) => settleTargets(s, Date.now()));
    }
  }, [ready, now, breakMs, commit, state]);
  const goalCtx = { ...goalSource, source: goalSource, rateOf: price, now, endsAt };
  // A rate boost about to end, a target just reached (useCampaignReminders.js).
  useCampaignReminders({ campaigns, state, now, ready, meterHere, flash });
  useGoalMet({
    goals, projects: goalSource.projects, ctx: { ...goalCtx, fxOn, rates: fx.rates }, ready, meterHere, flash,
  });
  const [newsOpen, setNewsOpen] = useState(false);
  const news = useMemo(() => {
    const began = Math.min(Infinity, ...liveProjects(state.projects).map((p) => p.createdAt).filter(Number.isFinite));
    return ready ? newsFor({
      version: VERSION, seen: prefOf(state, "newsSeen"), began: Number.isFinite(began) ? began : null,
    }) : [];
  }, [state, ready]);

  // ------------------------------------------------------------------ syncing
  const [theme, setTheme] = useState(() => loadSetting(SETTING.THEME, THEME.SYSTEM));
  /** Which style this device draws the app in; see looks/. */
  const [lookId, setLookId] = useState(() => loadSetting(SETTING.LOOK, DEFAULT_LOOK));
  // How much the app moves, on this device (motion.js).
  const [motion, setMotion] = useState(() => motionOf(loadSetting(SETTING.MOTION, MOTION.FULL)));
  // The page itself carries it too, for the cross-fade of a theme or style change.
  useEffect(() => { document.documentElement.dataset.motion = motion; }, [motion]);
  /** The app icon picked on this device, "" for the usual one; see appIcon.js. */
  const [iconChoice, setIconChoice] = useState(() => loadSetting(SETTING.ICON, ""));
  const [merged, setMerged] = useState(null);

  /**
   * Meter Sync (the relay). A pulled state is adopted with `write` rather than
   * `commit`, so records that just arrived are not re-dated and sent straight
   * back; and a merge that makes time count twice, or shows a meter running in
   * two places, is said rather than absorbed.
   */
  const noteMerge = useCallback((next) => {
    const clashes = overlaps(liveSessions(next.sessions), Date.now(), next.projects);
    if (clashes.length) setMerged({ overlaps: clashes });
    if (metersClash(next.sessions, next.projects)) setConflict(true);
  }, []);
  const relay = useRelaySync({
    ready, stateRef, write, anyRunning, heldSessions, device, onMerged: noteMerge,
  });
  const relayOn = relay.active;
  const { schedulePush } = relay;
  // Every device on the newest build: see app/autoUpdate.js.
  useAutoUpdate({ newerSeen: relay.newerBuild, flash });
  // The page around the app, and the desktop window's title bar, in the theme
  // the app is showing rather than the one the system is.
  useShellTheme(theme, ready, lookId);
  // The desktop app's taskbar menu: switch the main running meter, or stop it,
  // from the taskbar button (see app/useTaskbarMenu.js).
  // The meter the menu is about: the main running one, or else the open one
  // paused last, so a paused meter can be resumed from there.
  const mainMeter = useMemo(() => {
    const projects = liveProjects(state.projects);
    const runningOne = runningMeters(state.sessions, projects)[0]?.session;
    if (runningOne) return runningOne;
    const ids = new Set(projects.map((p) => p.id));
    return liveSessions(state.sessions)
      .filter((s) => isOpen(s) && ids.has(s.projectId))
      .sort((a, b) => b.createdAt - a.createdAt)[0] ?? null;
  }, [state.sessions, state.projects]);
  useTaskbarMenu({
    state, now, running: mainMeter, ready,
    onSwitch: switchMeter,
    onStop: (id) => commit((s) => stopWorkSession(s, id, Date.now())),
    onPause: (id) => commit((s) => pauseSession(s, id, Date.now())),
    onResume: (id) => commit((s) => resumeSession(s, id, Date.now(), device)),
    onStart: (projectId, taskId) => {
      const project = (stateRef.current.projects ?? []).find((p) => p.id === projectId);
      if (!project) return;
      const id = uid();
      commit((s) => startSession(s, project, { now: Date.now(), id, taskId, device }));
      setShownMeter(id);
    },
  });
  // The icon on the tab and the window; and on a style's own menu, the one
  // picked, unless it is that style's own mark (drawn there in its colours).
  const markIcon = useAppIcon(iconChoice, lookById(lookId).id);

  /** An edit is sent to the relay after its own short debounce, on a device
   *  that has an account; without one there is nowhere to send it. */
  useEffect(() => {
    pushRef.current = () => { if (relayOn) schedulePush(); };
  }, [relayOn, schedulePush]);

  useClock(anyRunning, setNow);

  useWakeCatchUp(setNow);

  useHeartbeat({ meterHere, recoveryId, write, device, stateRef });

  /** An invite or join link: take its fragment off the address now that it is
   *  held, and take a new one pasted into an already-open page. */
  useEffect(() => {
    if (intent) stripFragment();
    const onHash = () => {
      const next = readFragment(window.location.hash);
      if (!next) return;
      stripFragment();
      setIntent(next);
      setIntentSeq((n) => n + 1);
      setOpenProjectId(null);
      setTab("settings");
    };
    window.addEventListener("hashchange", onHash);
    return () => window.removeEventListener("hashchange", onHash);
  }, []); // eslint-disable-line react-hooks/exhaustive-deps -- once: the first intent is stripped on mount

  const { exportBackup, exportCsv, importBackup, confirmRestore, downloadUnreadable } = backupHandlers({
    stateRef, commit, flash, write, store, unreadable, restoring, setRestoring, setOpenProjectId,
    setUnreadable,
  });

  const { openProject, showSession, openSettings } = navigation({
    stateRef, setOpenProjectId, setFocusSession, setTab,
  });

  /** Switches to the Campaigns tab, leaving any open project. */
  const openCampaigns = () => { setOpenProjectId(null); setFocusSession(null); setTab("campaigns"); };

  if (!ready) {
    return <div className="mtr"><style>{CSS}</style><div className="wrap empty">Loading your ledger…</div></div>;
  }

  // Deleted projects are tombstoned rather than removed, so every read of them
  // goes through here. One place to forget instead of seven.
  const projects = liveProjects(state.projects);
  const project = projects.find((p) => p.id === openProjectId) || null;

  /** Every meter that is going, wherever it belongs, the main one first.
   *  Computed plainly rather than memoised: it runs after an early return,
   *  where a hook cannot go, and it is a filter over a list this render walks
   *  several times already. */
  const meters = runningMeters(state.sessions, projects);
  /** The open project's meters: running ones as ordered above, then paused
   *  ones, newest first. Only a project that allows parallel tasks has more
   *  than one. */
  const openMeters = project ? [
    ...meters.filter((m) => m.project.id === project.id),
    ...allSessionsFor(state, project.id)
      .filter((s) => isOpen(s) && !isRunning(s))
      .sort((a, b) => b.createdAt - a.createdAt)
      .map((session) => ({ session, project, main: false, background: false, canBeMain: false })),
  ] : [];
  const meter = openMeters.find((m) => m.session.id === shownMeter) ?? openMeters[0] ?? null;
  const current = meter?.session ?? null;
  /** Whether a one-click start would end a meter that is going. */
  const openNow = liveSessions(state.sessions).filter(isOpen);
  const blocksStart = (projectId, taskId = null, kind = undefined) =>
    wouldStop(openNow, projects, { id: null, projectId, taskId, kind });

  // The one display currency, for every total below.
  const currency = {
    choice: prefOf(state, "displayCurrency"), fxOn, rates: fx.rates,
    favourites: prefOf(state, "favourites"),
    onChoose: (code) => commit((s) => setPref(s, "displayCurrency", code, Date.now())),
    onOpenSettings: openSettings,
  };

  /** One strip per running meter. `card` is the big one on Today, which has
   *  room for the Switch row; elsewhere the strip holds a Switch menu. */
  const bars = (card) => (
    <>
      {meters.map(({ session, project: owner, background, canBeMain, main }) => (
        <RunningBar
          key={session.id} sessions={state.sessions} several={meters.length > 1}
          project={owner} session={session} now={now} price={price} background={background}
          breakMs={breakMs} campaigns={campaigns}
          elsewhere={!ownedBy(session, device)} card={card} main={main}
          runningOn={relayOn ? relay.runningOn(session.id, now) : null}
          onOpen={(id) => { openProject(id); setShownMeter(session.id); }}
          onMakeMain={canBeMain
            ? () => commit((s) => makeMain(s, session.id, Date.now())) : null}
          // Stop ends the work session, every task in it; where tasks run side
          // by side each strip stops its own, the project page stops them all.
          onStop={() => commit((s) => (meters.filter((m) => m.project.id === owner.id).length > 1
            ? stopSession(s, session.id, Date.now()) : stopWorkSession(s, session.id, Date.now())))}
          onSwitch={(taskId) => switchMeter(session.id, taskId)}
          onOther={() => setSwitchPick({ fromId: session.id })}
        />
      ))}
    </>
  );

  const look = lookById(lookId);
  /**
   * Everything a style needs to draw the app, the same for every style: the
   * data, the way about, and each working screen ready to place. A style
   * arranges these (see looks/); it never re-implements what they do.
   */
  const ui = {
    // Which screen is showing: a new one is drawn afresh, so it comes in (motion.js).
    screenKey: project ? `project:${project.id}` : tab,
    state, projects, project, tab, setTab, now, pay, paidTasks, goals, goalCtx, price, meters, theme,
    // Bonus campaigns, live, and what can be done to them (app/campaignActions.js).
    campaigns, campaignActions: campaignActs,
    // A rate boost running now: the Bonuses tab wears a gold dot (LiveDot.jsx).
    boostLive: boostRunning(campaigns, now),
    device, relay, relayOn, commit, flash, stateRef, blocksStart, endsAt, fx, fxOn,
    openProject, openSettings, showSession, setOpenProjectId, setFocusSession, setShownMeter,
    closeProject: () => { setOpenProjectId(null); setFocusSession(null); },
    // A running meter's work-session time, for a style's own clock.
    sessionMs: (session) => (isIdle(session) ? elapsedMs(session, now) : workSession(state.sessions, session, now, breakMs).ms),
    // The Tasks tab's moves: hand in, answer, reopen, across projects.
    moveTasks: boardActions({ commit, flash, stateRef }).onMoveTasks,
    runningBars: bars(false),
    /** The same strips as the big card on Today: with the Switch row in full. */
    runningCards: bars(true),
    switchMeter,
    notices: (
      <>
        {switchPick && (
          <SwitchPrompt
            key={switchPick.fromId} state={state} fromId={switchPick.fromId} now={now}
            onSwitch={(pick) => { switchMeter(switchPick.fromId, pick); setSwitchPick(null); }}
            onCancel={() => setSwitchPick(null)}
          />
        )}
        {/* An update is told about once, on whichever device opens first after
            it: the mark that it was read follows the ledger. */}
        <WhatsNew releases={newsOpen ? RELEASES.filter((r) => r.version === VERSION) : news}
                  onClose={() => {
                    setNewsOpen(false);
                    if (news.length) commit((s) => setPref(s, "newsSeen", VERSION, Date.now()));
                  }} />

        {/* First, because it is about the ledger itself. Opening empty without
            a word is how the original used to get saved over: nothing looked
            wrong until the first change had already replaced it. */}
        {unreadable && (
          <UnreadableBanner
            unreadable={unreadable} store={store} downloadUnreadable={downloadUnreadable}
            setUnreadable={setUnreadable} setOpenProjectId={setOpenProjectId}
            setFocusSession={setFocusSession} setTab={setTab}
          />
        )}

        {store.volatile && (
          <VolatileNotice />
        )}

        {/* Not while the store is holding for an unreadable ledger: the banner
            above already says nothing is saved, and why, and how to end it. */}
        {saveFailed && !(unreadable && store.held) && (
          <SaveFailedNotice />
        )}

        {recovering && (
          <RecoveryPrompt
            recovering={recovering} now={now} state={state} projects={projects} commit={commit}
            onAnswered={() => setRecoveryIds((ids) => ids.filter((id) => id !== recovering.id))}
          />
        )}

        {conflict && !recovering && (
          <AlreadyRunning setConflict={setConflict} />
        )}

        {/* Only a merge can produce this: the app refuses to CREATE overlapping
            time, so it means the meter ran on two devices at once. Nothing else
            about the ledger looks wrong — the hours simply read high. */}
        {merged?.overlaps?.length > 0 && (
          <Notice title="Some time is counted twice">
            The meter ran in two places at once, so these hours are in the ledger twice.
            Open each side and correct or delete whichever is wrong.
            {/* Naming them is the whole value of the warning. "Two sessions
                overlap" leaves the reader to find two records out of hundreds
                by matching timestamps by eye, which is the work the app just
                did and then threw away. */}
            {merged.overlaps.map((clash) => (
              <span className="twice" key={`${clash.a}-${clash.b}`}>
                <strong>{formatShortDuration(clash.ms)}</strong> twice,
                {" "}from {clockTime(clash.at)} on {dayShort(clash.at)}:{" "}
                <SessionLink id={clash.a} state={state} projects={projects} onShow={showSession} />
                {" and "}
                <SessionLink id={clash.b} state={state} projects={projects} onShow={showSession} />
              </span>
            ))}
            {" "}
            <button className="linkish" onClick={() => setMerged(null)}>Dismiss</button>
          </Notice>
        )}

        {/* A payday has passed and nobody has said what came. The oldest first,
            and the next when it is answered. Not while the one-time
            question (in Payments) about every past payday is still waiting, which is the
            kinder way to deal with years of them, and not on a day it was put
            off. On every tab, because money that did not arrive is worth
            knowing about wherever you are. */}
        {ready && payoutsAsked && pay.overdue.length > 0 && laterDay !== dayKey(now) && (
          <PaydayNotice pay={pay} state={state} now={now} answerPayment={answerPayment}
                        setLaterDay={setLaterDay} />
        )}

        {/* Last of the banners, deliberately. A meter left running overnight or
            a second tab overwriting this one need answering now; a missing
            backup is important but not urgent, and putting it above them buries
            the thing the user has to act on. */}
        {ready && backup.stale && (
          <BackupReminder backup={backup} exportBackup={exportBackup} />
        )}
      </>
    ),
    screen: {
      project: () => (
        <ProjectView
          /* Keyed by the project, so opening another one starts a fresh
             page rather than reusing this one. Every form inside it is
             seeded once, from the project it opened on; reused for the
             next project, Settings would show the first project's name and
             rate, and Save would write them onto the second. */
          key={project.id}
          project={project} current={current} now={now} endsAt={endsAt} breakMs={breakMs} paidTasks={paidTasks}
          campaigns={campaigns} campaignActions={campaignActs}
          meter={meter} openMeters={openMeters} onShowMeter={setShownMeter} onSwitch={switchMeter}
          takenTasks={tasksGoing(state.sessions, project.id)}
          takenByOthers={tasksGoing(state.sessions, project.id, current?.id ?? null)}
          sessions={sessionsFor(state, project.id)}
          idleSessions={idleSessionsFor(state, project.id)}
          {...sessionActions({
            commit, flash, stateRef, device, project, current, showMeter: setShownMeter,
          })}
          {...taskActions({ commit, flash, stateRef, project })}
          {...moneyActions({ commit, flash, stateRef, project })}
          {...projectActions({ commit, flash, stateRef, project, setOpenProjectId })}
          {...objectiveActions({ commit, flash, project })}
          focusSession={focusSession}
          objectives={objectivesFor(state, project.id)}
          today={dayKey(now)}
          projects={projects}
          earnings={earningsFor(state, project.id)}
          defaultEarningsSort={prefOf(state, "earningsSort")}
          defaultSessionsSort={prefOf(state, "sessionsSort")}
          /* As stored, so a zone this browser does not know is shown and
             saved back rather than quietly dropped. */
          payPeriod={storedPeriodFor(state, project)}
          /* Every client's schedule, so Settings can say when a company
             typed into it already has one that saving would replace. */
          companies={state.companies ?? []}
          onOpenSettings={openSettings}
          onOpenCampaigns={openCampaigns}
        />
      ),
      today: () => (
        <TodayView
          projects={projects} campaigns={campaigns}
          sessions={liveSessions(state.sessions)}
          earnings={liveEarnings(state)}
          now={now} blocksStart={blocksStart}
          goals={goals} goalCtx={goalCtx} goalActions={goalActions({ commit, flash })}
          todos={liveTodos(state)}
          {...todayActions({
            commit, flash, stateRef, projects, device, openProject, showMeter: setShownMeter,
          })}
          onOpen={openProject}
          onShowSession={showSession}
          onOpenCampaigns={openCampaigns}
        />
      ),
      overview: () => (
        <DashboardView
          projects={projects} campaigns={campaigns}
          /* Both kinds: the dashboard reports idle time beside billed, and
             `performanceIn` is what keeps the two apart. */
          sessions={liveSessions(state.sessions)}
          earnings={liveEarnings(state)}
          objectives={liveObjectives(state)}
          goals={goals} goalCtx={goalCtx} endsAt={endsAt}
          /* The synced default, or "last" for this device's own memory. */
          defaultPeriod={prefOf(state, "overviewPeriod")}
          defaultProjectSort={prefOf(state, "byProjectSort")}
          defaultCompanySort={prefOf(state, "byCompanySort")}
          now={now}
          today={dayKey(now)}
          pastUnanswered={!payoutsAsked && pay.overdue.length > 0}
          onOpenPayments={() => setTab("payments")}
          onOpenCampaigns={openCampaigns}
          onOpenProject={openProject}
          onToggleObjective={(id) => commit((s) => toggleObjective(s, id, Date.now()))}
        />
      ),
      campaigns: () => (
        <CampaignsView
          campaigns={campaigns} state={state} projects={projects} price={price} now={now}
          actions={campaignActs} onOpenProject={openProject} onOpenWork={() => setTab("work")}
        />
      ),
      payments: () => (
        <PaymentsView
          ledger={{
            projects: state.projects, sessions: state.sessions, earnings: state.earnings,
            companies: state.companies, payouts: state.payouts, checks: state.checks,
          }}
          pay={pay} now={now} checkActs={checkActs}
          companyRules={state.companies ?? []}
          asked={payoutsAsked}
          onSettleAsk={() => { saveSetting(SETTING.PAYOUTS_ASKED, "1"); setPayoutsAsked(true); }}
          onAnswer={answerPayment}
          onPaid={(rows) => answerPayments(rows, OUTCOME.PAID, undefined,
            rows.length === 1 ? "Marked as paid." : `${rows.length} payments marked as paid.`)}
          onMovePayment={(row, date) => answerPayments([row], OUTCOME.MOVED, date, "Date changed.")}
          onMarkLines={markPaymentLines}
          onChangePayment={changePayment}
        />
      ),
      settings: () => (
        <SettingsTab
          theme={theme}
          overviewPeriod={prefOf(state, "overviewPeriod")}
          onOverviewPeriod={(value) => commit((s) => setPref(s, "overviewPeriod", value, Date.now()))}
          dayEndsAt={endsAt}
          onDayEndsAt={(value) => commit((s) => setPref(s, "dayEndsAt", value, Date.now()))}
          sessionBreakMin={breakMin}
          onSessionBreakMin={(value) => commit((s) => setPref(s, "sessionBreakMin", value, Date.now()))}
          sorts={Object.fromEntries(SORT_PREFS.map((key) => [key, prefOf(state, key)]))}
          onSort={(key, value) => commit((s) => setPref(s, key, value, Date.now()))}
          onTheme={(key) => {
            withViewTransition(() => setTheme(key));
            saveSetting(SETTING.THEME, key === THEME.SYSTEM ? null : key);
          }}
          motion={motion}
          onMotion={(value) => {
            setMotion(value);
            saveSetting(SETTING.MOTION, value === MOTION.FULL ? null : value);
          }}
          looks={LOOKS} look={look.id}
          icon={iconChoice}
          onIcon={(id) => { setIconChoice(id); saveSetting(SETTING.ICON, id); }}
          onLook={(id) => {
            withViewTransition(() => {
              setLookId(id);
              // Each style has tabs of its own; Settings is one every style has,
              // so the switch stays where it was made.
              setOpenProjectId(null);
              setFocusSession(null);
              setTab("settings");
            });
            saveSetting(SETTING.LOOK, id === DEFAULT_LOOK ? null : id);
          }}
          currency={{
            fxOn, onFxOn: (on) => commit((s) => setPref(s, "fxOn", on, Date.now())),
            fx,
            favourites: prefOf(state, "favourites"),
            onFavourites: (list) => commit((s) => setPref(s, "favourites", list, Date.now())),
            displayCurrency: prefOf(state, "displayCurrency"),
            onDisplayCurrency: (code) => commit((s) => setPref(s, "displayCurrency", code, Date.now())),
          }}
          companies={companyList(state)} now={now}
          {...companyActions({ commit, flash, stateRef })}
          backupProps={{
            backup, onExport: exportBackup, onImport: importBackup, onExportCsv: exportCsv,
            restore: restoring && {
              name: restoring.name,
              current: ledgerWords(state),
              incoming: ledgerWords(restoring.state),
            },
            onConfirmRestore: confirmRestore, onCancelRestore: () => setRestoring(null),
          }}
          /* The Sync panel sits with Export and Restore: the three are the
             answers to "where else does this exist". */
          sync={(
            <RelayPanel
              key={intentSeq} relay={relay} intent={intent} onIntentUsed={() => setIntent(null)}
              hasData={projects.length > 0 || liveSessions(state.sessions).length > 0}
            />
          )}
        />
      ),
      /** Work or Life: the project cards of one kind. */
      projects: (scope) => (
        <ProjectsView
          scope={scope} campaigns={campaigns}
          projects={scope === "life" ? offClockProjects(projects) : workProjects(projects)}
          sessions={scope === "life"
            ? liveSessions(state.sessions)
            : liveSessions(state.sessions).filter(isBilled)}
          earnings={liveEarnings(state)}
          objectives={liveObjectives(state)}
          now={now}
          defaultSort={prefOf(state, scope === "life" ? "lifeSort" : "cardsSort")}
          companies={state.companies ?? []}
          onOpen={openProject}
          pay={pay} blocksStart={blocksStart}
          {...projectListActions({ commit, stateRef, device, showMeter: setShownMeter })}
        />
      ),
    },
    foot: (
      <div className="foot print-hide">
        {/* Where the ledger stands with Meter Sync, on every screen rather
            than only the one that configures it. Nothing at all before it is
            set up: there is no state to report, and a permanent "off" is
            furniture. */}
        {relayOn && (
          <RelayPip status={relay.status} onSync={relay.syncNow} onOpenSettings={openSettings} />
        )}
        {/* Which build you are looking at. Three copies of this app can be in
            use at once — browser, phone and desktop — and "it works on mine"
            is not answerable without it. */}
        <p className="version">
          {RELEASES.some((r) => r.version === VERSION) ? (
            <button className="linkish" title="What's new in this version"
                    onClick={() => { setNewsOpen(true); globalThis.scrollTo?.({ top: 0 }); }}>
              Meter v{VERSION}
            </button>
          ) : `Meter v${VERSION}`}
        </p>
      </div>
    ),
    toast: toast && (
      <Toast message={toast.message} action={toast.action}
             onAction={() => { toast.run?.(); setToast(null); }} />
    ),
  };
  const Shell = look.Shell;

  return (
    <CurrencyContext.Provider value={currency}>
    {/* The attribute the palette already keys off: absent means follow the
        system, and "light" is what overrides a system set to dark. */}
    <div className="mtr" data-look={look.id} data-theme={theme === THEME.SYSTEM ? undefined : theme} data-motion={motion}>
      <style>{CSS}</style>
      {look.css && <style>{look.css}</style>}
      {/* After every style's own rules, so the movement sits on top of them. */}
      <style>{MOTION_CSS}</style>
      <IconChoice.Provider value={markIcon}>
        <Shell ui={ui} />
      </IconChoice.Provider>
    </div>
    </CurrencyContext.Provider>
  );
}
