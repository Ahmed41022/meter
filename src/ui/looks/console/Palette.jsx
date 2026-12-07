import { useEffect, useRef, useState } from "react";

/**
 * Console's command bar (Ctrl K): type to jump to a tab, open a project, or
 * stop what is running. Every command is something the app can already do;
 * this is only a faster way to reach it.
 */
export default function Palette({ commands, onClose }) {
  const [query, setQuery] = useState("");
  const [at, setAt] = useState(0);
  const input = useRef(null);
  useEffect(() => { input.current?.focus(); }, []);

  const words = query.trim().toLowerCase().split(/\s+/).filter(Boolean);
  const shown = commands.filter((c) => words.every((w) => `${c.group} ${c.label}`.toLowerCase().includes(w)));
  const pick = Math.min(at, Math.max(0, shown.length - 1));
  const run = (c) => { onClose(); c.run(); };

  const onKey = (e) => {
    if (e.key === "Escape") { e.preventDefault(); onClose(); }
    else if (e.key === "ArrowDown") { e.preventDefault(); setAt((pick + 1) % Math.max(1, shown.length)); }
    else if (e.key === "ArrowUp") { e.preventDefault(); setAt((pick - 1 + shown.length) % Math.max(1, shown.length)); }
    else if (e.key === "Enter" && shown[pick]) { e.preventDefault(); run(shown[pick]); }
  };

  let lastGroup = null;
  return (
    <>
      <button className="cs-scrim" aria-label="Close" onClick={onClose} />
      <div className="cs-palette" role="dialog" aria-label="Command bar">
        <input ref={input} className="cs-q" value={query} placeholder="Jump to a tab or project, or stop the meter…"
               aria-label="Command" onKeyDown={onKey}
               onChange={(e) => { setQuery(e.target.value); setAt(0); }} />
        <div className="cs-list" role="listbox">
          {shown.map((c, i) => {
            const head = c.group !== lastGroup ? <div className="cs-grp" key={`g:${c.group}`}>{c.group}</div> : null;
            lastGroup = c.group;
            return [head, (
              <button key={c.id} role="option" aria-selected={i === pick}
                      className={"cs-it" + (i === pick ? " on" : "")}
                      onMouseEnter={() => setAt(i)} onClick={() => run(c)}>
                {c.label}
                {c.hint && <span className="cs-kbd">{c.hint}</span>}
              </button>
            )];
          })}
          {!shown.length && <div className="cs-none">Nothing matches “{query}”.</div>}
        </div>
      </div>
    </>
  );
}
