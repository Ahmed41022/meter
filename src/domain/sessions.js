import { isOpen, isRunning, lastActivityAt, overlapMs } from "./time.js";
import { acceptsTime } from "./projects.js";
import { allowsParallel, displacedBy, mayOverlap } from "./concurrency.js";
import { PAY, paysOnAcceptance } from "./earnings.js";
import { takesTimeIn } from "./taskState.js";
import { earningsCents } from "./money.js";

/**
 * A session is either billable work or time at the desk that wasn't worked.
 * Both use the same state machine — segments, pause/resume, rate snapshot,
 * crash recovery — they differ only in which total they land in.
 */
export const KIND = { BILLED: "billed", IDLE: "idle" };

/** Sessions written before idle tracking existed have no `kind`. That absence
 *  is unambiguous, so it reads as billed rather than needing a schema bump. */
export const kindOf = (session) => session.kind ?? KIND.BILLED;
export const isBilled = (session) => kindOf(session) === KIND.BILLED;
export const isIdle = (session) => kindOf(session) === KIND.IDLE;

/** A session's milliseconds inside [from, to). */
const msIn = (session, from, to, now) =>
  (session.segments || []).reduce((total, s) => total + overlapMs(s, from, to, now), 0);

/**
 * What a session's time inside [from, to) came to, in cents.
 *
 * The rate is `rateOf(session)`, as everywhere. Where the session's task has
 * run past a time limit, `rateOf.limit` says from when (see `pricer` in
 * terms.js), and the time after that moment pays its share of the rate
 * instead. A plain `rateOf` has no `.limit`, and then this is rate × time.
 */
export const sessionCents = (session, from, to, now, rateOf = (s) => s.rate) => {
  const rate = rateOf(session);
  const limit = rateOf.limit?.(session);
  // What a rate boost adds for the time inside its window (campaigns.js).
  const boost = rateOf.boostCents?.(session, from, to, now, limit ?? null) ?? 0;
  if (!limit) return earningsCents(rate, msIn(session, from, to, now)) + boost;
  const full = msIn(session, from, Math.min(to, limit.at), now);
  const over = msIn(session, Math.max(from, limit.at), to, now);
  return earningsCents(rate, full) + earningsCents(rate * limit.factor, over) + boost;
};

/** How much of a session's time inside [from, to) was over its task's limit. */
export const overLimitMs = (session, from, to, now, rateOf) => {
  const limit = rateOf?.limit?.(session);
  return limit ? msIn(session, Math.max(from, limit.at), to, now) : 0;
};

/**
 * Whether this copy of the app is the one running the meter.
 *
 * A session records which device opened it, because a meter running on your
 * laptop and a meter that crashed look identical from your phone: both are a
 * session whose heartbeat stopped arriving. Only the device that started it
 * can tell the difference, and only it should write proof of life.
 *
 * Absent `device` means a session written before devices were told apart, and
 * reads as THIS one — the behaviour every such session already had. Passing no
 * device at all means the caller has only one, which is true of the whole
 * domain layer and of every test that does not care.
 */
export const ownedBy = (session, device) =>
  device == null || (session.device ?? device) === device;

/** Every session with those that may not run beside `next` closed at `at`. The
 *  project is passed in because a start is handed one. */
const closeDisplaced = (state, next, project, at) => {
  const known = (state.projects ?? []).filter((p) => p.id !== project?.id);
  const gone = new Set(
    displacedBy(state.sessions, project ? [...known, project] : known, next).map((s) => s.id));
  return state.sessions.map((s) =>
    (gone.has(s.id) ? { ...closeOpenSegments(s, at), closedAt: at } : s));
};

/**
 * Pure state transitions. Every one takes (state, ..., now) and returns a new
 * state. No Date.now(), no random IDs, no storage — so every rule below can be
 * asserted in a test without mocking the clock.
 */

const mapSessions = (state, fn) => ({ ...state, sessions: state.sessions.map(fn) });

const closeOpenSegments = (session, at) => ({
  ...session,
  segments: session.segments.map((s) =>
    s.endedAt == null ? { ...s, endedAt: Math.max(s.startedAt, at) } : s
  ),
});

export const liveSessions = (sessions) => sessions.filter((s) => !s.deletedAt);

/** Every live session on a project, both kinds. For the ledger. */
export const allSessionsFor = (state, projectId) =>
  liveSessions(state.sessions).filter((s) => s.projectId === projectId);

/**
 * Billable sessions only — this is deliberately the DEFAULT accessor.
 * If a caller forgets to think about kind, it under-reports idle time
 * (harmless) instead of inflating earnings (the expensive failure).
 * Idle time must always be asked for by name.
 */
export const sessionsFor = (state, projectId) =>
  allSessionsFor(state, projectId).filter(isBilled);

export const idleSessionsFor = (state, projectId) =>
  allSessionsFor(state, projectId).filter(isIdle);

/** The session the user hasn't stopped yet, of either kind. */
export const currentSession = (state, projectId) =>
  allSessionsFor(state, projectId)
    .filter(isOpen)
    .sort((a, b) => b.createdAt - a.createdAt)[0] || null;

/** Share of desk time that was billable, 0..1. Null when nothing is recorded,
 *  because 0% and "no data" mean very different things. */
export const utilisation = (billedMs, idleMs) => {
  const total = billedMs + idleMs;
  return total > 0 ? billedMs / total : null;
};

/**
 * Starting a session closes every open session that may not run beside it,
 * on any project, of either kind. Among ordinary work that is all of them: one
 * person cannot be billing two projects at once, and cannot be working and
 * idle at once. Life activities, and projects that allow parallel tasks, run
 * beside it; concurrency.js holds the rule.
 *
 * The rate is SNAPSHOT here. Later edits to the project rate must never reach
 * a session already recorded, and idle time is valued at the rate that was
 * current when it happened. The task is a reference, not a copy, so renaming
 * a task updates every session that points at it.
 */
export const startSession = (state, project, { now, id, kind = KIND.BILLED, taskId = null, device = null, workSession }) => {
  /**
   * A paused or finished project takes no new time, and the rule lives here
   * rather than only in the button that hides.
   *
   * Starting a meter is the one action that CLOSES whatever else is open, so a
   * start that should not have happened does not merely add a bad session — it
   * stops a good one. Returning the state untouched makes that unreachable
   * however the call got here.
   */
  if (!acceptsTime(project)) return state;
  /**
   * A submitted task takes no more hours, ever. The platform priced what it
   * received, so minutes added afterwards are minutes nobody is paying for —
   * and worse, they would silently change what the acceptance reward should
   * have been on work already handed in.
   */
  if (!takesTimeIn(project, taskId)) return state;

  /**
   * Which work session this sitting belongs to (workSession.js). Given by a
   * switch, which has already closed the sitting it leaves; otherwise, a start
   * while another sitting of this project is still open (idle and back, a task
   * beside another) carries on that one's session. Read before anything is
   * closed. A start with nothing open begins a session of its own.
   */
  const joins = workSession !== undefined ? workSession : (() => {
    const open = liveSessions(state.sessions ?? [])
      .filter((s) => s.projectId === project.id && isOpen(s))
      .sort((a, b) => b.createdAt - a.createdAt)[0];
    return open ? (open.workSession ?? open.id) : null;
  })();
  const closed = closeDisplaced(state, { id, projectId: project.id, kind, taskId }, project, now);
  return {
    ...state,
    sessions: [
      ...closed,
      {
        id,
        projectId: project.id,
        kind,
        taskId,
        rate: project.currentRate,
        currency: project.currency,
        createdAt: now,
        segments: [{ startedAt: now, endedAt: null, lastTick: now }],
        closedAt: null,
        deletedAt: null,
        ...(joins ? { workSession: joins } : {}),
        // Which device is holding the meter. Omitted where the caller has only
        // one, so nothing written before this existed changed meaning.
        ...(device ? { device } : {}),
        // Whether it was allowed to run beside other work, as of now: see
        // `mayOverlap`.
        ...(allowsParallel(project) && kind !== KIND.IDLE ? { parallel: true } : {}),
        // Where the work is only worth something once someone accepts it, that
        // is true from the moment the meter starts. Marking it afterwards would
        // mean every figure counted the money first and corrected later.
        ...(paysOnAcceptance(project) ? { status: PAY.PENDING } : {}),
      },
    ],
  };
};

/**
 * Time you worked but didn't time, entered after the fact.
 *
 * This is the one way a session comes into being without the meter, so it is
 * marked `manual` rather than passed off as something the clock watched. The
 * whole app rests on being able to see what was actually recorded, and a block
 * you typed in is a different kind of evidence from one it measured.
 *
 * Unlike `startSession` it does NOT close whatever is open: this is a closed
 * block of the past, and stopping a meter that is running now because you
 * logged Tuesday afternoon would be absurd.
 *
 * The rate is the project's CURRENT one, because no rate history exists to ask
 * — if the work was priced differently, a task rate can still correct it.
 */
export const addManualSession = (
  state, project, { startedAt, endedAt, kind = KIND.BILLED, taskId = null }, now, id
) => {
  // Typed-in time is still new time: a project that stopped taking it stopped
  // taking it by every route, not just the one with a Start button. The same
  // goes for a task that has been handed in.
  if (!acceptsTime(project)) return state;
  if (!takesTimeIn(project, taskId)) return state;
  const start = Math.min(startedAt, endedAt);
  const end = Math.max(startedAt, endedAt);
  if (!(end > start)) return state; // a zero-length block records nothing
  return {
    ...state,
    sessions: [
      ...state.sessions,
      {
        id,
        projectId: project.id,
        kind,
        taskId,
        rate: project.currentRate,
        currency: project.currency,
        createdAt: now,
        segments: [{ startedAt: start, endedAt: end }],
        closedAt: end,
        deletedAt: null,
        manual: true,
        ...(allowsParallel(project) && kind !== KIND.IDLE ? { parallel: true } : {}),
        ...(paysOnAcceptance(project) ? { status: PAY.PENDING } : {}),
      },
    ],
  };
};

/** Sessions written by the meter have no flag, and absent reads as measured. */
export const wasManual = (session) => session.manual === true;

/**
 * Live sessions whose time collides with a window, on ANY project.
 *
 * One person cannot be in two places at once, which is why starting a session
 * closes every other open one. A block typed in after the fact can break that
 * rule in a way the timer never could — two overlapping records double-count
 * the same wall-clock hour and quietly inflate both the total and the money.
 * Callers surface these rather than silently accepting them.
 *
 * `subject` is the record the window is for (project, task, kind). Given, the
 * records it may honestly run beside are left out: see `mayOverlap`.
 */
export const overlappingSessions = (state, { startedAt, endedAt }, excludeId = null, subject = null) => {
  const start = Math.min(startedAt, endedAt);
  const end = Math.max(startedAt, endedAt);
  return liveSessions(state.sessions).filter(
    (s) => s.id !== excludeId
      && !(subject && mayOverlap(subject, s, state.projects))
      && (s.segments || []).some((g) => overlapMs(g, start, end, end) > 0)
  );
};

/** Pause ends the current segment but leaves the session open. */
export const pauseSession = (state, id, now) =>
  mapSessions(state, (s) => (s.id === id && isRunning(s) ? closeOpenSegments(s, now) : s));

/**
 * Resume appends a new segment rather than reopening the old one, so the gap
 * is preserved and never billed.
 *
 * It also takes the meter over. Resuming on your phone a session you paused on
 * your laptop makes the phone the device that is running it, and the one whose
 * heartbeat means anything.
 *
 * And like a start it closes whatever may not run beside it. Open sessions are
 * normally all allowed together, but a project can stop allowing parallel
 * tasks, or come back on the clock, while one of them sits paused.
 */
export const resumeSession = (state, id, now, device = null) => {
  const session = state.sessions.find((s) => s.id === id);
  if (!session || session.deletedAt || !isOpen(session) || isRunning(session)) return state;
  const project = (state.projects ?? []).find((p) => p.id === session.projectId) ?? null;
  const sessions = closeDisplaced(state, session, project, now);
  return mapSessions({ ...state, sessions }, (s) =>
    s.id === id
      ? {
        ...s,
        ...(device ? { device } : {}),
        segments: [...s.segments, { startedAt: now, endedAt: null, lastTick: now }],
      }
      : s
  );
};

/** Says which of the tasks running side by side is the one being worked; the
 *  others are in the background. Only a label: no time or money moves. */
export const makeMain = (state, id, now) =>
  mapSessions(state, (s) => (s.id === id && !s.deletedAt && isRunning(s) ? { ...s, mainAt: now } : s));

/** Stop closes the segment AND the session. */
export const stopSession = (state, id, at) =>
  mapSessions(state, (s) =>
    s.id === id ? { ...closeOpenSegments(s, at), closedAt: at } : s
  );

/** Crash recovery: bill only up to the last heartbeat, not the whole gap. */
export const recoverSession = (state, id) => {
  const session = state.sessions.find((s) => s.id === id);
  if (!session) return state;
  return stopSession(state, id, lastActivityAt(session));
};

/** Soft delete. Hard-deleting financial records with no undo is a decision
 *  you regret exactly once. */
export const deleteSession = (state, id, now) =>
  mapSessions(state, (s) => (s.id === id ? { ...s, deletedAt: now } : s));

export const restoreSession = (state, id) =>
  mapSessions(state, (s) => (s.id === id ? { ...s, deletedAt: null } : s));

/**
 * Periodic proof-of-life written into the open segment.
 *
 * Only for meters this device is actually running. Ticking a session that
 * another device opened would be this copy vouching for a machine it cannot
 * see, and the vouching is the whole point: crash recovery closes a session at
 * its last tick, so a fake one bills hours nobody worked.
 */
export const heartbeat = (state, now, device = null) =>
  mapSessions(state, (s) =>
    !s.deletedAt && isRunning(s) && ownedBy(s, device)
      ? { ...s, segments: s.segments.map((g) => (g.endedAt == null ? { ...g, lastTick: now } : g)) }
      : s
  );

/**
 * Re-file sessions under a different task — open or closed, one or many.
 *
 * This is the one field a finished session will let you change, and the
 * distinction is deliberate: `segments` and `rate` are the audit trail, so
 * editing them would falsify what you actually worked and earned. `taskId` is
 * a label on that record. Moving it changes which bucket the same hours report
 * under, not the hours themselves. Immutability protects the measurement, not
 * the filing.
 *
 * The one place it will not file time is a task that takes no more. Moving an
 * hour onto work already handed in changes what was handed in, exactly as
 * starting a meter on it would, and the money does not follow the move: a
 * paid session filed under a rejected task would stay paid, and the rejected
 * task would read as having earned it. So the rule that guards `startSession`
 * guards this too, asked of each session's own project.
 *
 * Nor will it put a running meter on a task that already has one: the two
 * would bill the same work for the same minutes.
 */
export const assignTaskToMany = (state, sessionIds, taskId) => {
  const ids = new Set(sessionIds);
  const going = new Map(liveSessions(state.sessions)
    .filter((s) => isRunning(s) && (s.taskId ?? null) === (taskId ?? null))
    .map((s) => [s.projectId, s.id]));
  return mapSessions(state, (s) => {
    if (!ids.has(s.id) || s.deletedAt) return s;
    const project = (state.projects ?? []).find((p) => p.id === s.projectId);
    if (!takesTimeIn(project, taskId)) return s;
    if (isRunning(s)) {
      const holder = going.get(s.projectId) ?? s.id;
      if (holder !== s.id) return s;
      going.set(s.projectId, s.id);
    }
    return { ...s, taskId };
  });
};

export const assignTask = (state, sessionId, taskId) =>
  assignTaskToMany(state, [sessionId], taskId);

/**
 * Correct a finished session's start and end.
 *
 * Immutability was there to stop a record drifting by accident, but a session
 * you forgot to stop is already wrong, and a wrong number you cannot fix is
 * worse than one you can. What deserves protecting is not that the figure
 * never moves — it's that you can always see what the meter actually recorded.
 * So a correction keeps the original segments alongside the new ones rather
 * than overwriting them, and only the FIRST correction captures it: edit twice
 * and `original` still holds what was measured, not your previous guess.
 *
 * Pause structure is preserved rather than collapsed. Collapsing a session
 * with a four-hour break into one start→end block would silently bill the
 * break, which is the exact failure this app is built to avoid.
 */
export const correctSession = (state, sessionId, { startedAt, endedAt }, now) =>
  mapSessions(state, (s) => {
    if (s.id !== sessionId || s.deletedAt || isOpen(s)) return s;
    const end = Math.max(startedAt, endedAt);
    return {
      ...s,
      segments: correctedSegments(s, startedAt, endedAt),
      closedAt: end,
      original: s.original ?? { segments: s.segments, closedAt: s.closedAt, correctedAt: now },
    };
  });

/**
 * When the work in a finished session ended: the end of its last block.
 *
 * Not `closedAt`. A session paused and then closed later — by Stop pressed
 * after the break, or by starting another meter while it sat paused — closes
 * at that later moment, but nobody worked the pause. An editor that offered
 * `closedAt` as the end and saved it back stretched the last block across the
 * whole break and billed it.
 */
export const workEndedAt = (session) => {
  const ends = (session.segments ?? []).map((g) => g.endedAt).filter(Number.isFinite);
  return ends.length ? Math.max(...ends) : (session.closedAt ?? startedAtOf(session));
};

const startedAtOf = (session) => session.segments?.[0]?.startedAt ?? session.createdAt;

/**
 * The blocks a session would have with a new start and end, pauses kept. The
 * first block moves to the new start and the last to the new end; a block the
 * new span leaves out is dropped, and one it cuts is trimmed. Shared by the
 * editor's preview and the save, so what is shown is what is stored.
 */
export const correctedSegments = (session, startedAt, endedAt) => {
  const start = Math.min(startedAt, endedAt);
  const end = Math.max(startedAt, endedAt);
  const ordered = [...(session.segments ?? [])].sort((a, b) => a.startedAt - b.startedAt);
  const rebuilt = ordered
    .map((seg, i) => ({
      ...seg,
      startedAt: i === 0 ? start : Math.max(seg.startedAt, start),
      endedAt: i === ordered.length - 1 ? end : Math.min(seg.endedAt ?? end, end),
    }))
    .filter((seg) => seg.endedAt > seg.startedAt);
  return rebuilt.length ? rebuilt : [{ startedAt: start, endedAt: end }];
};

export const wasCorrected = (session) => !!session.original;

/** Put back exactly what the meter recorded. */
export const revertCorrection = (state, sessionId) =>
  mapSessions(state, (s) => {
    if (s.id !== sessionId || !s.original) return s;
    const { original, ...rest } = s; // destructured to drop the key entirely
    return { ...rest, segments: original.segments, closedAt: original.closedAt };
  });
