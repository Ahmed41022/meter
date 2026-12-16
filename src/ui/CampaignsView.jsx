import { useMemo, useState } from "react";
import { CAMPAIGN, STATUS, campaignCentsIn, localDay, statusOf, timeLeft } from "../domain/campaigns.js";
import {
  campaignItems, coverText, currencyOf, earnedBy, hoursText, leftOutText, leftText, plusMoney, sortedSection,
  termsText, windowText,
} from "../domain/campaignView.js";
import { StatTile } from "./charts.jsx";
import { useMoney } from "./useMoney.js";
import { moneyText } from "./fxMoney.js";
import Manage from "./campaigns/Manage.jsx";
import { KindIcon, TargetRing } from "./campaigns/parts.jsx";
import WeekStrip from "./campaigns/WeekStrip.jsx";
import { targetPace, targetProgress } from "../domain/targets.js";
import { dayText } from "../domain/campaignView.js";

/**
 * The Bonuses tab: every bonus, a rate boost, a task bonus or a target, in
 * sections for what is running, what is coming and what is over, with what
 * each has brought in, and a Manage view opened inline on the card (so it
 * works on a phone) to leave a day, a task or a project out of it.
 * Bonuses are made in a project's settings. Above them, the week, with the
 * hours each rate boost runs.
 */
const SECTIONS = [
  [STATUS.ACTIVE, "Active"], [STATUS.UPCOMING, "Upcoming"], [STATUS.ENDED, "Ended"],
];

function Card({ item, status, earned, open, onToggle, ctx }) {
  const { projects, now, fmt } = ctx;
  const cur = currencyOf(item, projects);
  const when = windowText(item, now);
  const out = leftOutText(item);
  const money = plusMoney(ctx.show, earned.figures);
  return (
    <article className={"panel cmp-card" + (status === STATUS.ENDED ? " is-ended" : "")}>
      <div className="cmp-head">
        <div className="cmp-id">
          <div className="cmp-name"><KindIcon kind={item.kind} /><span>{item.name}</span>
            {item.own && <span className="tag">Project bonus</span>}</div>
          <div className="cmp-cover">{coverText(item, projects)}</div>
        </div>
        <button type="button" className="btn" aria-expanded={open} onClick={onToggle}>
          {open ? "Close" : "Manage"}
        </button>
      </div>
      <div className="cmp-terms">{termsText(item, cur)}</div>
      {item.kind === CAMPAIGN.TARGET && (() => {
        const p = targetProgress(ctx.live, item, now);
        return <TargetRing p={p} pace={targetPace(item, p, now)} measure={item.measure}
                           reached={p.reachedAt === null ? null : dayText(localDay(p.reachedAt))} />;
      })()}
      <div className="cmp-meta">
        <span>{when.line}</span>
        {when.left && <span className="cmp-left">{when.left}</span>}
      </div>
      <div className="cmp-earned">
        {money ? `${money} so far` : "Nothing earned yet"}
        {item.kind === CAMPAIGN.RATE && earned.ms > 0 && ` · ${hoursText(earned.ms)}`}
      </div>
      {out && <div className="cmp-quiet">{out}</div>}
      {open && <Manage item={item} state={ctx.live} now={now} price={ctx.price} acts={ctx.acts} cur={cur}
                       fmt={fmt} onOpenProject={ctx.onOpenProject} onClose={onToggle} />}
    </article>
  );
}

export default function CampaignsView({
  campaigns = [], state, projects = [], price, now: clock, actions, onOpenProject, onOpenWork,
}) {
  // The app's clock moves on a slow tick while nothing runs; ending a campaign
  // "now" must show at once, so this screen never reads an earlier time than the wall's.
  const now = Math.max(clock, Date.now());
  const { show, fmt } = useMoney();
  const [openId, setOpenId] = useState(null);
  const minute = Math.floor(now / 60_000);
  const live = useMemo(() => ({ ...state, projects }), [state, projects]);
  const items = useMemo(() => campaignItems(campaigns, projects), [campaigns, projects]);

  // eslint-disable-next-line react-hooks/exhaustive-deps -- `now` as the minute.
  const figures = useMemo(() => new Map(items.map((c) => [c.id, earnedBy(live, c, now, price)])), [
    live, items, price, minute,
  ]);
  // eslint-disable-next-line react-hooks/exhaustive-deps -- `now` as the minute.
  const total = useMemo(() => campaignCentsIn(live, -Infinity, Infinity, now, price), [live, price, minute]);

  if (items.length === 0) {
    return (
      <div className="panel cmp-empty">
        <p className="cmp-empty-title">No bonuses yet</p>
        <p>
          Bonuses are added in a project&apos;s settings: a rate boost for a stretch of hours, a bonus for
          tasks, or a target. They are listed here once they exist.
        </p>
        <button type="button" className="linkish" onClick={onOpenWork}>Open Work</button>
      </div>
    );
  }

  const active = items.filter((c) => statusOf(c, now) === STATUS.ACTIVE);
  const soonest = active
    .map((c) => [c, timeLeft(c, now)]).filter(([, left]) => left !== null)
    .sort((a, b) => a[1] - b[1])[0];
  const totalShown = Object.keys(total).length ? moneyText(show(total)) : "—";

  return (
    <>
      <div className="tiles cmp-tiles">
        <StatTile label="Earned from bonuses" value={totalShown} sub="all time" />
        <StatTile label="Active" value={active.length} sub={active.length === 1 ? "bonus running" : "bonuses running"} />
        <StatTile label="Ending soonest"
                  value={soonest ? leftText(soonest[1]).replace(" left", "") : "—"}
                  sub={soonest ? soonest[0].name : "nothing has an end date"} />
      </div>
      <WeekStrip campaigns={items} now={now} />
      {SECTIONS.map(([status, title]) => {
        const list = sortedSection(items, status, now);
        if (!list.length) return null;
        return (
          <section className="sec cmp-sec" key={status} aria-label={title}>
            <div className="sec-head"><span className="eyebrow">{title}</span><span className="cmp-count">{list.length}</span></div>
            <div className="cmp-list">
              {list.map((item) => (
                <Card key={item.id} item={item} status={status} earned={figures.get(item.id)}
                      open={openId === item.id} onToggle={() => setOpenId(openId === item.id ? null : item.id)}
                      ctx={{ projects, now, fmt, show, live, price, acts: actions, onOpenProject }} />
              ))}
            </div>
          </section>
        );
      })}
    </>
  );
}
