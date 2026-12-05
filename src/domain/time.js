/**
 * Time is always DERIVED from stored timestamps, never accumulated by a ticker.
 * Every function takes `now` as an argument rather than calling Date.now()
 * internally — that is what makes this layer deterministic and testable.
 */

/** Duration of one segment. Clamped at 0 so a backwards clock jump (NTP
 *  correction, manual clock change) can never subtract billable time. */
export const segmentMs = (segment, now) =>
  Math.max(0, (segment.endedAt ?? now) - segment.startedAt);

/** Milliseconds of a segment that fall inside [from, to).
 *
 *  Clamped at 0, which covers no overlap at all and a backwards clock jump
 *  alike. Lives here rather than in either caller because both the reporting
 *  layer and the one-meter-at-a-time rule need it, and time.js is what they
 *  can both import without a cycle. */
export const overlapMs = (segment, from, to, now) => {
  const start = segment.startedAt;
  const end = segment.endedAt ?? now;
  return Math.max(0, Math.min(end, to) - Math.max(start, from));
};

/**
 * The stretches of [from, to) that any of these sessions ran in, in order and
 * merged, so a minute two meters shared is in them once.
 *
 * Parallel tasks each keep their own clock, and what each one is paid goes by
 * it. Hours are another question: ten tasks running through an eight-hour day
 * were eight hours of the day, not eighty. Every figure of hours worked asks
 * here, and every figure of money still adds each session's own.
 */
export const spansIn = (sessions, from, to, now) => {
  const parts = [];
  for (const session of sessions) {
    for (const s of session.segments || []) {
      const start = Math.max(s.startedAt, from);
      const end = Math.min(s.endedAt ?? now, to);
      if (end > start) parts.push([start, end]);
    }
  }
  parts.sort((a, b) => a[0] - b[0]);
  const merged = [];
  for (const [start, end] of parts) {
    const last = merged[merged.length - 1];
    if (last && start <= last[1]) last[1] = Math.max(last[1], end);
    else merged.push([start, end]);
  }
  return merged;
};

/** How long those stretches come to. */
export const spansMs = (spans) => spans.reduce((total, [start, end]) => total + end - start, 0);

/** The time on the clock these sessions took up in [from, to): their hours,
 *  with what they shared counted once. */
export const clockMs = (sessions, from, to, now) =>
  spansMs(spansIn(sessions, from, to, now));

export const elapsedMs = (session, now) =>
  (session.segments || []).reduce((total, s) => total + segmentMs(s, now), 0);

/** The segment currently accruing time, if any. */
export const openSegment = (session) =>
  (session.segments || []).find((s) => s.endedAt == null);

/** Running = actively accruing. */
export const isRunning = (session) => !!openSegment(session);

/** Open = the user hasn't pressed Stop. A paused session is open, not running. */
export const isOpen = (session) => !session.closedAt;

export const startedAt = (session) =>
  session.segments?.[0]?.startedAt ?? session.createdAt;

/** Last moment we have evidence the session was alive. Crash recovery uses
 *  this to close a lost session at the right time instead of billing the gap. */
export const lastActivityAt = (session) => {
  const open = openSegment(session);
  if (open) return open.lastTick ?? open.startedAt;
  const ends = (session.segments || []).map((s) => s.endedAt).filter(Boolean);
  return ends.length ? Math.max(...ends) : session.createdAt;
};

/** Claims to be running but stopped checking in — the tab died. */
export const isStale = (session, now, thresholdMs) =>
  isRunning(session) && now - lastActivityAt(session) > thresholdMs;
