/**
 * The taskbar button's right-click menu (a Windows Jump List) for a running
 * meter: "Switch to <task>" for up to four tasks, and "Stop the timer".
 *
 * A Jump List item cannot call into the running app. It can only start a
 * program with some arguments, so each item here starts Meter again with a
 * flag, and the copy that is already running (main.js, `second-instance`)
 * reads the flag back out of the second copy's command line and hands it to the
 * page. The page decides what to do with it (src/ui/app/useTaskbarMenu.js).
 *
 *   --meter-switch=<sessionId>:<taskId>   move that running meter to that task
 *   --meter-stop=<sessionId>              stop that meter
 *
 * A command line is something any program on the computer can write, so
 * nothing is taken from one without checking it: ids are letters, digits,
 * underscore and hyphen, and nothing else. The page is no more trusted: what
 * it sends is cleaned here before it becomes a menu.
 */

/** A Jump List with more than a handful of lines stops being a shortcut. */
const MAX_SWITCHES = 4;
const MAX_TITLE = 40;

const ID = /^[A-Za-z0-9_-]{1,64}$/;
const SWITCH = /^--meter-switch=([A-Za-z0-9_-]{1,64}):([A-Za-z0-9_-]{1,64})$/;
const STOP = /^--meter-stop=([A-Za-z0-9_-]{1,64})$/;

const isId = (v) => typeof v === "string" && ID.test(v);

/** A task's name as one short line: no control characters, cut with an ellipsis. */
const shortLabel = (label) => {
  const flat = String(label ?? "").replace(/\s+/g, " ").split("").filter((c) => c.charCodeAt(0) >= 32 && c.charCodeAt(0) !== 127).join("").trim();
  if (!flat) return "task";
  return flat.length > MAX_TITLE ? `${flat.slice(0, MAX_TITLE - 1).trimEnd()}…` : flat;
};

/**
 * What the page asked for, cleaned: at most four switches with valid ids, and a
 * stop with a valid id or null. Anything else is dropped, never repaired.
 */
function cleanPayload(input) {
  const raw = input && typeof input === "object" ? input : {};
  const items = [];
  const list = Array.isArray(raw.items) ? raw.items : [];
  for (const item of list) {
    if (items.length >= MAX_SWITCHES) break;
    if (!item || typeof item !== "object") continue;
    if (!isId(item.sessionId) || !isId(item.taskId)) continue;
    items.push({ sessionId: item.sessionId, taskId: item.taskId, label: shortLabel(item.label) });
  }
  return { items, stop: isId(raw.stop) ? raw.stop : null };
}

/**
 * The `app.setUserTasks` entries for a cleaned or uncleaned payload. Empty when
 * there is nothing running, which clears the menu.
 */
function buildTasks(input, exe) {
  const { items, stop } = cleanPayload(input);
  const base = { program: exe, iconPath: exe, iconIndex: 0 };
  const tasks = items.map((i) => ({
    ...base,
    arguments: `--meter-switch=${i.sessionId}:${i.taskId}`,
    title: `Switch to ${i.label}`,
    description: `Move the running meter to ${i.label}`,
  }));
  if (stop) {
    tasks.push({
      ...base,
      arguments: `--meter-stop=${stop}`,
      title: "Stop the timer",
      description: "Stop the running meter",
    });
  }
  return tasks;
}

/**
 * The command a launch carries, from its argument list, or null. The first
 * well-formed flag wins; a malformed one is ignored, not guessed at.
 */
function parseCommand(argv) {
  if (!Array.isArray(argv)) return null;
  for (const arg of argv) {
    if (typeof arg !== "string") continue;
    const sw = SWITCH.exec(arg);
    if (sw) return { type: "switch", sessionId: sw[1], taskId: sw[2] };
    const st = STOP.exec(arg);
    if (st) return { type: "stop", sessionId: st[1] };
  }
  return null;
}

/** Set the taskbar menu. Windows only; nowhere else does anything. */
function applyJumpList(app, input, { platform = process.platform, exe = process.execPath } = {}) {
  if (platform !== "win32") return false;
  try {
    app.setUserTasks(buildTasks(input, exe));
    return true;
  } catch {
    return false; // a taskbar that will not take a menu is not worth a crash
  }
}

module.exports = { MAX_SWITCHES, cleanPayload, buildTasks, parseCommand, applyJumpList };
