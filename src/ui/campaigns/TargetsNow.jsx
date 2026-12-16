import { CAMPAIGN, STATUS, localDay, statusOf } from "../../domain/campaigns.js";
import { dayText } from "../../domain/campaignView.js";
import { targetPace, targetProgress } from "../../domain/targets.js";
import { TargetRing } from "./parts.jsx";

/**
 * The targets running now, on the Now screen: each as a small ring with its
 * name, how far it has got and whether that is ahead of a steady pace, so the
 * pace is seen without opening Bonuses. Nothing where no target runs.
 */
export default function TargetsNow({ campaigns = [], projects = [], sessions = [], now, onOpenCampaigns = null }) {
  const running = campaigns.filter((c) => c.kind === CAMPAIGN.TARGET && statusOf(c, now) === STATUS.ACTIVE);
  if (!running.length) return null;
  const state = { projects, sessions };
  return (
    <section className="sec cmp-now" aria-label="Targets">
      <div className="sec-head">
        <span className="eyebrow">Targets</span>
        {onOpenCampaigns && <button type="button" className="linkish" onClick={onOpenCampaigns}>View bonuses</button>}
      </div>
      <div className="panel cmp-now-list">
        {running.map((c) => {
          const p = targetProgress(state, c, now);
          return (
            <TargetRing key={c.id} p={p} pace={targetPace(c, p, now)} measure={c.measure} small
                        title={c.name || "Target bonus"}
                        reached={p.reachedAt === null ? null : dayText(localDay(p.reachedAt))} />
          );
        })}
      </div>
    </section>
  );
}
