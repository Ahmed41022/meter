import {
  CAMPAIGN, addCampaign, endCampaign, liveCampaigns, removeCampaign, restoreCampaign, setDayCounted,
  setProjectCounted, setTaskCounted, taskKey, updateCampaign,
} from "../../domain/campaigns.js";
import { setTaskInCampaign } from "../../domain/settle.js";
import { uid } from "./shared.js";
import { askToNotify } from "../notify.js";

/**
 * What the screens do to bonus campaigns (domain/campaigns.js): add, change,
 * end, delete with Undo, and count a day, a task or a project for one, or
 * leave it out. A project's own task bonuses stay in its settings (bonuses.js);
 * leaving a task out of one goes through here too, since a task bonus's line
 * has to go with it.
 */
export function campaignActions({ commit, flash, stateRef }) {
  const now = () => Date.now();
  return {
    /** A new campaign. Returns its id, or null where it could not pay anything. */
    onAddCampaign: (campaign) => {
      const id = campaign.id ?? uid();
      const before = stateRef.current;
      const after = addCampaign(before, { ...campaign, id }, now());
      if (after === before) return null;
      // Its reminders (useCampaignReminders.js) need the system's leave, and a
      // browser only asks while the person is clicking.
      askToNotify();
      commit(() => after);
      return id;
    },
    onUpdateCampaign: (id, patch) => commit((s) => updateCampaign(s, id, patch)),
    onEndCampaign: (id) => commit((s) => endCampaign(s, id, now())),
    onRemoveCampaign: (id) => {
      commit((s) => removeCampaign(s, id, now()));
      flash("Campaign deleted.", "Undo", () => commit((s) => restoreCampaign(s, id)));
    },
    onSetDayCounted: (id, day, on) => commit((s) => setDayCounted(s, id, day, on)),
    onSetProjectCounted: (id, projectId, on) => commit((s) => setProjectCounted(s, id, projectId, on)),
    /**
     * Count a task for a campaign again, or leave it out. A rate boost or a
     * target only notes it (a target's line follows by itself); a task bonus (a company's, or a project's own `bonusId`) also
     * takes away, or writes back, the task's line.
     */
    onSetTaskCounted: (campaignId, projectId, taskId, on) => commit((s) => {
      const boost = liveCampaigns(s).find((c) => c.id === campaignId
        && (c.kind === CAMPAIGN.RATE || c.kind === CAMPAIGN.TARGET));
      if (boost) return setTaskCounted(s, campaignId, taskKey(projectId, taskId), on);
      const project = (s.projects ?? []).find((p) => p.id === projectId);
      return project ? setTaskInCampaign(s, project, campaignId, taskId, on, now(), uid) : s;
    }),
  };
}
