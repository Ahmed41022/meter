import { useEffect, useRef, useState } from "react";

const keyOf = (i) => `Alt+${i + 1}`;

/**
 * "Switch to": the tasks a running meter can be moved to in one click, then
 * Other… for the full picker. `keys` says whether Alt+1 to Alt+4 are for THIS
 * meter (the main one); the hints are left off a meter they do not reach.
 *
 * `targets` come from `switchTargets`, the task just left first.
 */
export function SwitchRow({ targets, w, keys = false, onPick, onOther }) {
  return (
    <div className="swrow" role="group" aria-label={`Switch to another ${w.task}`}>
      <span className="eyebrow swrow-label">Switch to</span>
      {targets.map((t, i) => (
        <button key={t.id} type="button" className="sw-btn" onClick={() => onPick(t.id)}
                title={keys ? `${t.label} (${keyOf(i)})` : t.label}
                aria-keyshortcuts={keys ? keyOf(i) : undefined}>
          <span className="sw-name">{t.label}</span>
        </button>
      ))}
      <button type="button" className="sw-btn sw-other" onClick={onOther}>Other…</button>
      {keys && targets.length > 0 && (
        <span className="sw-hint" aria-hidden="true">Alt+1{targets.length > 1 ? `–${targets.length}` : ""}</span>
      )}
    </div>
  );
}

/**
 * The same choices as a small menu behind one "Switch" button, for the strip
 * that sits above every screen, which must not grow tall.
 */
export function SwitchMenu({ targets, w, keys = false, onPick, onOther }) {
  const [open, setOpen] = useState(false);
  const box = useRef(null);
  useEffect(() => {
    if (!open) return undefined;
    const away = (e) => { if (!box.current?.contains(e.target)) setOpen(false); };
    const esc = (e) => { if (e.key === "Escape") setOpen(false); };
    document.addEventListener("mousedown", away);
    document.addEventListener("keydown", esc);
    return () => {
      document.removeEventListener("mousedown", away);
      document.removeEventListener("keydown", esc);
    };
  }, [open]);
  const choose = (run) => () => { setOpen(false); run(); };
  return (
    <span className="sw-wrap" ref={box}>
      <button type="button" className="sw-trigger" aria-haspopup="menu" aria-expanded={open}
              title={`Switch to another ${w.task}`} onClick={() => setOpen(!open)}>
        Switch
      </button>
      {open && (
        <div className="sw-menu" role="menu" aria-label={`Switch to another ${w.task}`}>
          {targets.map((t, i) => (
            <button key={t.id} type="button" role="menuitem" className="sw-item"
                    title={keys ? `${t.label} (${keyOf(i)})` : t.label}
                    aria-keyshortcuts={keys ? keyOf(i) : undefined}
                    onClick={choose(() => onPick(t.id))}>
              <span className="sw-name">{t.label}</span>
              {keys && <span className="sw-key">{keyOf(i)}</span>}
            </button>
          ))}
          <button type="button" role="menuitem" className="sw-item sw-other" onClick={choose(onOther)}>
            <span className="sw-name">Other…</span>
          </button>
        </div>
      )}
    </span>
  );
}
