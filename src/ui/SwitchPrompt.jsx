import { liveSessions } from "../domain/sessions.js";
import { liveProjects, isOffClock } from "../domain/projects.js";
import { isOpen } from "../domain/time.js";
import { switchTargets } from "../domain/switchTask.js";
import TaskPrompt from "./TaskPrompt.jsx";
import { wordsFor } from "./words.js";

/**
 * The full task picker for a running meter, opened from "Other…" on the bar or
 * the Now card. Choosing switches, it does not re-file; a new task can be made
 * on the way. Shows nothing once the meter is no longer open.
 */
export default function SwitchPrompt({ state, fromId, now, onSwitch, onCancel }) {
  const session = liveSessions(state.sessions ?? []).find((s) => s.id === fromId);
  const project = session && isOpen(session)
    ? liveProjects(state.projects).find((p) => p.id === session.projectId) : null;
  if (!project) return null;
  const w = wordsFor(isOffClock(project));
  const first = switchTargets(state, project, session.taskId ?? null, now)[0];
  return (
    <div className="swprompt">
      <div className="swprompt-title">Switch {project.name} to another {w.task}</div>
      <TaskPrompt
        project={project} words={w} initialTaskId={first?.id ?? null} confirmLabel="Switch"
        onCancel={onCancel} onConfirm={onSwitch}
      />
    </div>
  );
}
