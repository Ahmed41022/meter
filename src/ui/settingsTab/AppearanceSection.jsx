import ThemeSwitch from "../ThemeSwitch.jsx";
import AppIconPick from "./AppIconPick.jsx";
import { MOTION_CHOICES } from "../motion.js";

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
export default function AppearanceSection({ theme, onTheme, looks = [], look, onLook, icon, onIcon, motion, onMotion }) {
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
      {onMotion && (
        <div className="motion-pick">
          <span className="eyebrow" id="motion-label">Motion</span>
          <div className="segmented" role="radiogroup" aria-labelledby="motion-label">
            {MOTION_CHOICES.map(([id, label, hint]) => (
              <button key={id} type="button" role="radio" aria-checked={motion === id} title={hint}
                      className={"seg" + (motion === id ? " on" : "")} onClick={() => onMotion(id)}>
                {label}
              </button>
            ))}
          </div>
          <p className="hint">
            {MOTION_CHOICES.find(([id]) => id === motion)?.[2]} On this device only. If your system is
            set to reduce motion, nothing moves whatever this says.
          </p>
        </div>
      )}
    </section>
  );
}
