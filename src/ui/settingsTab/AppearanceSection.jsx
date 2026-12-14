import ThemeSwitch from "../ThemeSwitch.jsx";
import AppIconPick from "./AppIconPick.jsx";

/**
 * How the app looks on THIS device.
 *
 * It used to sit in the footer of every screen. System is the default and
 * stays it; the other two exist because "what my OS is set to" and "what I
 * want to look at right now" are not the same question — least of all at 2am.
 * The choice is per device (see settings.js), so it is not part of the ledger
 * and does not sync.
 *
 * The style, where there is more than one to pick from, is the same kind of
 * choice: per device, and each style has its own light and dark. So is the
 * app icon, which can follow the style.
 */
export default function AppearanceSection({ theme, onTheme, looks = [], look, onLook, icon, onIcon }) {
  return (
    <section className="settings-sec" aria-labelledby="settings-appearance">
      <h2 className="settings-title" id="settings-appearance">Appearance</h2>
      <ThemeSwitch theme={theme} onChange={onTheme} />
      {looks.length > 1 && (
        <div className="look-pick" role="radiogroup" aria-label="Style">
          {looks.map((l) => (
            <button key={l.id} role="radio" aria-checked={look === l.id}
                    className={"look-opt" + (look === l.id ? " on" : "")}
                    onClick={() => onLook(l.id)}>
              <span className="look-name">{l.name}</span>
              <span className="look-blurb">{l.blurb}</span>
            </button>
          ))}
        </div>
      )}
      {onIcon && <AppIconPick icon={icon} look={look} onIcon={onIcon} />}
    </section>
  );
}
