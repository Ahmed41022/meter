import LiveDot, { liveTitle } from "../LiveDot.jsx";

/**
 * The strip above the views: the app's name, and either the way back out of an
 * open project or the tabs that choose between the screens.
 */
export default function TopBar({ project, tab, setTab, setOpenProjectId, setFocusSession, boostLive = false }) {
  return (
    <div className="topbar print-hide">
      <span className="mark">Meter</span>
      {project
        ? <button className="linkbtn"
                  onClick={() => { setOpenProjectId(null); setFocusSession(null); }}>
            ← All projects
          </button>
        : <nav className="tabs" role="tablist" aria-label="Views">
            {[["today", "Today"], ["overview", "Overview"], ["payments", "Payments"], ["campaigns", "Bonuses"], ["work", "Work"], ["tasks", "Tasks"], ["life", "Life"], ["settings", "Settings"]].map(([key, label]) => (
              <button key={key} role="tab" aria-selected={tab === key}
                      className={"tab" + (tab === key ? " on" : "")}
                      onClick={() => setTab(key)}
                      title={key === "campaigns" && boostLive ? liveTitle(key, label, true) : undefined}>
                {label}
                {key === "campaigns" && boostLive && <LiveDot />}
              </button>
            ))}
          </nav>}
    </div>
  );
}
