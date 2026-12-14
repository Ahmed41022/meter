/**
 * The app icons to pick from in Settings, and putting the picked one where the
 * app's icon shows: the browser tab, the desktop window and its taskbar button,
 * and the mark at the top of a style's menu.
 *
 * Every one keeps the gauge of assets/icon.svg (the same dial, fill, needle and
 * hub as ui/looks/MeterMark.jsx); what changes is how it is drawn. Three are the
 * styles' own marks, so "Match style" can follow the style in use.
 *
 * These are pictures, not the app's surfaces, so their colours are written
 * here rather than taken from a style's tokens: an icon is the same on a light
 * page and a dark one, as it is on the taskbar.
 *
 * Not reached: the icon an installed app was given (a phone's home screen, the
 * desktop app's shortcut and its program file), which the system keeps.
 */

const CX = 256, CY = 266, R = 166;
const START = 140, END = 400, FILL = 300;

const pt = (deg, r) => {
  const a = (deg * Math.PI) / 180;
  return [+(CX + r * Math.cos(a)).toFixed(2), +(CY + r * Math.sin(a)).toFixed(2)];
};
const arc = (from, to, r) => {
  const [x1, y1] = pt(from, r), [x2, y2] = pt(to, r);
  return `M ${x1} ${y1} A ${r} ${r} 0 ${to - from > 180 ? 1 : 0} 1 ${x2} ${y2}`;
};
const needle = (len, half) => {
  const [tx, ty] = pt(FILL, len), [ax, ay] = pt(FILL + 90, half), [bx, by] = pt(FILL - 90, half);
  return `M ${ax} ${ay} L ${tx} ${ty} L ${bx} ${by} Z`;
};
const tick = (deg, r1, r2) => {
  const [x1, y1] = pt(deg, r1), [x2, y2] = pt(deg, r2);
  return `M ${x1} ${y1} L ${x2} ${y2}`;
};
const steps = (n) => Array.from({ length: n + 1 }, (_, i) => START + ((END - START) * i) / n);

/** A tile filled top to bottom with a gradient. `$` stands for an id unique
 *  to each drawing, because a gradient found by id in a hidden copy of the
 *  same icon draws nothing. */
const tile = (a, b, rx = 114) =>
  `<defs><linearGradient id="$" x1="0" y1="0" x2="0.4" y2="1"><stop offset="0" stop-color="${a}"/>`
  + `<stop offset="1" stop-color="${b}"/></linearGradient></defs>`
  + `<rect width="512" height="512" rx="${rx}" fill="url(#$)" stroke="none"/>`;

/** The app icon's own drawing, in other colours. */
const gauge = ({ tileTop, tileFoot, trackInk, trackOpacity = 1, fillInk, needleInk, hubInk }) => tile(tileTop, tileFoot)
  + `<path d="${arc(START, END, R)}" fill="none" stroke="${trackInk}" stroke-opacity="${trackOpacity}" stroke-width="46" stroke-linecap="round"/>`
  + `<path d="${arc(START, FILL, R)}" fill="none" stroke="${fillInk}" stroke-width="46" stroke-linecap="round"/>`
  + `<path d="${needle(126, 22)}" fill="${needleInk}" stroke="${needleInk}" stroke-width="10" stroke-linejoin="round"/>`
  + `<circle cx="${CX}" cy="${CY}" r="24" fill="${hubInk}" stroke="none"/>`;

const [KX, KY] = pt(FILL, R);
const [NX, NY] = pt(FILL, 128);

const DRAWN = {
  jade: gauge({ tileTop: "#139A6F", tileFoot: "#0A5D43", trackInk: "#FFFFFF", trackOpacity: 0.3, fillInk: "#FFFFFF", needleInk: "#FFFFFF", hubInk: "#0A5238" }),
  violet: tile("#5B4BFF", "#A35BFF")
    + `<path d="${arc(START, END, R)}" fill="none" stroke="#FFFFFF" stroke-opacity="0.28" stroke-width="48" stroke-linecap="round"/>`
    + `<path d="${arc(START, FILL, R)}" fill="none" stroke="#FFFFFF" stroke-width="48" stroke-linecap="round"/>`
    + `<path d="${needle(130, 26)}" fill="#FFFFFF" stroke="#FFFFFF" stroke-width="12" stroke-linejoin="round"/>`
    + `<circle cx="${KX}" cy="${KY}" r="34" fill="#FFC83D" stroke="#FFFFFF" stroke-width="12"/>`
    + `<circle cx="${CX}" cy="${CY}" r="30" fill="#FF7A59" stroke="none"/>`,
  terminal: `<rect width="512" height="512" rx="114" fill="#14181A" stroke="none"/>`
    + steps(13).map((d) => `<path d="${tick(d, 150, 196)}" fill="none" stroke="${d <= FILL ? "#C8F53A" : "#3A433E"}" stroke-width="30" stroke-linecap="round"/>`).join("")
    + `<path d="M ${CX} ${CY} L ${NX} ${NY}" fill="none" stroke="#E6EBE8" stroke-width="26" stroke-linecap="round"/>`
    + `<rect x="${CX - 26}" y="${CY - 26}" width="52" height="52" fill="#C8F53A" stroke="none"/>`
    + `<rect x="${CX - 44}" y="404" width="88" height="30" fill="#C8F53A" stroke="none"/>`,
  barometer: `<rect width="512" height="512" rx="114" fill="#F4EFE4" stroke="none"/>`
    + `<circle cx="256" cy="256" r="214" fill="none" stroke="#1C1A15" stroke-width="16"/>`
    + `<circle cx="256" cy="256" r="190" fill="none" stroke="#1C1A15" stroke-width="6"/>`
    + steps(12).map((d, i) => `<path d="${tick(d, i % 3 === 0 ? 138 : 152, 174)}" fill="none" stroke="#1C1A15" stroke-width="${i % 3 === 0 ? 20 : 13}"/>`).join("")
    + `<path d="${arc(START, FILL, 116)}" fill="none" stroke="#1C1A15" stroke-width="28"/>`
    + `<path d="${needle(140, 19)}" fill="#B8402A" stroke="#B8402A" stroke-width="8" stroke-linejoin="round"/>`
    + `<circle cx="${CX}" cy="${CY}" r="26" fill="#1C1A15" stroke="none"/>`
    + `<circle cx="${CX}" cy="${CY}" r="9" fill="#F4EFE4" stroke="none"/>`,
  midnight: gauge({ tileTop: "#1B2430", tileFoot: "#0B0F14", trackInk: "#FFFFFF", trackOpacity: 0.14, fillInk: "#2BD19A", needleInk: "#FFFFFF", hubInk: "#2BD19A" }),
  sunset: gauge({ tileTop: "#FF9A5B", tileFoot: "#E2456B", trackInk: "#FFFFFF", trackOpacity: 0.3, fillInk: "#FFFFFF", needleInk: "#FFFFFF", hubInk: "#9E2346" }),
  ocean: gauge({ tileTop: "#3B8BF0", tileFoot: "#1C3FA8", trackInk: "#FFFFFF", trackOpacity: 0.3, fillInk: "#FFFFFF", needleInk: "#FFFFFF", hubInk: "#16307F" }),
  paper: `<rect x="6" y="6" width="500" height="500" rx="110" fill="#FFFFFF" stroke="#DADFDC" stroke-width="12"/>`
    + `<path d="${arc(START, END, R)}" fill="none" stroke="#E4E8E6" stroke-width="46" stroke-linecap="round"/>`
    + `<path d="${arc(START, FILL, R)}" fill="none" stroke="#14201B" stroke-width="46" stroke-linecap="round"/>`
    + `<path d="${needle(126, 22)}" fill="#14201B" stroke="#14201B" stroke-width="10" stroke-linejoin="round"/>`
    + `<circle cx="${CX}" cy="${CY}" r="24" fill="#139A6F" stroke="none"/>`,
};

/** In the order Settings offers them; the first is the app's own. */
export const APP_ICONS = [
  { id: "jade", name: "Jade", note: "The usual one" },
  { id: "violet", name: "Violet", note: "Pocket" },
  { id: "terminal", name: "Terminal", note: "Console" },
  { id: "barometer", name: "Barometer", note: "Almanac" },
  { id: "midnight", name: "Midnight", note: "" },
  { id: "sunset", name: "Sunset", note: "" },
  { id: "ocean", name: "Ocean", note: "" },
  { id: "paper", name: "Paper", note: "" },
];
export const DEFAULT_ICON = "jade";
/** The choice that follows the style in use. */
export const MATCH = "match";
/** Each style's own icon, for Match style. */
export const STYLE_ICON = { classic: "jade", pocket: "violet", console: "terminal", almanac: "barometer" };

const known = (id) => Object.hasOwn(DRAWN, id);

/**
 * The icon a choice comes to under a style: the one picked, the style's own
 * for Match style, or the usual one when nothing (or nothing known) is picked.
 */
export const iconFor = (choice, lookId) => {
  if (choice === MATCH) return STYLE_ICON[lookId] ?? DEFAULT_ICON;
  return known(choice) ? choice : DEFAULT_ICON;
};

/** What an icon is drawn with, inside a 512 by 512 view; `uid` keeps its
 *  gradient apart from another copy's. */
export const iconBody = (id, uid = id) => (DRAWN[known(id) ? id : DEFAULT_ICON]).replaceAll("$", `ai-${uid}`);

/** The icon as a whole SVG file. */
export const iconSvg = (id) =>
  `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 512 512" width="512" height="512">${iconBody(id)}</svg>`;

const svgUrl = (id) => `data:image/svg+xml,${encodeURIComponent(iconSvg(id))}`;

/** The icon as a PNG, for a window that does not take SVG. */
const pngUrl = (id, size = 256) => new Promise((resolve) => {
  try {
    const img = new Image();
    img.onload = () => {
      try {
        const canvas = document.createElement("canvas");
        canvas.width = size; canvas.height = size;
        canvas.getContext("2d").drawImage(img, 0, 0, size, size);
        resolve(canvas.toDataURL("image/png"));
      } catch { resolve(null); }
    };
    img.onerror = () => resolve(null);
    img.src = svgUrl(id);
  } catch { resolve(null); }
});

/**
 * Show this icon on the tab and, in the desktop app, on the window and its
 * taskbar button (desktop/preload.js; a copy older than 1.16 has no way to,
 * and keeps the one it was built with).
 */
export async function showIcon(id, doc = globalThis.document) {
  if (!doc?.head) return;
  const href = svgUrl(id);
  const links = [...doc.querySelectorAll('link[rel="icon"]')];
  if (!links.length) {
    const link = doc.createElement("link");
    link.rel = "icon";
    doc.head.append(link);
    links.push(link);
  }
  for (const link of links) {
    link.type = "image/svg+xml";
    link.removeAttribute("sizes");
    link.href = href;
  }
  const shell = globalThis.meterShell;
  if (typeof shell?.setIcon !== "function") return;
  const png = await pngUrl(id);
  try { if (png) shell.setIcon(png); } catch { /* the shell's business, never the page's */ }
}
