import { useEffect, useRef } from "react";
import { runningMeters } from "../../domain/concurrency.js";
import { liveProjects } from "../../domain/projects.js";
import { switchTargets } from "../../domain/switchTask.js";

/** What typing looks like: a key meant for a box is not a shortcut. */
const typing = (el) => {
  if (!el || el.nodeType !== 1) return false;
  const tag = el.tagName;
  if (tag === "INPUT" || tag === "TEXTAREA" || tag === "SELECT") return true;
  if (el.isContentEditable) return true;
  const editable = el.closest?.("[contenteditable]")?.getAttribute("contenteditable");
  return editable !== null && editable !== undefined && editable !== "false";
};

/** 1 to 4 for Alt+1 to Alt+4, by the physical key so a layout where Alt+digit
 *  types another character still counts; null for anything else. */
export const switchSlot = (e) => {
  if (!e.altKey || e.ctrlKey || e.metaKey || e.shiftKey) return null;
  const m = /^(?:Digit|Numpad)([1-4])$/.exec(e.code ?? "") ?? /^([1-4])$/.exec(e.key ?? "");
  return m ? Number(m[1]) : null;
};

/**
 * Alt+1 to Alt+4 switch the main running meter (the one the Now card leads
 * with) to the first to fourth task `switchTargets` offers, so Alt+1 is back to
 * the task just left. Read from the ledger at the moment of the key, not from
 * a render, and ignored while typing.
 */
export function useSwitchShortcuts({ stateRef, switchMeter }) {
  const act = useRef(switchMeter);
  act.current = switchMeter;
  useEffect(() => {
    const onKey = (e) => {
      const slot = switchSlot(e);
      if (!slot || e.defaultPrevented || e.repeat || typing(e.target)) return;
      const state = stateRef.current;
      const main = runningMeters(state.sessions ?? [], liveProjects(state.projects))[0];
      if (!main) return;
      const target = switchTargets(state, main.project, main.session.taskId ?? null, Date.now())[slot - 1];
      if (!target) return;
      e.preventDefault();
      act.current(main.session.id, target.id);
    };
    globalThis.addEventListener?.("keydown", onKey);
    return () => globalThis.removeEventListener?.("keydown", onKey);
  }, [stateRef]);
}
