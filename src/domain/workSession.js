import { isIdle, liveSessions, sessionCents, stopSession } from "./sessions.js";
import { clockMs, isOpen, isRunning } from "./time.js";

/**
 * A work session: one stretch at the desk on one project, however many tasks
 * it moved between.
 *
 * A sitting is one task's share of it: the record the meter writes, with its
 * own task, rate and money, and the unit every per-task figure adds up. A
 * switch ends one sitting and starts the next, and before this the clock, the
 * session goal and the session's money started again from nothing on every
 * switch, which is the opposite of what juggling tasks wants. So a sitting
 * started while another of the same project is still open (a switch, idle and
 * back, a second task beside the first) carries `workSession`, the id of the
 * sitting the session began with, and every sitting sharing that id is one
 * work session. A sitting with none began its own. Nothing written before
 * this has one, so every old sitting is its own session, as it always was.
 *
 * The session ends when it is stopped (Stop and save stops every sitting in
 * it), and also on a break: a stretch with nothing running, or only idle time,
 * longer than the break the owner set (the `sessionBreakMin` preference, an
 * hour unless changed). The session's figures then count from the end of the
 * last such break, which is worked out from the times already recorded, so
 * changing the setting changes the figures at once and no record is rewritten.
 *
 * Idle time keeps the session going but adds nothing to it: the clock and the
 * money are work only.
 */

export const DEFAULT_BREAK_MIN = 60;
export const BREAK_CHOICES = [15, 30, 45, 60, 90, 120, 180, 240];

/** The id a sitting's work session goes by. */
export const workSessionId = (sitting) => sitting?.workSession ?? sitting?.id ?? null;

/** Every live sitting of the work session `sitting` belongs to. */
export const sittingsOf = (sessions, sitting) => {
  if (!sitting) return [];
  const id = workSessionId(sitting);
  const found = liveSessions(sessions ?? []).filter((s) =>
    s.projectId === sitting.projectId && workSessionId(s) === id);
  // Asked with a list that does not hold the sitting itself: it is still in it.
  return found.some((s) => s.id === sitting.id) || sitting.deletedAt ? found : [...found, sitting];
};

/**
 * When the work session, as it stands at `now`, began: the start of its first
 * stretch of work, or the start of the first one after its last break. A break
 * is a gap longer than `breakMs` between one stretch of work and the next,
 * whether it was spent paused, stopped or idling: idle time keeps a session
 * going only for as long as a pause would.
 */
export const workSessionFrom = (sittings, now, breakMs) => {
  const spans = [];
  for (const s of sittings) {
    if (isIdle(s)) continue;
    for (const g of s.segments ?? []) {
      spans.push({ from: g.startedAt, to: Math.max(g.startedAt, g.endedAt ?? now) });
    }
  }
  if (!spans.length) return null;
  spans.sort((a, b) => a.from - b.from);
  let from = spans[0].from;
  let covered = spans[0].to;
  for (const span of spans.slice(1)) {
    if (span.from - covered > breakMs) from = span.from;
    covered = Math.max(covered, span.to);
  }
  return from;
};

/**
 * What the work session `sitting` is in has come to: its time at work (tasks
 * running side by side counted once), its money, and when it began. `price`
 * values a sitting as everywhere else; `paid` says whether a sitting's money
 * counts at all (a rejected one does not).
 */
export const workSession = (sessions, sitting, now, breakMs, price = (s) => s.rate, paid = () => true) => {
  const sittings = sittingsOf(sessions, sitting);
  const from = workSessionFrom(sittings, now, breakMs);
  if (from === null) return { ms: 0, cents: 0, from: null, sittings };
  const work = sittings.filter((s) => !isIdle(s));
  const ms = clockMs(work, from, Infinity, now);
  const cents = work.reduce((sum, s) => sum + (paid(s) ? sessionCents(s, from, Infinity, now, price) : 0), 0);
  return { ms, cents, from, sittings };
};

/** The break, in milliseconds, from the preference's minutes. */
export const breakMsOf = (minutes) =>
  (Number.isFinite(minutes) && minutes > 0 ? minutes : DEFAULT_BREAK_MIN) * 60_000;

/**
 * Stop and save: every open sitting of the work session closes at `at`, so a
 * session juggling tasks side by side ends as one. Where only one is open this
 * is exactly a stop.
 */
export const stopWorkSession = (state, sittingId, at) => {
  const sitting = liveSessions(state.sessions ?? []).find((s) => s.id === sittingId);
  if (!sitting) return state;
  const open = sittingsOf(state.sessions, sitting).filter(isOpen).map((s) => s.id);
  return open.reduce((s, id) => stopSession(s, id, at), state);
};

/**
 * Close every sitting paused for longer than the break (`breakMs`): a pause
 * that long has ended the session (see above), and a sitting left open for it
 * only sat there as "paused" for hours. Each closes at the moment it was
 * paused, so not a second of the pause is counted, and every device that
 * does this writes the same thing. Running sittings are left alone.
 */
export const endLongPauses = (state, now, breakMs) => {
  let changed = false;
  const sessions = (state.sessions ?? []).map((s) => {
    if (s.deletedAt || !isOpen(s) || isRunning(s)) return s;
    const last = (s.segments ?? []).at(-1);
    const pausedAt = last?.endedAt;
    if (!Number.isFinite(pausedAt) || now - pausedAt <= breakMs) return s;
    changed = true;
    return { ...s, closedAt: pausedAt };
  });
  return changed ? { ...state, sessions } : state;
};
