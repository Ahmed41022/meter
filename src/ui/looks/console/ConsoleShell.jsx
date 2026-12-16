import { useEffect, useState } from "react";
import LiveDot, { liveTitle } from "../../LiveDot.jsx";
import { elapsedMs } from "../../../domain/time.js";
import { formatDuration } from "../../../domain/money.js";
import { stopWorkSession } from "../../../domain/workSession.js";
import TaskBoard from "./TaskBoard.jsx";
import Palette from "./Palette.jsx";
import MeterMark from "../MeterMark.jsx";

/**
 * Console: dark first, dense, keyboard friendly.
 *
 * A rail of icons down the side (along the bottom on a phone), a top bar with
 * where you are and the command bar (Ctrl K), and a status line along the foot
 * saying what is recording. Its own Tasks tab shows every task as a board; the
 * other screens are the shared ones (see App.jsx), dressed by console/css.js.
 */
const ICON = {
  today: <><circle cx="12" cy="13" r="8" /><path d="M12 9v4l3 2M9 2h6" /></>,
  tasks: <><rect x="3" y="4" width="5" height="16" rx="1.5" /><rect x="10" y="4" width="5" height="11" rx="1.5" /><rect x="17" y="4" width="4" height="7" rx="1.5" /></>,
  work: <><rect x="3" y="3" width="7" height="7" rx="1.5" /><rect x="14" y="3" width="7" height="7" rx="1.5" /><rect x="3" y="14" width="7" height="7" rx="1.5" /><rect x="14" y="14" width="7" height="7" rx="1.5" /></>,
  payments: <><rect x="3" y="6" width="18" height="13" rx="2" /><path d="M3 10h18M7 15h4" /></>,
  campaigns: <><ellipse cx="9" cy="7" rx="6" ry="3" /><path d="M3 7v4c0 1.7 2.7 3 6 3s6-1.3 6-3V7" /><path d="M3 11v4c0 1.7 2.7 3 6 3 1 0 1.9-.1 2.7-.3" /><path d="M18 13v8M14 17h8" /></>,
  overview: <path d="M4 20V10M10 20V4M16 20v-7M21 20H3" />,
  life: <path d="M12 20s-7-4.4-7-10a4 4 0 0 1 7-2.6A4 4 0 0 1 19 10c0 5.6-7 10-7 10z" />,
  settings: <><circle cx="12" cy="12" r="3" /><path d="M12 2v3M12 19v3M4.2 4.2l2.1 2.1M17.7 17.7l2.1 2.1M2 12h3M19 12h3M4.2 19.8l2.1-2.1M17.7 6.3l2.1-2.1" /></>,
  search: <><circle cx="11" cy="11" r="7" /><path d="M20 20l-3.5-3.5" /></>,
};
const Icon = ({ k }) => <svg viewBox="0 0 24 24" aria-hidden="true">{ICON[k]}</svg>;

const TABS = [
  ["today", "Track"], ["tasks", "Tasks"], ["work", "Projects"], ["payments", "Pay"],
  ["campaigns", "Bonus"], ["overview", "Stats"], ["life", "Life"], ["settings", "Setup"],
];
const labelOf = (key) => TABS.find(([k]) => k === key)?.[1] ?? "";

export default function ConsoleShell({ ui }) {
  const { screen, project, now } = ui;
  const [palette, setPalette] = useState(false);
  const tab = TABS.some(([k]) => k === ui.tab) ? ui.tab : "today";
  const go = (key) => { ui.closeProject(); ui.setTab(key); globalThis.scrollTo?.({ top: 0 }); };

  useEffect(() => {
    const onKey = (e) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "k") {
        e.preventDefault();
        setPalette((open) => !open);
      }
    };
    globalThis.addEventListener?.("keydown", onKey);
    return () => globalThis.removeEventListener?.("keydown", onKey);
  }, []);

  const commands = [
    ...TABS.map(([key, label]) => ({ id: `tab:${key}`, group: "Go to", label, run: () => go(key) })),
    ...ui.meters.map(({ session, project: owner }) => ({
      id: `stop:${session.id}`, group: "Running", label: `Stop ${owner.name}`,
      run: () => ui.commit((s) => stopWorkSession(s, session.id, Date.now())),
    })),
    ...ui.projects.map((p) => ({
      id: `open:${p.id}`, group: p.offClock ? "Life" : "Projects", label: p.name, run: () => ui.openProject(p.id),
    })),
  ];

  const body = project ? screen.project()
    : tab === "today" ? screen.today()
    : tab === "tasks" ? <TaskBoard projects={ui.projects} state={ui.state} paid={ui.paidTasks} sessions={ui.state.sessions} now={now} onOpen={ui.openProject} onMove={ui.moveTasks} />
    : tab === "overview" ? screen.overview()
    : tab === "payments" ? screen.payments()
    : tab === "campaigns" ? screen.campaigns()
    : tab === "settings" ? screen.settings()
    : screen.projects(tab);

  const main = ui.meters[0] ?? null;

  return (
    <>
      <div className="titlebar print-hide" aria-hidden="true" />
      <div className="cs">
        <nav className="cs-rail print-hide" role="tablist" aria-label="Views">
          <MeterMark look="console" className="cs-logo" />
          {TABS.map(([key, label]) => (
            <button key={key} role="tab" aria-selected={tab === key && !project} title={liveTitle(key, label, ui.boostLive)}
                    className={"cs-ri" + (tab === key ? " on" : "")} onClick={() => go(key)}>
              <Icon k={key} /><small>{label}</small>
              {key === "campaigns" && ui.boostLive && <LiveDot />}
            </button>
          ))}
        </nav>

        <header className="cs-top print-hide">
          <span className="cs-crumb" key={ui.screenKey}>
            {project ? (
              <>
                <button className="cs-crumb-back" onClick={() => ui.closeProject()}>{labelOf(tab)}</button>
                <span className="cs-sep"> / </span>{project.name}
              </>
            ) : <><span className="cs-sep">meter / </span>{labelOf(tab)}</>}
          </span>
          <button className="cs-cmd" onClick={() => setPalette(true)} aria-label="Open the command bar">
            <Icon k="search" /><span className="cs-cmd-text">Jump to…</span><span className="cs-kbd">Ctrl K</span>
          </button>
        </header>

        <main className="cs-body">
          {tab === "today" && !project ? <div className="cs-track">{ui.runningCards}</div> : ui.runningBars}
          {ui.notices}
          <div className={"cs-screen cs-" + (project ? "project" : tab)} key={ui.screenKey}>{body}</div>
          <div className="cs-foot-m">{ui.foot}</div>
        </main>

        <footer className="cs-status print-hide">
          {main ? (
            <button className="cs-rec" onClick={() => ui.openProject(main.project.id)}>
              <i aria-hidden="true" />REC <span className="num">{formatDuration(ui.sessionMs?.(main.session) ?? elapsedMs(main.session, now))}</span>
              <span className="cs-rec-name">{main.project.name}</span>
            </button>
          ) : <span className="cs-idle">idle · nothing recording</span>}
          <span className="cs-status-r">{ui.foot}</span>
        </footer>
      </div>
      {palette && <Palette commands={commands} onClose={() => setPalette(false)} />}
      {ui.toast}
    </>
  );
}
