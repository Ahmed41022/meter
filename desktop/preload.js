/**
 * The things the page can ask of the window: the title bar's colours, so the
 * bar matches the theme the app is showing (src/ui/app/useShellTheme.js), the
 * icon picked in Settings (src/ui/appIcon.js), as a PNG, and the taskbar
 * button's menu (src/ui/app/useTaskbarMenu.js): the page sends the tasks to
 * offer, and hears which one was picked.
 * Nothing else crosses: no Node, no file system, no other message.
 */
const { contextBridge, ipcRenderer } = require("electron");

let listeners = 0;

contextBridge.exposeInMainWorld("meterShell", {
  setTitleBar: ({ color, symbol } = {}) => ipcRenderer.send("meter:title-bar", { color, symbol }),
  setIcon: (png) => ipcRenderer.send("meter:icon", String(png ?? "")),
  // { items: [{ sessionId, taskId, label }], stop, pause, resume: sessionId |
  // null, resumeLabel, starts: [{ projectId, taskId, label }] }; main.js
  // checks it again, so only plain strings are passed along.
  setJumpList: (payload) => {
    const p = payload && typeof payload === "object" ? payload : {};
    const items = (Array.isArray(p.items) ? p.items : []).slice(0, 4).map((i) => ({
      sessionId: String(i?.sessionId ?? ""), taskId: String(i?.taskId ?? ""), label: String(i?.label ?? ""),
    }));
    const id = (v) => (v == null ? null : String(v));
    const starts = (Array.isArray(p.starts) ? p.starts : []).slice(0, 3).map((i) => ({
      projectId: String(i?.projectId ?? ""), taskId: id(i?.taskId), label: String(i?.label ?? ""),
    }));
    ipcRenderer.send("meter:jump-list", {
      items, stop: id(p.stop), pause: id(p.pause), resume: id(p.resume),
      resumeLabel: p.resumeLabel == null ? null : String(p.resumeLabel), starts,
    });
  },
  // Calls back with { type: "switch", sessionId, taskId }, { type: "stop" |
  // "pause" | "resume", sessionId } or { type: "start", projectId, taskId }. Returns the way to stop listening. Main holds
  // a command until somebody is listening, so subscribing is what asks for it.
  onCommand: (callback) => {
    if (typeof callback !== "function") return () => {};
    const handler = (_event, c) => {
      if (c?.type === "switch") callback({ type: "switch", sessionId: String(c.sessionId), taskId: String(c.taskId) });
      else if (c?.type === "stop" || c?.type === "pause" || c?.type === "resume") {
        callback({ type: c.type, sessionId: String(c.sessionId) });
      } else if (c?.type === "start") {
        callback({ type: "start", projectId: String(c.projectId), taskId: c.taskId == null ? null : String(c.taskId) });
      }
    };
    ipcRenderer.on("meter:command", handler);
    listeners += 1;
    ipcRenderer.send("meter:command-ready");
    let live = true;
    return () => {
      if (!live) return;
      live = false;
      ipcRenderer.removeListener("meter:command", handler);
      listeners -= 1;
      if (listeners === 0) ipcRenderer.send("meter:command-gone");
    };
  },
});
