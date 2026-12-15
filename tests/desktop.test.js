/**
 * The desktop quit-guard reads persisted state directly rather than going
 * through the domain layer, because the Electron main process can't import
 * the app's ES modules. That duplication is exactly why it needs testing:
 * nothing else would notice if it drifted from the real rule.
 */
import { describe, it, expect } from "vitest";
import Module, { createRequire } from "node:module";
import { tmpdir } from "node:os";
import { fileURLToPath } from "node:url";

const req = createRequire(import.meta.url);
const { hasRunningSession, STORE_KEY } = req("../desktop/running.js");
const { migrationPlan, readScript, writeScript } = req("../desktop/migrate.js");
const { start, createServer, PORT, MARKER } = req("../desktop/server.js");
const { guardUnsavedSettings } = req("../desktop/unsaved.js");

const session = (over = {}) => ({
  id: "s1", projectId: "p1", deletedAt: null,
  segments: [{ startedAt: 1, endedAt: 2 }],
  ...over,
});

describe("detecting a running meter before quitting", () => {
  it("spots a segment still accruing", () => {
    const state = { sessions: [session({ segments: [{ startedAt: 1, endedAt: null }] })] };
    expect(hasRunningSession(JSON.stringify(state))).toBe(true);
  });

  it("accepts an object as well as a JSON string", () => {
    expect(hasRunningSession({ sessions: [session({ segments: [{ startedAt: 1, endedAt: null }] })] }))
      .toBe(true);
  });

  it("does not count a session that was only paused", () => {
    // Paused means every segment is closed, even though the session is open.
    const state = { sessions: [session({ closedAt: null })] };
    expect(hasRunningSession(JSON.stringify(state))).toBe(false);
  });

  it("does not count a stopped session", () => {
    expect(hasRunningSession(JSON.stringify({ sessions: [session({ closedAt: 2 })] }))).toBe(false);
  });

  it("ignores a deleted session that was left running", () => {
    const state = {
      sessions: [session({ deletedAt: 5, segments: [{ startedAt: 1, endedAt: null }] })],
    };
    expect(hasRunningSession(JSON.stringify(state))).toBe(false);
  });

  it("finds a running session among stopped ones", () => {
    const state = {
      sessions: [
        session({ closedAt: 2 }),
        session({ id: "s2", segments: [{ startedAt: 3, endedAt: null }] }),
      ],
    };
    expect(hasRunningSession(JSON.stringify(state))).toBe(true);
  });
});

describe("never trapping the user in the app", () => {
  it("says no on corrupt, empty or missing storage", () => {
    // Any doubt resolves to "not running" so the window always closes.
    for (const bad of ["{not json", "", null, undefined, "null", "[]", "{}"]) {
      expect(hasRunningSession(bad)).toBe(false);
    }
  });

  it("says no when sessions is the wrong shape", () => {
    expect(hasRunningSession(JSON.stringify({ sessions: "nope" }))).toBe(false);
    expect(hasRunningSession(JSON.stringify({ sessions: [{ id: "s1" }] }))).toBe(false);
  });

  it("uses the same storage key the app writes to", () => {
    expect(STORE_KEY).toBe("meter:v1");
  });
});

describe("carrying the ledger to the served origin", () => {
  const LEDGER = "meter:v1";

  it("copies the ledger into an empty store", () => {
    expect(migrationPlan({}, { [LEDGER]: "{}" })).toEqual([[LEDGER, "{}"]]);
  });

  it("refuses to touch a store that already has a ledger", () => {
    // The live one. Overwriting it with a copy frozen at the day of the move is
    // the single worst thing this code could do.
    expect(migrationPlan({ [LEDGER]: "new" }, { [LEDGER]: "old" })).toEqual([]);
  });

  it("no longer carries the retired Google Drive client id", () => {
    expect(migrationPlan({}, { [LEDGER]: "{}", "meter:google-client": "cid" })).toEqual([[LEDGER, "{}"]]);
    expect(migrationPlan({}, { "meter:google-client": "cid" })).toEqual([]);
  });

  it("carries nothing it was not asked to carry", () => {
    const plan = migrationPlan({}, { [LEDGER]: "{}", "something:else": "no" });
    expect(plan.map(([k]) => k)).toEqual([LEDGER]);
  });

  it("treats an empty string as nothing", () => {
    expect(migrationPlan({ [LEDGER]: "" }, { [LEDGER]: "real" })).toEqual([[LEDGER, "real"]]);
    expect(migrationPlan({}, { [LEDGER]: "" })).toEqual([]);
  });

  /** The scripts run in a renderer, so they are strings here. Evaluating them
   *  against a fake store is the only way to know they are valid JS at all. */
  const run = (src, store) => {
    const localStorage = {
      getItem: (k) => (k in store ? store[k] : null),
      setItem: (k, v) => { store[k] = v; },
    };
    return new Function("localStorage", `return ${src}`)(localStorage);
  };

  it("reads only the keys it carries", () => {
    const store = { [LEDGER]: "{}", "meter:google-client": "cid", other: "x" };
    expect(run(readScript(), store)).toEqual({ [LEDGER]: "{}" });
  });

  it("writes what the plan asked for", () => {
    const store = {};
    expect(run(writeScript([[LEDGER, "{}"], ["meter:theme", "dark"]]), store)).toBe(2);
    expect(store).toEqual({ [LEDGER]: "{}", "meter:theme": "dark" });
  });

  it("survives a store that throws on every access", () => {
    // Blocked site data throws on access rather than returning empty, and a
    // migration that crashes would take the whole launch with it.
    const blocked = { getItem: () => { throw new Error("blocked"); },
                      setItem: () => { throw new Error("blocked"); } };
    const evaluate = (src) => new Function("localStorage", `return ${src}`)(blocked);
    expect(evaluate(readScript())).toEqual({});
    expect(evaluate(writeScript([[LEDGER, "{}"]]))).toBe(0);
  });
});

describe("serving the app on loopback", () => {
  // fileURLToPath, not pathname: on Windows a file URL's pathname is "/C:/..."
  // and on Linux it is already absolute, so trimming a leading slash makes a
  // valid Windows path and a broken Linux one.
  const page = fileURLToPath(new URL("../desktop/bridge.html", import.meta.url));

  const listening = async () => start({ "/": page, "/bridge": page }, { port: 0 });

  it("serves a mapped route and names itself in the headers", async () => {
    const s = await listening();
    try {
      const res = await fetch(`${s.origin}/`);
      expect(res.status).toBe(200);
      expect(res.headers.get(MARKER)).toBe("1");
      expect(res.headers.get("content-type")).toMatch(/text\/html/);
      // A cached copy would be yesterday's app reading today's ledger.
      expect(res.headers.get("cache-control")).toBe("no-store");
    } finally {
      await s.close();
    }
  });

  it("answers nothing outside its map", async () => {
    const s = await listening();
    try {
      // There is no directory behind this, so there is no path to climb out of.
      for (const path of ["/nope", "/../running.js", "/meter.html"]) {
        expect((await fetch(`${s.origin}${path}`)).status).toBe(404);
      }
    } finally {
      await s.close();
    }
  });

  it("ignores a query string when matching", async () => {
    const s = await listening();
    try {
      expect((await fetch(`${s.origin}/bridge?x=1`)).status).toBe(200);
    } finally {
      await s.close();
    }
  });

  it("refuses anything but a read", async () => {
    const s = await listening();
    try {
      const res = await fetch(`${s.origin}/`, { method: "POST" });
      expect(res.status).toBe(405);
    } finally {
      await s.close();
    }
  });

  it("reports a taken port rather than quietly moving", async () => {
    // Moving would open a second, empty localStorage and strand the real
    // ledger on the old origin.
    const first = await listening();
    try {
      await expect(start({ "/": page }, { port: first.port })).rejects.toMatchObject({
        code: "EADDRINUSE",
      });
    } finally {
      await first.close();
    }
  });

  it("keeps the fixed port below the ephemeral range", () => {
    // Above 49152 Windows may hand it out to something else between launches,
    // and the port is part of the origin Google authorises.
    expect(PORT).toBeLessThan(49152);
    expect(createServer({ "/": page })).toBeDefined();
  });
});

describe("opening the app while it is already open", () => {
  /**
   * Loads main.js against a stand-in for Electron and records what it asked
   * of it. Nothing here starts Electron, a server or a window: the stand-in
   * answers the lock question and never becomes ready.
   */
  const launch = (holdsLock) => {
    const asked = { quit: 0, ready: 0, on: [], ipc: [], windows: 0, dialogs: 0, appId: null };
    const app = {
      setAppUserModelId: (id) => { asked.appId = id; },
      requestSingleInstanceLock: () => holdsLock,
      quit: () => { asked.quit += 1; },
      whenReady: () => { asked.ready += 1; return new Promise(() => {}); },
      on: (event) => { asked.on.push(event); return app; },
      getPath: () => tmpdir(),
    };
    const electron = {
      app,
      BrowserWindow: function BrowserWindow() { asked.windows += 1; },
      dialog: {
        showErrorBox: () => { asked.dialogs += 1; },
        showMessageBoxSync: () => { asked.dialogs += 1; return 0; },
      },
      shell: { openExternal: () => {} },
      ipcMain: { on: (event) => { asked.ipc.push(event); } },
      nativeTheme: { shouldUseDarkColors: false },
    };
    const crashEvents = ["uncaughtException", "unhandledRejection"];
    const had = crashEvents.map((event) => process.listeners(event));
    const realLoad = Module._load;
    Module._load = function load(request, ...rest) {
      return request === "electron" ? electron : realLoad.call(this, request, ...rest);
    };
    try {
      const main = req.resolve("../desktop/main.js");
      delete req.cache[main];
      req(main);
    } finally {
      Module._load = realLoad;
      // main.js logs crashes for the process it runs in, which here is the
      // test runner's. Its handlers must not outlive the load.
      crashEvents.forEach((event, i) => {
        for (const listener of process.listeners(event)) {
          if (!had[i].includes(listener)) process.removeListener(event, listener);
        }
      });
    }
    return asked;
  };

  it("has the second copy quit without starting anything", () => {
    // It used to wait for Electron to be ready like the first, start its own
    // server on the port the first one holds, and show an error box blaming
    // "another program" — which was Meter.
    const asked = launch(false);
    expect(asked.quit).toBe(1);
    expect(asked.ready).toBe(0);
    expect(asked.on).toEqual([]);
    expect(asked.ipc).toEqual([]);
    expect(asked.windows + asked.dialogs).toBe(0);
  });

  it("starts the first copy exactly as before", () => {
    const asked = launch(true);
    expect(asked.quit).toBe(0);
    expect(asked.ready).toBe(1);
    // On Windows, the fixed app ID the shortcuts are given too (shortcuts.js).
    if (process.platform === "win32") expect(asked.appId).toBe("Meter.Desktop");
    expect(asked.on.sort()).toEqual(["second-instance", "will-quit", "window-all-closed"]);
    expect(asked.ipc.sort()).toEqual([
      "meter:command-gone", "meter:command-ready", "meter:icon", "meter:jump-list", "meter:title-bar",
    ]);
  });
});

describe("opening the hosted app", () => {
  const { webMigrationPlan, readPrefixScript } = req("../desktop/migrate.js");
  const { APP_URL, isAppPage, titleBarColors, iconData, offlinePage } = req("../desktop/web.js");
  const LOCAL = "http://127.0.0.1:47823";

  it("carries every meter: key, the sync account included, into an empty store", () => {
    const source = {
      "meter:v1": "{}", "meter:sync": "{vault}", "meter:sync:meta": "{}", "meter:theme": "dark", other: "x",
    };
    expect(webMigrationPlan({}, source).map(([k]) => k))
      .toEqual(["meter:sync", "meter:sync:meta", "meter:theme", "meter:v1"]);
  });

  it("never writes over a ledger already at the hosted origin, nor carries an empty one", () => {
    expect(webMigrationPlan({ "meter:v1": "live" }, { "meter:v1": "old", "meter:sync": "s" })).toEqual([]);
    expect(webMigrationPlan({}, { "meter:sync": "s" })).toEqual([]);
  });

  it("reads only the app's own keys", () => {
    expect(readPrefixScript()).toContain('"meter:"');
  });

  it("keeps the window on the app and sends anything else to the browser", () => {
    expect(isAppPage(APP_URL, LOCAL)).toBe(true);
    expect(isAppPage(`${APP_URL}#invite=abc`, LOCAL)).toBe(true);
    expect(isAppPage(`${LOCAL}/`, LOCAL)).toBe(true);
    expect(isAppPage("https://ahmed41022.github.io/other-site/", LOCAL)).toBe(false);
    expect(isAppPage("https://example.com/", LOCAL)).toBe(false);
    expect(isAppPage("not a url", LOCAL)).toBe(false);
  });

  it("takes only plain colours from the page for the title bar", () => {
    expect(titleBarColors({ color: "#0E1210", symbol: "#E7EDE9" }))
      .toEqual({ color: "#0E1210", symbolColor: "#E7EDE9" });
    expect(titleBarColors({ color: "red", symbol: "#E7EDE9" })).toBeNull();
    expect(titleBarColors({ color: "#0E1210;x", symbol: "#E7EDE9" })).toBeNull();
    expect(titleBarColors(null)).toBeNull();
  });

  it("takes only a PNG of a sensible size from the page for the window icon", () => {
    const png = "data:image/png;base64,iVBORw0KGgo=";
    expect(iconData(png)).toBe(png);
    expect(iconData("data:image/svg+xml,<svg/>")).toBeNull();
    expect(iconData("file:///C:/x.png")).toBeNull();
    expect(iconData(`data:image/png;base64,${"A".repeat(600 * 1024)}`)).toBeNull();
    expect(iconData(null)).toBeNull();
  });

  it("offers a way back when it has never loaded and cannot", () => {
    const page = decodeURIComponent(offlinePage(true));
    expect(page).toContain(APP_URL);
    expect(page).toContain("#0E1210");
  });
});

describe("closing with settings not saved", () => {
  /** A window whose page objects to unloading, and a dialog answering `pick`. */
  const window = (pick) => {
    const seen = { asked: 0, stayed: 0, handler: null };
    const win = { webContents: { on: (name, fn) => { if (name === "will-prevent-unload") seen.handler = fn; } } };
    const dialog = { showMessageBoxSync: (w, options) => { seen.asked += 1; seen.options = options; return pick; } };
    guardUnsavedSettings(win, dialog, () => { seen.stayed += 1; });
    return seen;
  };
  const objection = () => {
    const event = { prevented: false, preventDefault() { this.prevented = true; } };
    return event;
  };

  it("asks, and closes when told to close anyway", () => {
    // Electron answers a page's objection by not closing and saying nothing,
    // so the shell asks instead. Ignoring the objection is what lets it go.
    const seen = window(1);
    const event = objection();
    seen.handler(event);
    expect(seen.asked).toBe(1);
    expect(seen.options.message).toMatch(/not saved/);
    expect(event.prevented).toBe(true);
    expect(seen.stayed).toBe(0);
  });

  it("stays open when told to keep editing, and says so to the close guard", () => {
    const seen = window(0);
    const event = objection();
    seen.handler(event);
    expect(event.prevented).toBe(false);
    expect(seen.stayed).toBe(1);
  });
});

describe("the picked app icon on Windows shortcuts", () => {
  const nodeFs = req("node:fs");
  const nodePath = req("node:path");
  const { icoFromPng, icoFromPngs, ICO_SIZES, pointShortcuts, tellExplorer, currentIcon } = req("../desktop/shortcuts.js");
  // The first 24 bytes of a 256 by 256 PNG, then a little picture data.
  const png = Buffer.concat([
    Buffer.from("89504e470d0a1a0a0000000d49484452", "hex"),
    Buffer.from([0, 0, 1, 0, 0, 0, 1, 0]),
    Buffer.from("picture"),
  ]);
  const pngUrl = `data:image/png;base64,${png.toString("base64")}`;

  it("wraps the PNG in a one-picture .ico", () => {
    const ico = icoFromPng(png);
    expect([ico.readUInt16LE(2), ico.readUInt16LE(4)]).toEqual([1, 1]);
    expect([ico[6], ico[7]]).toEqual([0, 0]); // 256 is written as 0
    expect(ico.readUInt32LE(14)).toBe(png.length);
    expect(ico.readUInt32LE(18)).toBe(22);
    expect(ico.subarray(22).equals(png)).toBe(true);
  });

  it("finds the picked icon's file, or says there is none", () => {
    const root = nodeFs.mkdtempSync(nodePath.join(tmpdir(), "meter-current-"));
    expect(currentIcon(root, nodeFs)).toBeNull();
    nodeFs.writeFileSync(nodePath.join(root, "window.json"), "{}");
    nodeFs.writeFileSync(nodePath.join(root, "app-icon-0123456789ab.ico"), "");
    expect(currentIcon(root, nodeFs)).toBe(nodePath.join(root, "app-icon-0123456789ab.ico"));
    expect(currentIcon(nodePath.join(root, "missing"), nodeFs)).toBeNull();
    nodeFs.rmSync(root, { recursive: true, force: true });
  });

  it("holds one picture per size, so Windows never has to shrink the big one", () => {
    const sized = (n) => Buffer.concat([
      Buffer.from("89504e470d0a1a0a0000000d49484452", "hex"),
      Buffer.from([0, 0, 0, n, 0, 0, 0, n]), Buffer.from(`p${n}`),
    ]);
    const pngs = [sized(16), sized(24), png];
    const ico = icoFromPngs(pngs);
    expect(ico.readUInt16LE(4)).toBe(3);
    const entries = [0, 1, 2].map((i) => {
      const e = 6 + 16 * i;
      return { w: ico[e], size: ico.readUInt32LE(e + 8), at: ico.readUInt32LE(e + 12) };
    });
    expect(entries.map((e) => e.w)).toEqual([16, 24, 0]);
    entries.forEach((e, i) => expect(ico.subarray(e.at, e.at + e.size).equals(pngs[i])).toBe(true));
    expect(ICO_SIZES).toEqual(expect.arrayContaining([16, 24, 32, 36, 48, 256]));
  });

  it("asks for every size when it can scale, and keeps the one picture when scaling fails", () => {
    const root = nodeFs.mkdtempSync(nodePath.join(tmpdir(), "meter-sizes-"));
    const dir = nodePath.join(root, "Meter");
    nodeFs.mkdirSync(dir);
    const asked = [];
    const resize = (n) => { asked.push(n); return Buffer.concat([png.subarray(0, 16), Buffer.from([0, 0, 0, n, 0, 0, 0, n])]); };
    const shell = { readShortcutLink: () => ({}), writeShortcutLink: () => true };
    pointShortcuts({ png: pngUrl, exe: "x.exe", dir, appData: root, home: root, fs: nodeFs, shell, resize });
    expect(asked).toEqual(ICO_SIZES.filter((n) => n !== 256));
    const [file] = nodeFs.readdirSync(dir);
    expect(nodeFs.readFileSync(nodePath.join(dir, file)).readUInt16LE(4)).toBe(ICO_SIZES.length);
    pointShortcuts({ png: pngUrl, exe: "x.exe", dir, appData: root, home: root, fs: nodeFs, shell, resize: () => { throw new Error("no"); } });
    const [one] = nodeFs.readdirSync(dir);
    expect(nodeFs.readFileSync(nodePath.join(dir, one)).readUInt16LE(4)).toBe(1);
    nodeFs.rmSync(root, { recursive: true, force: true });
  });

  it("gives this program's shortcuts the app's ID, so the taskbar menu shows on the pinned button", () => {
    const root = nodeFs.mkdtempSync(nodePath.join(tmpdir(), "meter-appid-"));
    const dir = nodePath.join(root, "Meter");
    const pinned = nodePath.join(root, "Microsoft", "Internet Explorer", "Quick Launch", "User Pinned", "TaskBar");
    for (const d of [dir, pinned]) nodeFs.mkdirSync(d, { recursive: true });
    const exe = nodePath.join(root, "Meter.exe");
    const lnk = nodePath.join(pinned, "Meter.lnk");
    nodeFs.writeFileSync(lnk, "");
    const link = { target: exe, appUserModelId: "" };
    const writes = [];
    const shell = {
      readShortcutLink: () => ({ ...link }),
      writeShortcutLink: (f, how, opts) => { writes.push(opts); Object.assign(link, opts); return true; },
    };
    const run = () => pointShortcuts({ png: pngUrl, exe, dir, appData: root, home: root, fs: nodeFs, shell, appId: "Meter.Desktop" });
    expect(run()).toBe(1);
    expect(link.appUserModelId).toBe("Meter.Desktop");
    expect(run()).toBe(0);
    // A shortcut on the right icon but with no ID is still given one.
    link.appUserModelId = "";
    expect(run()).toBe(1);
    expect(writes.at(-1)).toMatchObject({ appUserModelId: "Meter.Desktop" });
    nodeFs.rmSync(root, { recursive: true, force: true });
  });

  it("points only this program's shortcuts at the picture, and only once", () => {
    const root = nodeFs.mkdtempSync(nodePath.join(tmpdir(), "meter-icon-"));
    const appData = nodePath.join(root, "Roaming");
    const home = nodePath.join(root, "home");
    const dir = nodePath.join(appData, "Meter");
    const pinned = nodePath.join(appData, "Microsoft", "Internet Explorer", "Quick Launch", "User Pinned", "TaskBar");
    const desktop = nodePath.join(home, "Desktop");
    for (const d of [dir, pinned, desktop]) nodeFs.mkdirSync(d, { recursive: true });
    const exe = nodePath.join(root, "Meter-win32-x64", "Meter.exe");
    const links = {
      [nodePath.join(pinned, "Meter.lnk")]: { target: exe },
      [nodePath.join(pinned, "Chrome.lnk")]: { target: nodePath.join(root, "chrome.exe") },
      [nodePath.join(pinned, "Meteor.lnk")]: { target: nodePath.join(root, "meteor.exe") },
      [nodePath.join(desktop, "Meter.lnk")]: { target: exe.toUpperCase() },
    };
    for (const f of Object.keys(links)) nodeFs.writeFileSync(f, "");
    nodeFs.writeFileSync(nodePath.join(dir, "app-icon-000000000000.ico"), "old");
    const written = [];
    const read = [];
    const shell = {
      readShortcutLink: (f) => { read.push(nodePath.basename(f)); return { ...links[f] }; },
      writeShortcutLink: (f, how, opts) => { written.push([nodePath.basename(nodePath.dirname(f)), how]); Object.assign(links[f], opts); return true; },
    };
    const told = [];
    const run = () => pointShortcuts({ png: pngUrl, exe, dir, appData, home, fs: nodeFs, shell, notify: (p) => told.push(p) });

    expect(run()).toBe(2);
    // Explorer is told which shortcuts changed, or the pinned button keeps the old picture.
    expect(told).toEqual([[nodePath.join(pinned, "Meter.lnk"), nodePath.join(desktop, "Meter.lnk")]]);
    expect(written).toEqual([["TaskBar", "update"], ["Desktop", "update"]]);
    const icons = nodeFs.readdirSync(dir);
    expect(icons).toHaveLength(1); // the old picture is gone
    expect(icons[0]).toMatch(/^app-icon-[0-9a-f]{12}\.ico$/);
    expect(links[nodePath.join(pinned, "Meter.lnk")]).toMatchObject({ icon: nodePath.join(dir, icons[0]), iconIndex: 0 });
    expect(links[nodePath.join(pinned, "Chrome.lnk")].icon).toBeUndefined();
    // Other programs' shortcuts are never even opened (reading some crashed Electron 32).
    expect(read).toEqual(["Meter.lnk", "Meter.lnk"]);
    // Every start sends the icon again; shortcuts already on it are left alone.
    expect(run()).toBe(0);
    expect(told).toHaveLength(1);
    nodeFs.rmSync(root, { recursive: true, force: true });
  });

  it("tells Explorer about changed shortcuts through a hidden PowerShell, paths kept out of the command", () => {
    const calls = [];
    const fake = (cmd, args, opts) => calls.push({ cmd, args, opts });
    tellExplorer([], fake);
    expect(calls).toHaveLength(0);
    const odd = "C:\\Users\\x\\Meter'; Remove-Item x.lnk";
    tellExplorer(["C:\\a\\Meter.lnk", odd], fake, { PATH: "p" });
    expect(calls).toHaveLength(1);
    const [{ cmd, args, opts }] = calls;
    expect(cmd).toBe("powershell.exe");
    expect(opts.windowsHide).toBe(true);
    expect(opts.env).toMatchObject({ PATH: "p", METER_SHORTCUTS: `C:\\a\\Meter.lnk\n${odd}` });
    expect(args.join(" ")).toContain("SHChangeNotify");
    expect(args.join(" ")).not.toContain("Meter.lnk");
  });
});

describe("the taskbar menu's Jump List", () => {
  const { buildTasks, parseCommand, cleanPayload, applyJumpList } = req("../desktop/jumpList.js");
  const exe = "C:\\Meter\\Meter.exe";
  const item = (n) => ({ sessionId: `s1`, taskId: `t${n}`, label: `Task ${n}` });

  it("builds a Switch entry per task and a Stop entry that start Meter with a flag", () => {
    const tasks = buildTasks({ items: [item(3), item(4)], stop: "s1" }, exe);
    expect(tasks.map((t) => t.title)).toEqual(["Switch to Task 3", "Switch to Task 4", "Stop the timer"]);
    expect(tasks.map((t) => t.arguments)).toEqual([
      "--meter-switch=s1:t3", "--meter-switch=s1:t4", "--meter-stop=s1",
    ]);
    expect(tasks.every((t) => t.program === exe && t.iconPath === exe && t.iconIndex === 0)).toBe(true);
  });

  it("offers at most four switches and cuts a long label short on one line", () => {
    const many = Array.from({ length: 9 }, (_, i) => item(i));
    expect(buildTasks({ items: many, stop: null }, exe)).toHaveLength(4);
    const [long] = buildTasks({ items: [{ ...item(1), label: `${"x".repeat(100)}\nsecond` }], stop: null }, exe);
    expect(long.title.length).toBeLessThanOrEqual("Switch to ".length + 40);
    expect(long.title).toMatch(/\u2026$/);
    expect(long.title).not.toMatch(/\n/);
  });

  it("is empty when nothing is running, which clears the menu", () => {
    expect(buildTasks({ items: [], stop: null }, exe)).toEqual([]);
    expect(buildTasks(undefined, exe)).toEqual([]);
    const calls = [];
    const app = { setUserTasks: (t) => calls.push(t) };
    expect(applyJumpList(app, { items: [], stop: null }, { platform: "win32", exe })).toBe(true);
    expect(calls).toEqual([[]]);
  });

  it("drops anything the page sends that is not a plain id", () => {
    const bad = [
      { sessionId: "s1 --evil", taskId: "t1", label: "a" },
      { sessionId: "s1", taskId: "t1:t2", label: "a" },
      { sessionId: "s1", taskId: "", label: "a" },
      { sessionId: "s".repeat(65), taskId: "t1", label: "a" },
      { sessionId: 1, taskId: "t1", label: "a" },
      null, "text",
    ];
    const none = { items: [], stop: null, pause: null, resume: null, resumeLabel: null, starts: [] };
    expect(cleanPayload({ items: bad, stop: "a b", pause: "x y", resume: 3,
      starts: [{ projectId: "p 1", taskId: "t1" }, { projectId: "p1", taskId: "-" }, { projectId: "p1", taskId: "a:b" }] }))
      .toEqual(none);
    expect(cleanPayload("nope")).toEqual(none);
  });

  it("offers Pause while running, Resume while paused, and Start for recent tasks when nothing is open", () => {
    const running = buildTasks({ items: [item(2)], stop: "s1", pause: "s1" }, exe);
    expect(running.map((t) => [t.title, t.arguments])).toEqual([
      ["Switch to Task 2", "--meter-switch=s1:t2"], ["Pause the timer", "--meter-pause=s1"], ["Stop the timer", "--meter-stop=s1"],
    ]);
    const paused = buildTasks({ items: [], stop: "s1", resume: "s1", resumeLabel: "Task 1" }, exe);
    expect(paused.map((t) => [t.title, t.arguments])).toEqual([
      ["Resume Task 1", "--meter-resume=s1"], ["Stop the timer", "--meter-stop=s1"],
    ]);
    const starts = Array.from({ length: 5 }, (_, i) => ({ projectId: "p1", taskId: i ? `t${i}` : null, label: i ? `Task ${i}` : "Acme" }));
    const idle = buildTasks({ items: [], stop: null, starts }, exe);
    expect(idle.map((t) => [t.title, t.arguments])).toEqual([
      ["Start Acme", "--meter-start=p1:-"], ["Start Task 1", "--meter-start=p1:t1"], ["Start Task 2", "--meter-start=p1:t2"],
    ]);
  });

  it("reads pause, resume and start back", () => {
    expect(parseCommand(["Meter.exe", "--meter-pause=s1"])).toEqual({ type: "pause", sessionId: "s1" });
    expect(parseCommand(["Meter.exe", "--meter-resume=s1"])).toEqual({ type: "resume", sessionId: "s1" });
    expect(parseCommand(["Meter.exe", "--meter-start=p1:t2"])).toEqual({ type: "start", projectId: "p1", taskId: "t2" });
    expect(parseCommand(["Meter.exe", "--meter-start=p1:-"])).toEqual({ type: "start", projectId: "p1", taskId: null });
    expect(parseCommand(["Meter.exe", "--meter-start=p1", "--meter-pause=s 1", "--meter-resume="])).toBeNull();
  });

  it("draws the entries with the picked icon, and the program's own until there is one", () => {
    const ico = "C:\\Users\\x\\AppData\\Roaming\\Meter\\app-icon-0123456789ab.ico";
    const picked = buildTasks({ items: [item(2)], stop: "s1", pause: "s1" }, exe, ico);
    expect(picked.every((t) => t.iconPath === ico && t.iconIndex === 0 && t.program === exe)).toBe(true);
    expect(buildTasks({ items: [], stop: "s1" }, exe).every((t) => t.iconPath === exe)).toBe(true);
    const calls = [];
    applyJumpList({ setUserTasks: (t) => calls.push(t) }, { items: [], stop: "s1" }, { platform: "win32", exe, icon: ico });
    expect(calls[0][0].iconPath).toBe(ico);
  });

  it("does nothing off Windows", () => {
    const app = { setUserTasks: () => { throw new Error("should not be called"); } };
    expect(applyJumpList(app, { items: [item(1)], stop: "s1" }, { platform: "darwin", exe })).toBe(false);
  });

  it("reads a command back out of an argument list", () => {
    expect(parseCommand(["Meter.exe", "--meter-switch=s_1-a:t-2_b"])).toEqual({ type: "switch", sessionId: "s_1-a", taskId: "t-2_b" });
    expect(parseCommand(["Meter.exe", "--meter-stop=s1"])).toEqual({ type: "stop", sessionId: "s1" });
    expect(parseCommand(["Meter.exe", "--flag", "--other=1"])).toBeNull();
    expect(parseCommand([])).toBeNull();
    expect(parseCommand(undefined)).toBeNull();
  });

  it("ignores hostile or malformed arguments, and takes the first good one", () => {
    const hostile = [
      "--meter-switch=s1", "--meter-switch=:t1", "--meter-switch=s1:", "--meter-switch=s1:t1:t2",
      "--meter-switch=../x:t1", "--meter-switch=s1:t1 ", " --meter-stop=s1", "--meter-stop=",
      "--meter-stop=s1;calc", "--meter-stop=s 1", `--meter-stop=${"a".repeat(65)}`,
      "--meter-stop=s1\n", "--meter-switch=s\u00e91:t1", 7, null, { a: 1 },
    ];
    expect(parseCommand(hostile)).toBeNull();
    expect(parseCommand([...hostile, "--meter-stop=ok", "--meter-switch=a:b"])).toEqual({ type: "stop", sessionId: "ok" });
  });
});
