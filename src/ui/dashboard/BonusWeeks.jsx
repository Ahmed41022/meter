import { convertFigures } from "../../domain/fx.js";
import { formatMoney } from "../../domain/money.js";
import { useMoney } from "../useMoney.js";

/**
 * What bonuses brought in, week by week over the last eight: one bar a week,
 * rate boosts, task bonuses and targets stacked, the total over each. In the
 * display currency where one is chosen and the rates are known, or in the one
 * currency the bonuses were all in; where they are in several that cannot be
 * put together, nothing, rather than bars that add dollars to euros.
 */
const KINDS = [["boost", "Rate boosts"], ["task", "Task bonuses"], ["target", "Targets"]];

const short = (at) => new Date(at).toLocaleDateString(undefined, { day: "numeric", month: "short" });

/** One currency for every figure, and a way to read each in it, or null. */
const reader = (weeks, settings) => {
  if (settings.choice !== "earned" && settings.fxOn && settings.rates) {
    const read = (fig) => convertFigures(fig, settings.choice, settings.rates).cents;
    const ok = weeks.every((w) => KINDS.every(([k]) => read(w[k]) !== null));
    if (ok) return { currency: settings.choice, read };
  }
  const all = new Set(weeks.flatMap((w) => KINDS.flatMap(([k]) => Object.keys(w[k]).filter((c) => w[k][c]))));
  if (all.size !== 1) return null;
  const [currency] = all;
  return { currency, read: (fig) => fig[currency] ?? 0 };
};

export default function BonusWeeks({ weeks = [] }) {
  const { settings } = useMoney();
  if (!weeks.length) return null;
  const r = reader(weeks, settings);
  if (!r) return null;
  const bars = weeks.map((w) => {
    const parts = KINDS.map(([k]) => [k, r.read(w[k])]);
    return { ...w, parts, total: parts.reduce((sum, [, c]) => sum + c, 0) };
  });
  const top = Math.max(...bars.map((b) => b.total));
  if (top <= 0) return null;
  const used = KINDS.filter(([k]) => bars.some((b) => b.parts.find(([pk]) => pk === k)[1] > 0));
  return (
    <section className="sec bw" aria-label="Bonuses by week">
      <div className="sec-head"><span className="eyebrow">Bonuses by week</span></div>
      <div className="panel bw-panel">
        <div className="bw-chart">
          {bars.map((b) => (
            <div className="bw-col" key={b.from}
                 title={`Week of ${short(b.from)}: ${formatMoney(b.total, r.currency)}${b.parts.filter(([, c]) => c > 0)
                   .map(([k, c]) => `\n${KINDS.find(([kk]) => kk === k)[1]}: ${formatMoney(c, r.currency)}`).join("")}`}>
              <span className="bw-total">{b.total > 0 ? formatMoney(b.total, r.currency).replace(/\.00$/, "") : ""}</span>
              <div className="bw-well">
                <div className="bw-bar" style={{ height: `${(b.total / top) * 100}%` }}>
                  {b.parts.filter(([, c]) => c > 0).map(([k, c]) => (
                    <div key={k} className={`bw-part bw-${k}`} style={{ flexGrow: c }} />
                  ))}
                </div>
              </div>
              <span className="bw-week">{short(b.from)}</span>
            </div>
          ))}
        </div>
        <ul className="bw-key">
          {used.map(([k, label]) => <li key={k}><span className={`bw-dot bw-${k}`} aria-hidden="true" />{label}</li>)}
        </ul>
      </div>
    </section>
  );
}
