import { formatMoney } from "../../domain/money.js";
import { convertFigures } from "../../domain/fx.js";
import { useMoney } from "../useMoney.js";
import { moneyText } from "../fxMoney.js";

const NAME = { day: "day", week: "week", month: "month", year: "year" };

/** What the period's campaign money was as a share of what it earned, or null
 *  where that cannot be said honestly: the figures are in different currencies
 *  and cannot be converted into one. */
const shareOf = (fx, bonus, earned) => {
  const total = {};
  for (const [cur, c] of Object.entries(earned)) total[cur] = c;
  const { settings } = fx;
  const currencies = Object.keys(bonus);
  if (settings.choice !== "earned" && settings.fxOn && settings.rates) {
    const a = convertFigures(bonus, settings.choice, settings.rates);
    const b = convertFigures(total, settings.choice, settings.rates);
    if (a.cents !== null && b.cents > 0) return a.cents / b.cents;
  }
  if (currencies.length === 1 && Object.keys(total).length === 1 && total[currencies[0]] > 0) {
    return bonus[currencies[0]] / total[currencies[0]];
  }
  return null;
};

/**
 * One line under the Overview's headline: what campaigns brought in over the
 * period on show, how much of the earnings that was, and the way to them.
 * Nothing at all where they brought in nothing.
 */
export default function CampaignLine({ period, offset, label, bonus, earned, onOpenCampaigns }) {
  const fx = useMoney();
  const entries = Object.entries(bonus ?? {}).filter(([, c]) => c);
  if (!entries.length) return null;
  const d = fx.show(Object.fromEntries(entries));
  const money = d.mode === "converted"
    ? `${d.approx ? "≈ " : ""}${formatMoney(d.cents, d.cur)}` : moneyText(d);
  const share = shareOf(fx, Object.fromEntries(entries), earned);
  const when = offset === 0 && NAME[period] ? `this ${NAME[period]}` : period === "all" ? "in all" : label.toLowerCase();
  return (
    <p className="cmp-line">
      <span>From campaigns {when}:</span>{" "}
      <strong>{money}</strong>{" "}
      {share !== null && <><span>· {Math.round(share * 100)}% of earnings</span>{" "}</>}
      {onOpenCampaigns && (
        <>
          <span>·</span>{" "}
          <button type="button" className="linkish" onClick={onOpenCampaigns}>View campaigns</button>
        </>
      )}
    </p>
  );
}
