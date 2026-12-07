import ClassicShell from "./classic/ClassicShell.jsx";
import PocketShell from "./pocket/PocketShell.jsx";
import { POCKET_CSS } from "./pocket/css.js";
import { POCKET_LAYOUT } from "./pocket/layout.js";
import ConsoleShell from "./console/ConsoleShell.jsx";
import { CONSOLE_CSS } from "./console/css.js";
import { CONSOLE_LAYOUT } from "./console/layout.js";
import AlmanacShell from "./almanac/AlmanacShell.jsx";
import { ALMANAC_CSS } from "./almanac/css.js";
import { ALMANAC_LAYOUT } from "./almanac/layout.js";

/**
 * The styles the app can be drawn in, picked per device in Settings.
 *
 * A trial of layouts: each style has its own for now, and once one is chosen
 * every style keeps its colours, fonts and mark but takes that one layout.
 * So each folder keeps the two apart: `css.js` is the palette and type (and
 * the frame), `layout.js` how the shared screens are arranged, and the Shell
 * the navigation. Every style is handed the same `ui` (see App.jsx): the same
 * data, the same actions and the same working screens. All of it is scoped to
 * `.mtr[data-look=<id>]`.
 *
 * `home` is the tab a style opens on, and where switching to it lands.
 */
export const LOOKS = [
  {
    id: "classic", name: "Classic", blurb: "The look Meter has always had.",
    home: "today", Shell: ClassicShell, css: "",
  },
  {
    id: "pocket", name: "Pocket", blurb: "Bright and rounded, a tab bar on the phone.",
    home: "today", Shell: PocketShell, css: POCKET_CSS + POCKET_LAYOUT,
  },
  {
    id: "console", name: "Console", blurb: "Dense and keyboard first: a Tasks board and Ctrl K.",
    home: "today", Shell: ConsoleShell, css: CONSOLE_CSS + CONSOLE_LAYOUT,
  },
  {
    id: "almanac", name: "Almanac", blurb: "A daily paper: serif type, ruled pages, a front page.",
    home: "today", Shell: AlmanacShell, css: ALMANAC_CSS + ALMANAC_LAYOUT,
  },
];

export const DEFAULT_LOOK = "classic";

export const lookById = (id) => LOOKS.find((l) => l.id === id) ?? LOOKS[0];
