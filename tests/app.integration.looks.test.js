/**
 * The styles (see src/ui/looks/): picked per device in Settings, and each one
 * able to reach every tab and run the meter. One quick pass per style, so a
 * style that loses a screen or a button says so here.
 */
import { describe, it, expect } from "vitest";
import { boot, btn, guardBuiltApp, settle, startMeter, until } from "./app.integration.helpers.js";

guardBuiltApp();

const seed = {
  projects: [{
    id: "a", name: "Orion", currentRate: 20, currency: "USD",
    createdAt: Date.now() - 86_400_000, sessionGoal: null, overallGoal: null, tasks: [],
  }],
  sessions: [],
};

/** Each style's tabs, by the names it shows, and the one that lists projects. */
const STYLES = {
  classic: { tabs: ["Today", "Overview", "Payments", "Work", "Life", "Settings"], work: "Work" },
  pocket: { tabs: ["Now", "Work", "Money", "Insights", "Life", "Settings"], work: "Work" },
};

const tabs = (d) => [...d.querySelectorAll("[role=tab]")].filter((t) => !t.closest(".settings-sec"));
const clickTab = async (d, name) => {
  tabs(d).find((t) => t.textContent.trim() === name).click();
  await settle();
};

describe("styles", () => {
  it("are picked in Settings, saved per device, and Classic is the default", async () => {
    const dom = await boot(seed);
    const d = dom.window.document;
    await settle();
    expect(d.querySelector(".mtr").getAttribute("data-look")).toBe("classic");
    await clickTab(d, "Settings");
    const pick = [...d.querySelectorAll(".look-opt")];
    expect(pick.map((o) => o.querySelector(".look-name").textContent)).toEqual(
      expect.arrayContaining(["Classic", "Pocket"]));
    pick.find((o) => /Pocket/.test(o.textContent)).click();
    await settle();
    expect(d.querySelector(".mtr").getAttribute("data-look")).toBe("pocket");
    expect(dom.window.localStorage.getItem("meter:look")).toBe("pocket");
    // Still on Settings, now in the new style.
    expect(d.querySelector(".look-opt.on").textContent).toMatch(/Pocket/);
    // Back to Classic clears the setting rather than storing the default.
    [...d.querySelectorAll(".look-opt")].find((o) => /Classic/.test(o.textContent)).click();
    await settle();
    expect(d.querySelector(".mtr").getAttribute("data-look")).toBe("classic");
    expect(dom.window.localStorage.getItem("meter:look")).toBeNull();
  }, 25_000);

  for (const [id, { tabs: names, work }] of Object.entries(STYLES)) {
    it(`${id}: every tab opens, and the meter starts and stops`, async () => {
      const dom = await boot(seed, { "meter:look": id });
      const d = dom.window.document;
      await settle();
      expect(d.querySelector(".mtr").getAttribute("data-look")).toBe(id);
      for (const name of names) {
        await clickTab(d, name);
        const on = tabs(d).find((t) => t.getAttribute("aria-selected") === "true");
        expect(on?.textContent.trim(), name).toBe(name);
      }
      await clickTab(d, work);
      [...d.querySelectorAll(".card")].find((c) => /Orion/.test(c.textContent)).click();
      await settle();
      await startMeter(dom);
      expect(d.querySelector(".runbar")).not.toBeNull();
      btn(d, /^Stop and save$/).click();
      await until(() => !/^Running$/.test(d.querySelector(".state")?.textContent.trim() ?? ""),
        { what: "the meter to stop" });
      await settle();
      expect(d.querySelector(".runbar")).toBeNull();
    }, 30_000);
  }
});
