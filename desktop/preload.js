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
  // { items: [{ sessionId, taskId, label }], stop: sessionId | null }; main.js
  // checks it again, so only plain strings are passed along.
  setJumpList: (payload) => {
    const p = payload && typeof payload === "object" ? payload : {};
    const items = (Array.isArray(p.items) ? p.items : []).slice(0, 4).map((i) => ({
      sessionId: String(i?.sessionId ?? ""), taskId: String(i?.taskId ?? ""), label: String(i?.label ?? ""),
    }));
    ipcRenderer.send("meter:jump-list", { items, stop: p.stop == null ? null : String(p.stop) });
  },
  // Calls back with { type: "switch", sessionId, taskId } or
  // { type: "stop", sessionId }. Returns the way to stop listening. Main holds
  // a command until somebody is listening, so subscribing is what asks for it.
  onCommand: (callback) => {
    if (typeof callback !== "function") return () => {};
    const handler = (_event, c) => {
      if (c?.type === "switch") callback({ type: "switch", sessionId: String(c.sessionId), taskId: String(c.taskId) });
      else if (c?.type === "stop") callback({ type: "stop", sessionId: String(c.sessionId) });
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
