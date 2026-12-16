import {
  addManualSession, assignTaskToMany, correctSession, deleteSession, makeMain, overlappingSessions,
  pauseSession, restoreSession, resumeSession, revertCorrection, startSession,
} from "../../domain/sessions.js";
import { acceptsTime, isDone } from "../../domain/projects.js";
import { setSessionsUnpaid } from "../../domain/settle.js";
import { addTask, taskLabel } from "../../domain/tasks.js";
import { closedTaskNote } from "../TaskPrompt.jsx";
import { stopWorkSession } from "../../domain/workSession.js";
import { payFields, resolveTaskPick, uid } from "./shared.js";

/**
 * What the project page does to sessions: start, pause, resume and stop the
 * meter, remove, re-file and correct sittings, add time by hand, and look for
 * overlaps. Called on every render, as the inline handlers were, and handed to
 * the view by spreading, so each view prop is the same function as before.
 */
export function sessionActions({ commit, flash, stateRef, device, project, current, showMeter }) {
  return {
    onMakeMain: () => commit((s) => makeMain(s, current.id, Date.now())),
    // `fresh` starts a session of its own even while another sitting of the
    // project is open (New session), rather than carrying that one's on.
    onStart: (kind, pick, { fresh = false } = {}) => {
      const taskId = resolveTaskPick(project, pick, (st, id, label, pay, note, minMs) =>
        addTask(st, project.id, { id, label, note, minMs, ...payFields(project, pay) }, Date.now()));
      const id = uid();
      commit((s) => startSession(
        taskId.prepare(s), project,
        { now: Date.now(), id, kind, taskId: taskId.id, device, ...(fresh ? { workSession: null } : {}) }));
      // With several going on one project, the page follows the one just started.
      showMeter(id);
    },
    onPause: () => commit((s) => pauseSession(s, current.id, Date.now())),
    onResume: () => commit((s) => resumeSession(s, current.id, Date.now(), device)),
    // Stop and save ends the work session: every task in it (workSession.js).
    onStop: () => commit((s) => stopWorkSession(s, current.id, Date.now())),
    onDeleteSession: (id) => {
      commit((s) => deleteSession(s, id, Date.now()));
      flash("Session removed.", "Undo", () => commit((s) => restoreSession(s, id)));
    },
    onAssign: (sessionIds, pick) => {
      const chosen = resolveTaskPick(project, pick, (st, id, label, pay, note, minMs) =>
        addTask(st, project.id, { id, label, note, minMs, ...payFields(project, pay) }, Date.now()));
      commit((s) => assignTaskToMany(chosen.prepare(s), sessionIds, chosen.id));
    },
    onCorrect: (sessionId, window_) => {
      const snapshot = stateRef.current;
      commit((s) => correctSession(s, sessionId, window_, Date.now()));
      flash("Session corrected.", "Undo", () => commit(() => snapshot));
    },
    /* Time worked for nothing, on a task that is otherwise paid. Undoable,
       since it can reprice a handed-in task's hourly reward. */
    onSetSessionsUnpaid: (sessionIds, unpaid) => {
      const snapshot = stateRef.current;
      commit((s) => setSessionsUnpaid(s, sessionIds, unpaid, Date.now()));
      const n = sessionIds.length;
      flash(`${n} session${n === 1 ? "" : "s"} ${unpaid ? "marked unpaid: the time counts, the money does not" : "paid again"}.`,
            "Undo", () => commit(() => snapshot));
    },
    onRevertCorrection: (sessionId) =>
      commit((s) => revertCorrection(s, sessionId)),
    /* Named, not linked. You meet this warning mid-form, and a link
       that threw the half-typed entry away to show you the clash
       would cost more than it told you — so it says which record it
       is instead, and you decide. */
    findOverlaps: (window_, subject) => overlappingSessions(
      stateRef.current, window_, null, { ...subject, projectId: project.id },
    ).map((s) => {
      const owner = stateRef.current.projects.find((x) => x.id === s.projectId);
      return {
        ...s,
        projectName: owner?.name ?? "a removed project",
        taskName: s.taskId ? taskLabel(owner, s.taskId) : null,
      };
    }),
    /* The domain turns typed-in time away from a project that has
       stopped and from a task already handed in, quietly, by handing
       the ledger back untouched. "Time added." over that would lose
       the hour without a word, so the toast says what really
       happened, and the answer tells the form whether to close. */
    onAddManual: (entry) => {
      const before = stateRef.current;
      const next = addManualSession(before, project, entry, Date.now(), uid());
      if (next === before) {
        const why = !acceptsTime(project)
          ? `This project is ${isDone(project) ? "done" : "on hold"}, so it won't take new time.`
          : closedTaskNote(project, entry.taskId) ?? "A block needs an end after its start.";
        flash(`Nothing was added. ${why}`);
        return false;
      }
      commit(() => next);
      flash("Time added.");
      return true;
    },
  };
}
