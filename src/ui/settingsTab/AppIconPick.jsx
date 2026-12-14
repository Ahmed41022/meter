import { useId } from "react";
import { APP_ICONS, DEFAULT_ICON, MATCH, STYLE_ICON, iconBody } from "../appIcon.js";

const Picture = ({ id, size }) => {
  const uid = useId().replace(/[^a-zA-Z0-9]/g, "");
  return (
    <svg className="app-icon" viewBox="0 0 512 512" width={size} height={size} aria-hidden="true" focusable="false"
         dangerouslySetInnerHTML={{ __html: iconBody(id, uid) }} />
  );
};

/**
 * The app icon, per device: one of the set, or Match style, which takes the
 * icon of whichever style is in use. Nothing picked reads as the usual one.
 */
export default function AppIconPick({ icon, look, onIcon }) {
  const current = icon || DEFAULT_ICON;
  return (
    <div className="icon-pick">
      <div className="icon-pick-head">
        <span className="icon-pick-title" id="app-icon-title">App icon</span>
        <span className="icon-pick-sub">On the window, the taskbar and the browser tab</span>
      </div>
      <div className="icon-grid" role="radiogroup" aria-labelledby="app-icon-title">
        <button role="radio" aria-checked={current === MATCH} className={"icon-opt" + (current === MATCH ? " on" : "")}
                onClick={() => onIcon(MATCH)}>
          <span className="icon-four" aria-hidden="true">
            {["violet", "terminal", "barometer", "jade"].map((id) => <Picture key={id} id={id} size={22} />)}
          </span>
          <span className="icon-name">Match style</span>
          <span className="icon-note">Now {APP_ICONS.find((i) => i.id === (STYLE_ICON[look] ?? DEFAULT_ICON)).name}</span>
        </button>
        {APP_ICONS.map((i) => (
          <button key={i.id} role="radio" aria-checked={current === i.id}
                  className={"icon-opt" + (current === i.id ? " on" : "")} onClick={() => onIcon(i.id)}>
            <Picture id={i.id} size={48} />
            <span className="icon-name">{i.name}</span>
            {i.note && <span className="icon-note">{i.note}</span>}
          </button>
        ))}
      </div>
    </div>
  );
}
