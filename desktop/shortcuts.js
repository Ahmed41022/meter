"use strict";

/**
 * The app icon picked in Settings, on Windows shortcuts.
 *
 * A window's own icon (win.setIcon) is not what a pinned taskbar button shows:
 * Windows draws a pinned button, and the button the running window joins, with
 * the pinned shortcut's icon. So the picked icon is written as an .ico next to
 * the ledger, and every shortcut that starts this Meter.exe (pinned to the
 * taskbar, in the Start menu, on the desktop) is pointed at it.
 *
 * Only shortcuts whose target is this program are touched, and only their icon
 * and their app ID: the ID the running app has (main.js), so that Windows
 * knows the pinned button and the running window as one app and shows the
 * taskbar menu on it.
 * And only shortcuts named after Meter are opened at all: there is no call to
 * read other programs' shortcuts, and Electron 32 brought the whole app down (a
 * failed CHECK, not an exception) reading some, such as a pinned Visual Studio
 * Code one.
 *
 * Changing a shortcut on disk is not enough on its own: Explorer keeps the
 * pinned button's picture until it is told the shortcut changed, so the button
 * stayed on the old icon until the next sign-in. Electron has no call for that,
 * so a hidden PowerShell sends Windows the notice (tellExplorer).
 */

const crypto = require("crypto");
const path = require("path");

const ICON_FILE = /^app-icon-[0-9a-f]{12}\.ico$/;
/** Meter.lnk, as Windows names a pinned copy, or "Meter (2).lnk", "Meter - Copy.lnk"… */
const MINE = /^meter\b[^\\/]*\.lnk$/i;

/**
 * The sizes Windows draws an app's icon at, across display scales: 16 to 48
 * for the taskbar, the Start menu and Explorer at 100% to 200%, and 256 for
 * the largest views. With only the 256 in the file, Windows shrank it itself
 * for the taskbar, and the result was soft beside every other app's icon.
 */
const ICO_SIZES = [16, 20, 24, 30, 32, 36, 40, 48, 60, 64, 72, 96, 128, 256];

/** An .ico holding PNGs, one per size, as Windows has read them since Vista.
 *  Each PNG's own header says its size. */
function icoFromPngs(pngs) {
  const count = pngs.length;
  const head = Buffer.alloc(6 + 16 * count);
  head.writeUInt16LE(0, 0); // reserved
  head.writeUInt16LE(1, 2); // an icon, not a cursor
  head.writeUInt16LE(count, 4);
  let at = head.length;
  pngs.forEach((png, i) => {
    const width = png.length >= 24 ? png.readUInt32BE(16) : 0;
    const height = png.length >= 24 ? png.readUInt32BE(20) : 0;
    const e = 6 + 16 * i;
    head.writeUInt8(width >= 256 ? 0 : width, e); // 0 stands for 256
    head.writeUInt8(height >= 256 ? 0 : height, e + 1);
    head.writeUInt16LE(1, e + 4); // colour planes
    head.writeUInt16LE(32, e + 6); // bits per pixel
    head.writeUInt32LE(png.length, e + 8);
    head.writeUInt32LE(at, e + 12); // where the picture starts
    at += png.length;
  });
  return Buffer.concat([head, ...pngs]);
}

/** An .ico holding one PNG. */
const icoFromPng = (png) => icoFromPngs([png]);

/** The folders Windows keeps shortcuts in that may start Meter. */
const shortcutFolders = (appData, home) => [
  path.join(appData, "Microsoft", "Internet Explorer", "Quick Launch", "User Pinned", "TaskBar"),
  path.join(appData, "Microsoft", "Windows", "Start Menu", "Programs"),
  path.join(home, "Desktop"),
];

/**
 * What tellExplorer runs: SHChangeNotify for each changed shortcut, then once
 * for "icons changed". The paths come in through an environment variable, so
 * no file name is ever part of the command itself.
 */
const NOTIFY_SCRIPT = [
  "Add-Type -Namespace MeterShell -Name Notify -MemberDefinition '[DllImport(\"shell32.dll\", CharSet=CharSet.Unicode)] public static extern void SHChangeNotify(int e, uint f, string a, System.IntPtr b);'",
  "foreach ($p in ($env:METER_SHORTCUTS -split \"`n\")) { if ($p) { [MeterShell.Notify]::SHChangeNotify(0x2000, 0x5, $p, [System.IntPtr]::Zero) } }",
  "[MeterShell.Notify]::SHChangeNotify(0x8000000, 0x1000, $null, [System.IntPtr]::Zero)",
].join("; ");

/** Tell Explorer these shortcuts changed, so the taskbar redraws them now. */
function tellExplorer(paths, execFile, env = process.env) {
  if (!paths.length) return;
  execFile(
    "powershell.exe",
    ["-NoProfile", "-NonInteractive", "-ExecutionPolicy", "Bypass", "-Command", NOTIFY_SCRIPT],
    { windowsHide: true, env: { ...env, METER_SHORTCUTS: paths.join("\n") } },
    () => { /* the old picture stays until the next sign-in, as before */ },
  );
}

const same = (a, b) => path.resolve(a).toLowerCase() === path.resolve(b).toLowerCase();

/**
 * Write the icon (a PNG data URL already checked by web.js) as an .ico in
 * `dir` and point this program's shortcuts at it. A new name per picture, so
 * Windows' icon cache cannot keep showing the last one. Returns how many
 * shortcuts changed, and hands their paths to `notify` when there are any.
 */
function pointShortcuts({ png, exe, dir, appData, home, fs, shell, notify, resize = null, appId = null }) {
  const big = Buffer.from(png.slice(png.indexOf(",") + 1), "base64");
  // Every size Windows asks for, each scaled from the picture once and well
  // (`resize`, from main.js), rather than the one big one for Windows to shrink.
  let pngs = [big];
  if (resize) {
    try {
      const made = ICO_SIZES.map((size) => (size === 256 ? big : resize(size)))
        .filter((b) => Buffer.isBuffer(b) && b.length >= 24);
      if (made.length) pngs = made;
    } catch { /* the one big picture, as before */ }
  }
  const ico = icoFromPngs(pngs);
  const name = `app-icon-${crypto.createHash("sha256").update(ico).digest("hex").slice(0, 12)}.ico`;
  const file = path.join(dir, name);
  if (!fs.existsSync(file)) fs.writeFileSync(file, ico);

  const changed = [];
  for (const folder of shortcutFolders(appData, home)) {
    let names;
    try { names = fs.readdirSync(folder); } catch { continue; }
    for (const entry of names) {
      if (!MINE.test(entry)) continue;
      const lnk = path.join(folder, entry);
      let link;
      try { link = shell.readShortcutLink(lnk); } catch { continue; }
      if (!link?.target || !same(link.target, exe)) continue;
      const hasId = !appId || link.appUserModelId === appId;
      if (link.icon && same(link.icon, file) && hasId) continue;
      const update = { icon: file, iconIndex: 0, ...(appId ? { appUserModelId: appId } : {}) };
      try { if (shell.writeShortcutLink(lnk, "update", update)) changed.push(lnk); } catch { /* keep it as it is */ }
    }
  }

  // Earlier pictures no shortcut uses any more.
  for (const old of fs.readdirSync(dir)) {
    if (ICON_FILE.test(old) && old !== name) {
      try { fs.rmSync(path.join(dir, old), { force: true }); } catch { /* left for next time */ }
    }
  }
  if (changed.length && notify) {
    try { notify(changed); } catch { /* the picture is on the shortcuts either way */ }
  }
  return changed.length;
}

/** The picked icon's .ico in `dir`, if one has been written. */
function currentIcon(dir, fs) {
  try {
    const name = fs.readdirSync(dir).find((f) => ICON_FILE.test(f));
    return name ? path.join(dir, name) : null;
  } catch { return null; }
}

module.exports = { icoFromPng, icoFromPngs, ICO_SIZES, shortcutFolders, pointShortcuts, tellExplorer, currentIcon, MINE };
