import ClassicShell from "./classic/ClassicShell.jsx";
import PocketShell from "./pocket/PocketShell.jsx";
import { POCKET_CSS } from "./pocket/css.js";
import ConsoleShell from "./console/ConsoleShell.jsx";
import { CONSOLE_CSS } from "./console/css.js";
import AlmanacShell from "./almanac/AlmanacShell.jsx";
import { ALMANAC_CSS } from "./almanac/css.js";

/**
 * The styles the app can be drawn in, picked per device in Settings.
 *
 * A trial: the other styles live here only until one is chosen, and each sits
 * in a folder of its own so the ones not chosen can be taken out whole. Every
 * style is handed the same `ui` (see App.jsx): the same data, the same actions
 * and the same working screens. What a style owns is its navigation, how its
 * screens are arranged, and its colours and fonts (`css`, scoped to
 * `.mtr[data-look=<id>]`).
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
    home: "today", Shell: PocketShell, css: POCKET_CSS,
  },
  {
    id: "console", name: "Console", blurb: "Dense and keyboard first: a Tasks board and Ctrl K.",
    home: "today", Shell: ConsoleShell, css: CONSOLE_CSS,
  },
  {
    id: "almanac", name: "Almanac", blurb: "A daily paper: serif type, ruled pages, a front page.",
    home: "today", Shell: AlmanacShell, css: ALMANAC_CSS,
  },
];

export const DEFAULT_LOOK = "classic";

export const lookById = (id) => LOOKS.find((l) => l.id === id) ?? LOOKS[0];
