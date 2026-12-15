import HelpLabel from "../Help.jsx";
import { PERIODS } from "../../domain/performance.js";
import {
  BY_COMPANY_ORDERS, BY_PROJECT_ORDERS, CARD_ORDERS, EARNINGS_ORDERS, LIFE_ORDERS,
  SESSION_ORDERS,
} from "../../domain/order.js";
import { NAMES } from "../dashboard/labels.js";
import { dayTurn } from "../../domain/hoursLeft.js";
import { clockOfMinutes } from "../goals/words.js";
import { BREAK_CHOICES, DEFAULT_BREAK_MIN } from "../../domain/workSession.js";

/** When a day can end: every half hour from the evening before to noon. */
const EVENING = 17 * 60;
const HALF = 30;
const span = (from, to) => Array.from({ length: (to - from) / HALF + 1 }, (_, i) => from + i * HALF);
const DAY_ENDS = [...span(EVENING, 23 * 60 + HALF), ...span(0, 12 * 60)];

const endsWords = (at) => {
  if (at === 0) return "Goals count each day from midnight to midnight.";
  return dayTurn(at) > 0
    ? `Goals count work until ${clockOfMinutes(at)} toward the day before. Every other screen still turns over at midnight, and pay goes by each client’s own clock.`
    : `Goals say how long is left until ${clockOfMinutes(at)}. Work after it still counts, until midnight.`;
};

/** "45 minutes", "1 hour", "1½ hours". */
const breakWords = (min) => {
  if (min < 60) return `${min} minutes`;
  const h = min / 60;
  const text = Number.isInteger(h) ? String(h) : h === Math.floor(h) + 0.5 ? `${Math.floor(h)}½` : h.toFixed(2);
  return `${text} hour${h === 1 ? "" : "s"}`;
};

/** One select per list: which order it opens in. Each label names its list,
 *  because "sorted by" alone would not say which screen it changes. */
const SORTS = [
  ["cardsSort", "Work projects open sorted by", CARD_ORDERS],
  ["lifeSort", "Life projects open sorted by", LIFE_ORDERS],
  ["byProjectSort", "Overview, By project, opens sorted by", BY_PROJECT_ORDERS],
  ["byCompanySort", "Overview, By company, opens sorted by", BY_COMPANY_ORDERS],
  ["earningsSort", "A project’s earnings open sorted by", EARNINGS_ORDERS],
  ["sessionsSort", "A project’s sessions open sorted by", SESSION_ORDERS],
];

/**
 * Choices about how screens open, and when a day ends, kept in the ledger so every device that
 * syncs agrees. The theme above is the opposite on purpose: what suits a phone
 * at night and a desktop at noon differ, so it stays per device.
 */
export default function DefaultsSection({
  overviewPeriod, onOverviewPeriod, sorts = {}, onSort, dayEndsAt = 0, onDayEndsAt,
  sessionBreakMin = DEFAULT_BREAK_MIN, onSessionBreakMin,
}) {
  return (
    <section className="settings-sec" aria-labelledby="settings-defaults">
      <h2 className="settings-title" id="settings-defaults">Defaults</h2>
      <div className="panel">
        <label className="field">
          <HelpLabel label="Overview opens on">
            These defaults are shared by every device that syncs. The theme is per device.
          </HelpLabel>
          <select className="inp" value={overviewPeriod}
                  onChange={(e) => onOverviewPeriod(e.target.value)}>
            <option value="last">The last one used on this device</option>
            {PERIODS.map((p) => <option key={p} value={p}>{NAMES[p]}</option>)}
          </select>
        </label>
        {SORTS.map(([key, label, orders]) => (
          <label className="field" key={key}>
            <span className="eyebrow">{label}</span>
            <select className="inp" value={sorts[key]}
                    onChange={(e) => onSort(key, e.target.value)}>
              {orders.map(([value, text]) => <option key={value} value={value}>{text}</option>)}
            </select>
          </label>
        ))}
        <label className="field">
          <span className="eyebrow">My day ends at</span>
          <select className="inp" value={dayEndsAt} onChange={(e) => onDayEndsAt(Number(e.target.value))}>
            {/* One another build set that is not on the half hour. */}
            {!DAY_ENDS.includes(dayEndsAt) && <option value={dayEndsAt}>{clockOfMinutes(dayEndsAt)}</option>}
            {DAY_ENDS.map((m) => (
              <option key={m} value={m}>{m === 0 ? "Midnight" : clockOfMinutes(m)}{dayTurn(m) > 0 ? ", next day" : ""}</option>
            ))}
          </select>
        </label>
        <div className="hint day-ends">{endsWords(dayEndsAt)}</div>
        <label className="field">
          <span className="eyebrow">A session ends after a break of</span>
          <select className="inp" value={sessionBreakMin}
                  onChange={(e) => onSessionBreakMin?.(Number(e.target.value))}>
            {!BREAK_CHOICES.includes(sessionBreakMin) && <option value={sessionBreakMin}>{breakWords(sessionBreakMin)}</option>}
            {BREAK_CHOICES.map((m) => <option key={m} value={m}>{breakWords(m)}</option>)}
          </select>
        </label>
        <div className="hint session-break">
          Switching tasks keeps the session going: its clock, money and goal carry on. It ends when you stop it, or
          after a pause or idle time longer than {breakWords(sessionBreakMin)}.
        </div>
      </div>
    </section>
  );
}
