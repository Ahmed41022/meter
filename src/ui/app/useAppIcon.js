import { useEffect, useRef } from "react";
import { MATCH, STYLE_ICON, iconFor, showIcon } from "../appIcon.js";

/**
 * Puts the app icon picked on this device on the tab and the desktop window,
 * and says which icon a style's menu should draw in place of its own mark:
 * null where it keeps its own (nothing picked, Match style, or the style's own
 * icon picked).
 *
 * With nothing picked the page is left as it loaded, with the usual icon; only
 * a pick, or going back from one, changes it.
 */
export function useAppIcon(choice, lookId) {
  const icon = iconFor(choice, lookId);
  const touched = useRef(Boolean(choice));
  useEffect(() => {
    if (choice) touched.current = true;
    if (!touched.current) return;
    showIcon(icon);
  }, [icon, choice]);
  if (!choice || choice === MATCH || STYLE_ICON[lookId] === icon) return null;
  return icon;
}
