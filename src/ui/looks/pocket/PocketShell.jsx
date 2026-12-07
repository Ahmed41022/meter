import { useState } from "react";
import Wallet from "./Wallet.jsx";
import MeterMark from "../MeterMark.jsx";

/**
 * Pocket: bright and rounded, made for the phone first.
 *
 * A side bar of tabs on a wide screen and a bar along the bottom on a phone;
 * a big greeting over each screen; on Now, what is running drawn as a large
 * card. The screens themselves are the shared ones (see App.jsx), dressed by
 * pocket/css.js.
 */
const ICON = {
  today: <><circle cx="12" cy="13" r="8" /><path d="M12 9v4l3 2M9 2h6" /></>,
  work: <><rect x="3" y="7" width="18" height="13" rx="3" /><path d="M8 7V5a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2" /></>,
  payments: <><rect x="3" y="6" width="18" height="13" rx="3" /><path d="M16 12.5h2M3 10h18" /></>,
  overview: <path d="M3 12h4l3-8 4 16 3-8h4" />,
  life: <path d="M12 20s-7-4.4-7-10a4 4 0 0 1 7-2.6A4 4 0 0 1 19 10c0 5.6-7 10-7 10z" />,
  settings: <><circle cx="12" cy="12" r="3" /><path d="M12 2v3M12 19v3M4.2 4.2l2.1 2.1M17.7 17.7l2.1 2.1M2 12h3M19 12h3M4.2 19.8l2.1-2.1M17.7 6.3l2.1-2.1" /></>,
  more: <><circle cx="5" cy="12" r="1.5" /><circle cx="12" cy="12" r="1.5" /><circle cx="19" cy="12" r="1.5" /></>,
};
const Icon = ({ k }) => <svg viewBox="0 0 24 24" aria-hidden="true">{ICON[k]}</svg>;

const TABS = [
  ["today", "Now"], ["work", "Work"], ["payments", "Money"], ["overview", "Insights"],
  ["life", "Life"], ["settings", "Settings"],
];
/** On a phone the last two sit behind More. */
const BAR = ["today", "work", "payments", "overview"];

const greeting = (now) => {
  const h = new Date(now).getHours();
  return h < 5 ? "Working late" : h < 12 ? "Good morning" : h < 18 ? "Good afternoon" : "Good evening";
};

const HELLO = {
  work: ["Work", "Your projects"],
  life: ["Life", "Time just for you"],
  payments: ["Money", "Coming your way"],
  overview: ["Insights", "How it's going"],
  settings: ["Settings", "Make it yours"],
};

export default function PocketShell({ ui }) {
  const { screen, project, now } = ui;
  const [more, setMore] = useState(false);
  const tab = TABS.some(([k]) => k === ui.tab) ? ui.tab : "today";
  const go = (key) => { setMore(false); ui.closeProject(); ui.setTab(key); globalThis.scrollTo?.({ top: 0 }); };

  const [eyebrow, title] = tab === "today"
    ? [new Date(now).toLocaleDateString(undefined, { weekday: "long", day: "numeric", month: "long" }), greeting(now)]
    : HELLO[tab];

  const body = project ? screen.project()
    : tab === "today" ? screen.today()
    : tab === "overview" ? screen.overview()
    : tab === "payments" ? screen.payments()
    : tab === "settings" ? screen.settings()
    : screen.projects(tab);

  const nowTab = tab === "today" && !project;

  return (
    <>
      <div className="titlebar print-hide" aria-hidden="true" />
      <div className="pk">
        <aside className="pk-side print-hide">
          <span className="pk-logo"><MeterMark look="pocket" />Meter</span>
          <nav className="pk-nav" role="tablist" aria-label="Views">
            {TABS.map(([key, label]) => (
              <button key={key} role="tab" aria-selected={tab === key && !project}
                      className={"pk-navbtn" + (tab === key ? " on" : "")} onClick={() => go(key)}>
                <Icon k={key} />{label}
              </button>
            ))}
          </nav>
        </aside>

        <main className="pk-main">
          <div className="pk-inner">
            {project ? (
              <div className="pk-hello print-hide">
                <button className="pk-back" onClick={() => ui.closeProject()}>← {HELLO[tab]?.[0] ?? "Back"}</button>
              </div>
            ) : (
              <header className="pk-hello print-hide">
                <span className="pk-eyebrow">{eyebrow}</span>
                <h1>{title}</h1>
              </header>
            )}

            {nowTab ? (
              <div className="pk-now-top">
                <div className="pk-hero-wrap">
                  {ui.meters.length ? ui.runningBars : (
                    <div className="pk-hero pk-idle">
                      <span className="pk-label">On the clock</span>
                      <div className="pk-idle-title">Nothing running</div>
                      <div className="pk-idle-sub">Pick something below to start the meter.</div>
                    </div>
                  )}
                </div>
                <Wallet pay={ui.pay} now={now} onOpen={() => go("payments")} />
              </div>
            ) : ui.runningBars}

            {ui.notices}
            <div className={"pk-screen pk-" + (project ? "project" : tab)}>{body}</div>
            {ui.foot}
          </div>
        </main>
      </div>

      <nav className="pk-tabbar print-hide" aria-label="Views">
        {BAR.map((key) => (
          <button key={key} className={"pk-barbtn" + (tab === key && !more ? " on" : "")} onClick={() => go(key)}>
            <Icon k={key} />{TABS.find(([k]) => k === key)[1]}
          </button>
        ))}
        <button className={"pk-barbtn" + (more || !BAR.includes(tab) ? " on" : "")}
                aria-expanded={more} onClick={() => setMore((m) => !m)}>
          <Icon k="more" />{!BAR.includes(tab) && !more ? TABS.find(([k]) => k === tab)[1] : "More"}
        </button>
      </nav>
      {more && (
        <>
          <button className="pk-scrim" aria-label="Close" onClick={() => setMore(false)} />
          <div className="pk-more" role="menu">
            {TABS.filter(([k]) => !BAR.includes(k)).map(([key, label]) => (
              <button key={key} role="menuitem" className={"pk-moreitem" + (tab === key ? " on" : "")}
                      onClick={() => go(key)}>
                <Icon k={key} />{label}
              </button>
            ))}
          </div>
        </>
      )}
      {ui.toast}
    </>
  );
}
