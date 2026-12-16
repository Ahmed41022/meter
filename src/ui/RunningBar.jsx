import { elapsedMs } from "../domain/time.js";
import { formatDuration, formatMoney, formatShortDuration } from "../domain/money.js";
import { rateFor, taskLabel } from "../domain/tasks.js";
import { acceptsTime, isOffClock } from "../domain/projects.js";
import { switchTargets } from "../domain/switchTask.js";
import { SwitchMenu, SwitchRow } from "./SwitchRow.jsx";
import { wordsFor } from "./words.js";
import { isIdle } from "../domain/sessions.js";
import { isCancelled, isPieceOnly } from "../domain/earnings.js";
import { breakMsOf, workSession } from "../domain/workSession.js";
import BoostBadge, { BoostBar } from "./BoostBadge.jsx";
import { boostNow } from "../domain/campaigns.js";
import { countdownMs, hoursText, minimumOf } from "../domain/minimum.js";

/**
 * What is running, from wherever you are.
 *
 * Until now the only way to see a live meter was to be standing on its
 * project, which meant the Overview could show a day's earnings while saying
 * nothing about the session adding to them as you read it.
 *
 * One strip per meter. Where several run at once the main one comes first, and
 * work running behind it says it is working in the background.
 *
 * It renders nothing at all when nothing is running. A strip that is always
 * there, saying "not tracking", is furniture — and this one sits above every
 * screen in the app, so it has to earn the row it occupies.
 */
export default function RunningBar({
  project, session, now, elsewhere = false, runningOn = null, onOpen, onStop,
  background = false, several = false, onMakeMain = null, sessions = [],
  card = false, main = false, onSwitch = null, onOther = null,
  price = (s) => rateFor(project, s), breakMs = breakMsOf(), campaigns = [],
}) {
  if (!project || !session) return null;

  const idling = isIdle(session);
  // The work session's time and money: every task since it was started, so a
  // switch does not start the clock again (workSession.js). Idle time is not
  // work; while idling the strip shows the idle sitting itself.
  const spell = idling ? null : workSession(sessions, session, now, breakMs, price, (s) => !isCancelled(s));
  const ms = spell ? spell.ms : elapsedMs(session, now);
  // A task with a minimum counts down to it, over every sitting it has had;
  // once there, the strip goes back to how long this sitting is.
  const least = minimumOf(project, session, sessions, now);
  const toGo = least !== null && least.leftMs > 0;
  const off = isOffClock(project);
  // Money is the point of the strip on billed work, and a lie on the rest:
  // idle time is not earnings, off-clock work has none, and piece-rate work
  // does not know what it made until an item is accepted.
  const showMoney = !idling && !off && !isPieceOnly(project);
  // A task held to a time limit says how much of it is left at full pay, and
  // once it is past it, what the time now pays.
  const terms = showMoney ? price.terms?.(session) : null;
  // A rate boost counting for this sitting right now (campaigns.js).
  const boost = showMoney ? boostNow(campaigns, project, session, price(session), now) : null;
  // What the boost has added to this work session so far, for the big card.
  const extra = boost && card && spell && price.boostCents
    ? spell.sittings.filter((s) => !isIdle(s)).reduce((sum, s) => sum + price.boostCents(s, spell.from ?? -Infinity, now, now, price.limit?.(s) ?? null), 0)
    : 0;
  // The words in `more` go on a phone, where the strip has no room for them.
  // Moving the meter to another task: a row in the big card, a menu in the
  // strip. Not on a project that takes no more time, and the Alt keys are only
  // for the main meter.
  const w = wordsFor(off);
  const canSwitch = Boolean(onSwitch && acceptsTime(project));
  const targets = canSwitch ? switchTargets({ sessions }, project, session.taskId ?? null, now) : [];
  const more = (text) => <span className="runbar-limit-more">{text}</span>;
  const limitTag = terms?.at == null ? null
    : terms.at > now ? <>{formatShortDuration(terms.at - now)} left{more(" at full pay")}</>
      : <>over{more(" the limit")} · {Math.round(terms.factor * 100)}%</>;

  return (
    <div className={"runbar" + (idling ? " idling" : "") + (background ? " behind" : "")
      + (several || least ? " tall" : "") + (card ? " card" : "") + (boost ? " boosted" : "")}>
      <span className="runbar-dot" aria-hidden="true" />
      <button className="runbar-what" onClick={() => onOpen(project.id)}>
        <span className="runbar-name">{project.name}</span>
        {session.taskId && (
          <span className="runbar-task" key={session.taskId}>{taskLabel(project, session.taskId)}</span>
        )}
      </button>
      <span className="runbar-time"
            title={least ? `${formatDuration(ms)} this session, ${formatDuration(least.doneMs)} of ${hoursText(least.ms)}h on the task` : undefined}>
        {formatDuration(toGo ? countdownMs(least.leftMs) : ms)}
      </span>
      {least && (
        <span className="runbar-limit">
          {toGo ? <>to go{more(` of ${hoursText(least.ms)}h`)}</> : <>{hoursText(least.ms)}h min met</>}
        </span>
      )}
      {showMoney && (
        <span className="runbar-amt">
          {formatMoney(spell ? spell.cents : 0, session.currency)}
          {extra > 0 && <span className="runbar-extra"> · +{formatMoney(extra, session.currency)} from the boost</span>}
        </span>
      )}
      {limitTag && (
        <span className={"runbar-limit" + (terms.at > now ? "" : " over")}>{limitTag}</span>
      )}
      {boost && <BoostBadge boost={boost} currency={session.currency} className="runbar-tag runbar-boost" compact={!card}
                            withLeft={!card || boost.leftMs === null} />}
      {card && <BoostBar boost={boost} />}
      {idling && <span className="runbar-tag">idle</span>}
      {/* A task whose clock ticks beside the one being worked. */}
      {background && (
        <span className="runbar-tag quiet" title="Working in background">
          {more("Working in ")}background
        </span>
      )}
      {/* Said out loud, because the strip is otherwise indistinguishable from
          a meter running here, and Stop reaches across either way. Named when
          that device has said so lately (Meter Sync's presence), which also
          says it is still there; otherwise only that it is another one. */}
      {elsewhere && (
        <span className="runbar-tag" title={runningOn ? `Started on ${runningOn}` : "Started on another device"}>
          {runningOn ? `on ${runningOn}` : "on another device"}
        </span>
      )}
      {onMakeMain && (
        <button className="linkish runbar-main" onClick={onMakeMain}>Make main</button>
      )}
      {canSwitch && !card && (
        <SwitchMenu targets={targets} w={w} keys={main} onPick={onSwitch} onOther={onOther} />
      )}
      <button className="runbar-stop" onClick={onStop}>Stop</button>
      {canSwitch && card && (
        <SwitchRow targets={targets} w={w} keys={main} onPick={onSwitch} onOther={onOther} />
      )}
    </div>
  );
}
