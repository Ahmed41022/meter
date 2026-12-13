import { answerTasks, reopenTasks, submitTasks } from "../../domain/settle.js";
import { TASK } from "../../domain/taskState.js";
import { isRunning, lastActivityAt } from "../../domain/time.js";
import { uid } from "./shared.js";

/** What each move is called in the toast, once done. */
const DONE = { submit: "handed in", accept: "accepted", reject: "rejected", reopen: "reopened" };

/**
 * When the last sitting on one task ended, as of `at`: a sitting still running
 * ends when the task is handed in, because handing it in stops it. Null where
 * the task has none.
 */
export const lastSittingOn = (sessions, projectId, taskId, at) => (sessions ?? [])
  .filter((s) => !s.deletedAt && s.projectId === projectId && s.taskId === taskId)
  .reduce((latest, s) => Math.max(latest, isRunning(s) ? at : (lastActivityAt(s) ?? 0)), 0) || null;

/**
 * What the Tasks tab does to tasks: hand them in, answer them and reopen them,
 * across every project at once, as the project page does to one project's.
 *
 * `picks` are `{ projectId, taskId }`. `at` is a time typed in, or null for the
 * defaults the project page uses: handing in records when each task's own last
 * sitting ended, an answer the minute it is given. One toast and one Undo for
 * the lot, whatever projects they are in.
 */
export function boardActions({ commit, flash, stateRef }) {
  return {
    onMoveTasks: (picks, move, at = null) => {
      if (!picks?.length || !DONE[move]) return;
      const snapshot = stateRef.current;
      const now = Date.now();
      const byProject = new Map();
      for (const { projectId, taskId } of picks) {
        byProject.set(projectId, [...(byProject.get(projectId) ?? []), taskId]);
      }
      commit((s) => {
        let next = s;
        const live = (id) => next.projects.find((p) => p.id === id);
        for (const [projectId, taskIds] of byProject) {
          if (!live(projectId)) continue;
          if (move === "submit") {
            // One at a time, so each is dated from its own last sitting.
            for (const taskId of taskIds) {
              const when = at ?? lastSittingOn(next.sessions, projectId, taskId, now) ?? now;
              next = submitTasks(next, live(projectId), [taskId], now, uid, when);
            }
          } else if (move === "reopen") {
            next = reopenTasks(next, live(projectId), taskIds, now);
          } else {
            next = answerTasks(next, live(projectId), taskIds,
                               move === "accept" ? TASK.ACCEPTED : TASK.CANCELLED, at ?? now, uid);
          }
        }
        return next;
      });
      const n = picks.length;
      flash(`${n} task${n === 1 ? "" : "s"} ${DONE[move]}.`, "Undo", () => commit(() => snapshot));
    },
  };
}
