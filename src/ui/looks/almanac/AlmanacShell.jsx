import { Fragment } from "react";
import LiveDot, { liveTitle } from "../../LiveDot.jsx";
import { PaydayBox, PaydayStrip } from "./Paydays.jsx";
import MeterMark from "../MeterMark.jsx";
import Tasks from "./Tasks.jsx";

/**
 * Almanac: the app as a daily paper.
 *
 * A masthead with the date, a row of section names under a double rule, what
 * is running as a dark ribbon across the very top, and serif type on paper.
 * Today is laid out as a front page with the money in a box beside it; the
 * Money pages open on a strip of the next paydays. The screens themselves are
 * the shared ones (see App.jsx), dressed by almanac/css.js.
 */
const TABS = [
  ["today", "Today"], ["work", "Work"], ["tasks", "Tasks"], ["payments", "Money"], ["campaigns", "Bonuses"], ["life", "Life"],
  ["overview", "Insights"], ["settings", "Settings"],
];

const HEAD = {
  work: ["Work", "Every project, what it has earned and where it stands."],
  tasks: ["Tasks", "Every task, by where it stands: open, in review, done, rejected."],
  payments: ["The money pages", "What is coming, what came, and what is still owed."],
  campaigns: ["Bonuses", "Rate boosts, task bonuses and targets: what is running and what each has paid."],
  life: ["Life", "The time that is yours: tracked, never billed."],
  overview: ["Insights", "How the weeks and months are going."],
  settings: ["Settings", "How the paper is printed, and where it is kept."],
};

const longDay = (t) => new Date(t).toLocaleDateString(undefined, {
  weekday: "long", day: "numeric", month: "long", year: "numeric",
});
const shortDay = (t) => new Date(t).toLocaleDateString(undefined, { weekday: "long", day: "numeric", month: "long" });
const dayOfYear = (t) => {
  const d = new Date(t);
  return Math.floor((d - new Date(d.getFullYear(), 0, 0)) / 86_400_000);
};

export default function AlmanacShell({ ui }) {
  const { screen, project, now, pay } = ui;
  const tab = TABS.some(([k]) => k === ui.tab) ? ui.tab : "today";
  const go = (key) => { ui.closeProject(); ui.setTab(key); globalThis.scrollTo?.({ top: 0 }); };

  const running = ui.meters.map((m) => m.project.name);
  const next = pay.due[0];
  const dek = [
    running.length
      ? `On the clock: ${running[0]}${running.length > 1 ? `, and ${running.length - 1} more` : ""}.`
      : "Nothing is on the clock.",
    next ? `The next payday is ${shortDay(next.at)}, from ${next.company}.` : "",
  ].filter(Boolean).join(" ");

  const page = project ? (
    <>
      <button className="al-back print-hide" onClick={() => ui.closeProject()}>
        ← {TABS.find(([k]) => k === tab)?.[1]}
      </button>
      {screen.project()}
    </>
  ) : tab === "today" ? (
    <div className="al-front">
      <div className="al-lead">
        <h1 className="al-h1">The day so far</h1>
        <p className="al-dek">{dek}</p>
        <div className="al-screen al-today">{screen.today()}</div>
      </div>
      <div className="al-side">
        <PaydayBox pay={pay} onOpen={() => go("payments")} />
      </div>
    </div>
  ) : (
    <>
      <h1 className="al-h1">{HEAD[tab][0]}</h1>
      <p className="al-dek">{HEAD[tab][1]}</p>
      {tab === "payments" && <PaydayStrip pay={pay} />}
      <div className={"al-screen al-" + tab}>
        {tab === "overview" ? screen.overview()
          : tab === "payments" ? screen.payments()
          : tab === "campaigns" ? screen.campaigns()
          : tab === "settings" ? screen.settings()
          : tab === "tasks" ? <Tasks projects={ui.projects} state={ui.state} paid={ui.paidTasks} sessions={ui.state.sessions} now={now} onOpen={ui.openProject} onMove={ui.moveTasks} />
          : screen.projects(tab)}
      </div>
    </>
  );

  return (
    <>
      <div className="titlebar print-hide" aria-hidden="true" />
      <div className="al">
        {ui.meters.length > 0 && <div className="al-ribbon print-hide">{ui.runningBars}</div>}
        <header className="al-mast print-hide">
          <div className="al-mast-top">
            <span className="al-brand"><MeterMark look="almanac" /><span>Meter<i>.</i></span></span>
            <span className="al-date">
              {longDay(now)}
              <small>No. {dayOfYear(now)}</small>
            </span>
          </div>
          <nav className="al-nav" role="tablist" aria-label="Views">
            {TABS.map(([key, label]) => (
              <button key={key} role="tab" aria-selected={tab === key && !project}
                      className={"al-navbtn" + (tab === key ? " on" : "")} onClick={() => go(key)}
                      title={key === "campaigns" && ui.boostLive ? liveTitle(key, label, true) : undefined}>
                {label}
                {key === "campaigns" && ui.boostLive && <LiveDot />}
              </button>
            ))}
          </nav>
        </header>
        <main className="al-main">
          {ui.notices}
          <Fragment key={ui.screenKey}>{page}</Fragment>
          {ui.foot}
        </main>
      </div>
      {ui.toast}
    </>
  );
}
