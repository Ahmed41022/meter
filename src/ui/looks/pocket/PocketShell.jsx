import { useEffect, useRef, useState } from "react";
import LiveDot, { liveTitle } from "../../LiveDot.jsx";
import Wallet from "./Wallet.jsx";
import Tasks from "./Tasks.jsx";
import MeterMark from "../MeterMark.jsx";
import { SETTING, loadSetting, saveSetting } from "../../../storage/settings.js";

/**
 * Pocket: bright and rounded, made for the phone first.
 *
 * A rail of tabs down the side, each icon with its name under it, and a bar
 * along the bottom on a phone. The rail opens to the full menu with "Expand":
 * on a wide window it moves the page over and stays open (remembered on this
 * device); on a narrower one there is no room to move it, so it lays over the
 * page and closes once a tab is picked. With a mouse it also opens while the
 * pointer rests on it, over the page and without moving it, and closes when
 * the pointer leaves.
 * a big greeting over each screen; on Now, what is running drawn as a large
 * card. The screens themselves are the shared ones (see App.jsx), dressed by
 * pocket/css.js.
 */
const ICON = {
  today: <><circle cx="12" cy="13" r="8" /><path d="M12 9v4l3 2M9 2h6" /></>,
  work: <><rect x="3" y="7" width="18" height="13" rx="3" /><path d="M8 7V5a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2" /></>,
  tasks: <><path d="M9 6h11M9 12h11M9 18h11" /><path d="M4 6l1 1 2-2M4 12l1 1 2-2M4 18l1 1 2-2" /></>,
  payments: <><rect x="3" y="6" width="18" height="13" rx="3" /><path d="M16 12.5h2M3 10h18" /></>,
  overview: <path d="M3 12h4l3-8 4 16 3-8h4" />,
  campaigns: <><ellipse cx="9" cy="7" rx="6" ry="3" /><path d="M3 7v4c0 1.7 2.7 3 6 3s6-1.3 6-3V7" /><path d="M3 11v4c0 1.7 2.7 3 6 3 1 0 1.9-.1 2.7-.3" /><path d="M18 13v8M14 17h8" /></>,
  life: <path d="M12 20s-7-4.4-7-10a4 4 0 0 1 7-2.6A4 4 0 0 1 19 10c0 5.6-7 10-7 10z" />,
  settings: <><circle cx="12" cy="12" r="3" /><path d="M12 2v3M12 19v3M4.2 4.2l2.1 2.1M17.7 17.7l2.1 2.1M2 12h3M19 12h3M4.2 19.8l2.1-2.1M17.7 6.3l2.1-2.1" /></>,
  more: <><circle cx="5" cy="12" r="1.5" /><circle cx="12" cy="12" r="1.5" /><circle cx="19" cy="12" r="1.5" /></>,
  open: <><rect x="3" y="4" width="18" height="16" rx="4" /><path d="M9 4v16M14 10l2 2-2 2" /></>,
  close: <><rect x="3" y="4" width="18" height="16" rx="4" /><path d="M9 4v16M16 10l-2 2 2 2" /></>,
};
/** Wide enough for the open menu to move the page over rather than lie on it. */
const ROOMY = "(min-width: 1081px)";
const roomy = () => Boolean(globalThis.matchMedia?.(ROOMY).matches);
/** A mouse or a trackpad: something that can rest on the rail without a tap. */
const POINTER = "(any-hover: hover)";
/** How long the pointer rests before the rail opens, so crossing it on the way
 *  to the page does not flash the menu open. */
const HOVER_OPEN_MS = 180;
const Icon = ({ k }) => <svg viewBox="0 0 24 24" aria-hidden="true">{ICON[k]}</svg>;

const TABS = [
  ["today", "Now"], ["work", "Work"], ["tasks", "Tasks"], ["payments", "Money"], ["campaigns", "Bonuses"], ["overview", "Insights"],
  ["life", "Life"], ["settings", "Settings"],
];
/** On a phone the rest sit behind More. */
const BAR = ["today", "work", "tasks", "payments"];

/**
 * The round + button, on every screen. Where a screen has an "add" of its own
 * it does that, by pressing the shared screen's own button for it, so what it
 * does is exactly what that button does. Elsewhere (Money, Insights,
 * Settings) it opens a short menu of the things there are to add, each taking
 * you to its screen and pressing its button there.
 */
const ADD = {
  todo: { tab: "today", text: /^\+ Add a to-do$/, label: "To-do" },
  goal: { tab: "today", text: /^\+ Set goal$/, label: "Goal" },
  project: { tab: "work", text: /^New \w+$/, label: "Project" },
  area: { tab: "life", text: /^New \w+$/, label: "Life area" },
  time: { tab: null, text: /^add time$/, label: "Time" },
};
/** Each screen's own add, if it has one. */
const OWN = { today: "todo", work: "project", life: "area", project: "time" };
const MENU = ["todo", "project", "goal", "area"];

const findAdd = (text) => [...document.querySelectorAll(".pk-screen button")]
  .find((b) => text.test(b.textContent.trim()));
/** Press it once it is on the page: a tab just switched to draws a frame later. */
const pressWhenThere = (text, tries = 30) => {
  const b = findAdd(text);
  if (b) { b.scrollIntoView?.({ block: "center", behavior: "smooth" }); b.click(); return; }
  const later = globalThis.requestAnimationFrame ?? ((f) => setTimeout(f, 16));
  if (tries > 0) later(() => pressWhenThere(text, tries - 1));
};

function Fab({ screen, go }) {
  const [open, setOpen] = useState(false);
  const own = ADD[OWN[screen]];
  const [there, setThere] = useState(false);
  // Looked for after every render: a screen's button can come and go (the
  // to-do list's while one is being typed, a project's while its form is open).
  // eslint-disable-next-line react-hooks/exhaustive-deps -- on purpose: every render, and it only sets on a change.
  useEffect(() => {
    const has = !!(own && findAdd(own.text));
    if (has !== there) setThere(has);
  });
  useEffect(() => setOpen(false), [screen]);
  const add = (a) => {
    setOpen(false);
    if (a.tab && a.tab !== screen) go(a.tab);
    pressWhenThere(a.text);
  };
  // A screen whose own add is not on show just now (a form already open) gets no +.
  if (own && !there) return null;
  return (
    <>
      {open && (
        <>
          <button className="pk-scrim pk-fab-scrim" aria-label="Close" onClick={() => setOpen(false)} />
          <div className="pk-fab-menu" role="menu">
            {MENU.map((k) => (
              <button key={k} role="menuitem" className="pk-moreitem" onClick={() => add(ADD[k])}>
                <span className="pk-fab-plus" aria-hidden="true">+</span>{ADD[k].label}
              </button>
            ))}
          </div>
        </>
      )}
      <button className={"pk-fab print-hide" + (open ? " open" : "")} aria-expanded={own ? undefined : open}
              aria-label={own ? "Add: " + own.label : "Add"}
              onClick={() => (own ? add(own) : setOpen((o) => !o))}>
        <span aria-hidden="true">+</span>{own ? own.label : "Add"}
      </button>
    </>
  );
}

const greeting = (now) => {
  const h = new Date(now).getHours();
  return h < 5 ? "Working late" : h < 12 ? "Good morning" : h < 18 ? "Good afternoon" : "Good evening";
};

const HELLO = {
  work: ["Work", "Your projects"],
  tasks: ["Tasks", "Where each one stands"],
  life: ["Life", "Time just for you"],
  payments: ["Money", "Coming your way"],
  campaigns: ["Bonuses", "Boosts, task bonuses and targets"],
  overview: ["Insights", "How it's going"],
  settings: ["Settings", "Make it yours"],
};

export default function PocketShell({ ui }) {
  const { screen, project, now } = ui;
  const [more, setMore] = useState(false);
  // The menu opened on a wide window (kept), or laid over a narrow one (not).
  const [pinned, setPinned] = useState(() => loadSetting(SETTING.SIDE) === "open");
  const [peek, setPeek] = useState(false);
  // Opened by resting the pointer on the rail; see HOVER_OPEN_MS.
  const [hover, setHover] = useState(false);
  const hoverTimer = useRef(null);
  const restOn = () => {
    if (!globalThis.matchMedia?.(POINTER)?.matches) return;
    clearTimeout(hoverTimer.current);
    hoverTimer.current = setTimeout(() => setHover(true), HOVER_OPEN_MS);
  };
  const leave = () => { clearTimeout(hoverTimer.current); setHover(false); };
  useEffect(() => () => clearTimeout(hoverTimer.current), []);
  const tab = TABS.some(([k]) => k === ui.tab) ? ui.tab : "today";
  const go = (key) => {
    setMore(false); setPeek(false); leave();
    ui.closeProject(); ui.setTab(key); globalThis.scrollTo?.({ top: 0 });
  };
  const [wide, setWide] = useState(roomy);
  useEffect(() => {
    const media = globalThis.matchMedia?.(ROOMY);
    const on = () => { setWide(Boolean(media?.matches)); setPeek(false); };
    media?.addEventListener?.("change", on);
    return () => media?.removeEventListener?.("change", on);
  }, []);
  const open = wide ? pinned : peek;
  const toggleSide = () => {
    if (wide) {
      setPinned(!pinned);
      saveSetting(SETTING.SIDE, pinned ? null : "open");
    } else setPeek(!peek);
  };
  useEffect(() => {
    if (!peek) return undefined;
    const onKey = (e) => { if (e.key === "Escape") setPeek(false); };
    globalThis.addEventListener?.("keydown", onKey);
    return () => globalThis.removeEventListener?.("keydown", onKey);
  }, [peek]);

  const [eyebrow, title] = tab === "today"
    ? [new Date(now).toLocaleDateString(undefined, { weekday: "long", day: "numeric", month: "long" }), greeting(now)]
    : HELLO[tab];

  const body = project ? screen.project()
    : tab === "today" ? screen.today()
    : tab === "overview" ? screen.overview()
    : tab === "payments" ? screen.payments()
    : tab === "campaigns" ? screen.campaigns()
    : tab === "settings" ? screen.settings()
    : tab === "tasks" ? <Tasks projects={ui.projects} state={ui.state} paid={ui.paidTasks} sessions={ui.state.sessions} now={now} onOpen={ui.openProject} onMove={ui.moveTasks} />
    : screen.projects(tab);

  const nowTab = tab === "today" && !project;

  return (
    <>
      <div className="titlebar print-hide" aria-hidden="true" />
      <div className={"pk" + (pinned ? " pk-open" : "") + (peek ? " pk-peek" : "")
        + (hover && !open ? " pk-hover" : "") + (open || hover ? " pk-wide" : "")}>
        {peek && <button className="pk-sidescrim print-hide" aria-label="Close the menu" onClick={() => setPeek(false)} />}
        <aside className="pk-side print-hide" onMouseEnter={restOn} onMouseLeave={leave}>
          <span className="pk-logo"><MeterMark look="pocket" /><span className="pk-logo-word">Meter</span></span>
          <nav className="pk-nav" role="tablist" aria-label="Views">
            {TABS.map(([key, label]) => (
              <button key={key} role="tab" aria-selected={tab === key && !project}
                      className={"pk-navbtn" + (tab === key ? " on" : "")} title={liveTitle(key, label, ui.boostLive)} onClick={() => go(key)}>
                <Icon k={key} /><span className="pk-navword">{label}</span>
                {key === "campaigns" && ui.boostLive && <LiveDot />}
              </button>
            ))}
          </nav>
          <button className="pk-sidetoggle" aria-expanded={open} onClick={toggleSide}>
            <Icon k={open ? "close" : "open"} /><span className="pk-navword">{open ? "Collapse" : "Expand"}</span>
          </button>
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
                  {ui.meters.length ? ui.runningCards : (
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
            <div className={"pk-screen pk-" + (project ? "project" : tab)} key={ui.screenKey}>{body}</div>
            {ui.foot}
          </div>
        </main>
      </div>

      <Fab screen={project ? "project" : tab} go={go} />
      <nav className="pk-tabbar print-hide" aria-label="Views">
        {BAR.map((key) => (
          <button key={key} className={"pk-barbtn" + (tab === key && !more ? " on" : "")} onClick={() => go(key)}>
            <Icon k={key} />{TABS.find(([k]) => k === key)[1]}
          </button>
        ))}
        <button className={"pk-barbtn" + (more || !BAR.includes(tab) ? " on" : "")}
                aria-expanded={more} onClick={() => setMore((m) => !m)}>
          <Icon k="more" />{!BAR.includes(tab) && !more ? TABS.find(([k]) => k === tab)[1] : "More"}
          {ui.boostLive && <LiveDot />}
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
                {key === "campaigns" && ui.boostLive && <LiveDot />}
              </button>
            ))}
          </div>
        </>
      )}
      {ui.toast}
    </>
  );
}
