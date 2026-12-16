import { Fragment } from "react";
import TopBar from "../../app/TopBar.jsx";
import Tasks from "./Tasks.jsx";

/**
 * The app as it has always looked: the running bars, the tabs across the
 * top, the notices, one screen, and the footer.
 *
 * Every style gets the same `ui` (see App.jsx) and decides only where things
 * go; what the screens do, and every action, is shared.
 */
export default function ClassicShell({ ui }) {
  const { screen, tab, project } = ui;
  return (
    <>
      <div className="titlebar print-hide" aria-hidden="true" />
      <div className="wrap">
        {/* Above everything, because it is about right now and the rest of the
            page is about what has already happened. */}
        {ui.runningBars}
        <TopBar
          project={project} tab={tab} setTab={ui.setTab} setOpenProjectId={ui.setOpenProjectId}
          setFocusSession={ui.setFocusSession} boostLive={ui.boostLive}
        />
        {ui.notices}
        <Fragment key={ui.screenKey}>
        {project ? screen.project()
          : tab === "today" ? screen.today()
          : tab === "overview" ? screen.overview()
          : tab === "payments" ? screen.payments()
          : tab === "campaigns" ? screen.campaigns()
          : tab === "settings" ? screen.settings()
          : tab === "tasks" ? <Tasks projects={ui.projects} state={ui.state} paid={ui.paidTasks} sessions={ui.state.sessions} now={ui.now} onOpen={ui.openProject} onMove={ui.moveTasks} />
          : screen.projects(tab === "life" ? "life" : "work")}
        </Fragment>
      </div>
      {ui.foot}
      {ui.toast}
    </>
  );
}
