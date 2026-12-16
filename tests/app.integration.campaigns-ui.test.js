/**
 * Making bonus campaigns inside a project, and the badge on a running timer
 * that says a rate boost is counting. Drives the built artifact.
 */
import { describe, it, expect } from "vitest";
import { NOON, boot, btn, clockAt, guardBuiltApp, setValue, settle, toProjects, until } from "./app.integration.helpers.js";

guardBuiltApp();

const H = 3_600_000;
const pad = (n) => String(n).padStart(2, "0");
const stamp = (at) => {
  const d = new Date(at);
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
};
const dayOf = (at) => stamp(at).slice(0, 10);

const seed = ({ company = "Alignerr", running = false, campaigns = [] } = {}) => ({
  projects: [{
    id: "p", name: "Code Behavior", company, currentRate: 100, currency: "USD", createdAt: 1,
    sessionGoal: null, overallGoal: null,
  }],
  sessions: running ? [{
    id: "s", projectId: "p", kind: "billed", rate: 100, currency: "USD", createdAt: NOON - H,
    segments: [{ startedAt: NOON - H, endedAt: null, lastTick: NOON }], closedAt: null, deletedAt: null,
  }] : [],
  campaigns,
  prefs: [{ id: "newsSeen", value: "9.9.9", createdAt: 1, deletedAt: null }],
});
const boost = (extra = {}) => ({
  id: "c1", kind: "rate", name: "Weekend boost", amount: 150, mode: "replace", currency: "USD",
  from: NOON - 24 * H, until: NOON + 49 * H + 10 * 60_000, zone: "local", scope: { project: "p" },
  offDays: [], offTasks: [], offProjects: [], createdAt: 1, deletedAt: null, ...extra,
});

const stored = (dom) => JSON.parse(dom.window.localStorage.getItem("meter:v1"));
const section = (d) => [...d.querySelectorAll(".sec")].find((x) => /^Settings/.test(x.querySelector(".sec-head")?.textContent ?? ""));
const open = async (state) => {
  const dom = await boot(state, null, clockAt(NOON));
  const d = dom.window.document;
  await toProjects(d, "Work");
  [...d.querySelectorAll(".card")].find((c) => !c.classList.contains("runbar")).click();
  await settle();
  section(d).querySelector(".sec-head button").click();
  await settle();
  return { dom, d };
};
const type = async (dom, el, v) => { setValue(dom.window, el, v); await settle(); };
const aria = (d, label) => d.querySelector(`[aria-label="${label}"]`);

describe("making campaigns in a project's settings", () => {
  it("adds a rate boost for the project, lists it, and a running sitting earns more", async () => {
    const { dom, d } = await open(seed({ running: true }));
    const money = () => Number(`${d.querySelector(".face .money-head").textContent.replace(/[^0-9]/g, "")}.${
      d.querySelector(".face .money-tail")?.textContent.replace(/[^0-9]/g, "") ?? "0"}`);
    expect(money()).toBeLessThan(105);
    const picker = aria(d, "Add a bonus");
    expect([...picker.options].map((o) => o.textContent)).toContain("Rate boost");
    await type(dom, picker, "rate");
    expect(aria(d, "Applies to").value).toBe("project");
    await type(dom, aria(d, "Boost amount"), "150");
    await type(dom, aria(d, "Boost starts"), stamp(NOON - 2 * H));
    await type(dom, aria(d, "Boost ends"), stamp(NOON + 2 * H));
    expect(section(d).textContent).toMatch(/saved the moment you add it/);
    expect(section(d).textContent).toMatch(/Ends \w{3} \d+ \w{3} at \d\d:\d\d your time\./);
    btn(d, /^Add bonus$/).click();
    await settle();
    expect(stored(dom).campaigns).toEqual([expect.objectContaining({
      kind: "rate", name: "Rate boost", amount: 150, mode: "replace", currency: "USD",
      zone: "local", scope: { project: "p" },
    })]);
    const row = section(d).querySelector(".camp-row");
    expect(row.textContent).toMatch(/Rate boost\$150\/h instead of the rate · ends .* · this project/);
    // The hour already worked is paid at 150, not 100.
    expect(money()).toBeGreaterThan(149);
    expect(money()).toBeLessThan(152);
    // Deleting takes it away again.
    row.querySelector('[aria-label="Delete Rate boost"]').click();
    await settle();
    expect(section(d).querySelector(".camp-row")).toBeNull();
    expect(money()).toBeLessThan(105);
  }, 30_000);

  it("reads the times on UTC's clock when asked", async () => {
    const { dom, d } = await open(seed());
    await type(dom, aria(d, "Add a bonus"), "rate");
    await type(dom, aria(d, "Boost amount"), "20");
    await type(dom, aria(d, "Boost rate mode"), "add");
    await type(dom, aria(d, "Boost time zone"), "UTC");
    await type(dom, aria(d, "Boost starts"), "2030-01-01T10:00");
    btn(d, /^Add bonus$/).click();
    await settle();
    expect(stored(dom).campaigns[0]).toMatchObject({
      mode: "add", zone: "UTC", from: Date.UTC(2030, 0, 1, 10, 0), until: null,
    });
    expect(section(d).querySelector(".camp-row").textContent).toMatch(/\+\$20\/h on top of the rate · no end/);
  }, 30_000);

  it("can count the tasks handed in while it runs instead of the hours worked", async () => {
    const { dom, d } = await open(seed());
    await type(dom, aria(d, "Add a bonus"), "rate");
    expect(aria(d, "Boost counts").value).toBe("worked");
    await type(dom, aria(d, "Boost counts"), "submitted");
    expect(d.body.textContent).toMatch(/Until it is handed in, a task shows what it would earn if handed in now/);
    await type(dom, aria(d, "Boost amount"), "150");
    btn(d, /^Add bonus$/).click();
    await settle();
    expect(stored(dom).campaigns[0]).toMatchObject({ basis: "submitted", amount: 150 });
    expect(section(d).querySelector(".camp-row").textContent).toMatch(/\$150\/h instead of the rate for tasks handed in/);
  }, 30_000);

  it("edits a campaign from the project's settings", async () => {
    const { dom, d } = await open(seed());
    await type(dom, aria(d, "Add a bonus"), "rate");
    await type(dom, aria(d, "Boost amount"), "150");
    btn(d, /^Add bonus$/).click();
    await settle();
    aria(d, "Edit Rate boost").click();
    await settle();
    const amount = section(d).querySelector('.cmp-edit input[type="number"]');
    await type(dom, amount, "175");
    await type(dom, aria(d, "Bonus edit: counts"), "submitted");
    btn(section(d), /^Save$/).click();
    await settle();
    expect(stored(dom).campaigns[0]).toMatchObject({ amount: 175, basis: "submitted" });
    expect(section(d).querySelector(".camp-row").textContent).toMatch(/\$175\/h instead of the rate for tasks handed in/);
  }, 30_000);

  it("adds a task bonus for the whole company, apart from the project's own bonuses", async () => {
    const { dom, d } = await open(seed());
    await type(dom, aria(d, "Add a bonus"), "accepted");
    expect([...aria(d, "Applies to").options].map((o) => o.textContent))
      .toEqual(["This project", "All Alignerr projects"]);
    await type(dom, aria(d, "Applies to"), "company");
    await type(dom, aria(d, "Bonus amount"), "50");
    expect(section(d).textContent).toMatch(/saved the moment you add it/);
    btn(d, /^Add bonus$/).click();
    await settle();
    expect(stored(dom).campaigns).toEqual([expect.objectContaining({
      kind: "task", amount: 50, per: "task", on: "acceptance", later: 0, from: null, until: null,
      scope: { company: "Alignerr" },
    })]);
    expect(stored(dom).projects[0].bonuses ?? []).toEqual([]);
    expect(section(d).querySelector(".camp-row").textContent).toMatch(/\+\$50 per accepted task · all Alignerr projects/);
    // The project's own kind is untouched: it still waits for Save.
    await type(dom, aria(d, "Add a bonus"), "accepted");
    await type(dom, aria(d, "Bonus amount"), "25");
    btn(d, /^Add bonus$/).click();
    await settle();
    expect(section(d).textContent).toMatch(/Unsaved changes/);
    expect(stored(dom).projects[0].bonuses ?? []).toEqual([]);
  }, 30_000);

  it("offers no company choice on a project without a company", async () => {
    const { dom, d } = await open(seed({ company: "" }));
    await type(dom, aria(d, "Add a bonus"), "accepted");
    expect(aria(d, "Applies to")).toBeNull();
    btn(d, /^Cancel$/).click();
    await settle();
    await type(dom, aria(d, "Add a bonus"), "rate");
    expect(aria(d, "Applies to")).toBeNull();
    await type(dom, aria(d, "Boost amount"), "130");
    btn(d, /^Add bonus$/).click();
    await settle();
    expect(stored(dom).campaigns[0].scope).toEqual({ project: "p" });
  }, 30_000);

  it("lists a company's campaign in each of its projects", async () => {
    const co = { id: "k", kind: "task", name: "Winter", amount: 40, per: "task", on: "acceptance", later: 0,
      from: null, until: null, scope: { company: "alignerr" }, offDays: [], offTasks: [], offProjects: [],
      createdAt: 1, deletedAt: null };
    const { d } = await open(seed({ campaigns: [co] }));
    expect(section(d).querySelector(".camp-row").textContent).toMatch(/Winter\+\$40 per accepted task · all alignerr projects/);
  }, 30_000);
});

describe("the badge for a rate boost on a running timer", () => {
  // The strip above each screen shows only the rate, the rest on hover, so the
  // project's name keeps its room; the timer itself says it all.
  const runBadge = (d) => d.querySelector(".runbar-boost")?.getAttribute("title") ?? null;
  const runRate = (d) => d.querySelector(".runbar-boost")?.textContent ?? null;

  it("shows on the running strip and the project's timer, with what is left", async () => {
    const dom = await boot(seed({ running: true, campaigns: [boost()] }), null, clockAt(NOON));
    await settle();
    const d = dom.window.document;
    expect(runRate(d)).toBe("$150/h");
    expect(runBadge(d)).toBe("Weekend boost: $150/h while this rate boost runs, 2d 1h left");
    d.querySelector(".runbar-what").click();
    await settle();
    // The project's timer: the rate in the badge, the time left on the bar under it.
    expect(d.querySelector(".face .boost-tag").textContent).toBe("Bonus rate $150/h");
    expect(d.querySelector(".face").classList.contains("boosted")).toBe(true);
    expect(d.querySelector(".face .boost-run").textContent).toBe("Weekend boost2d 1h left");
  }, 30_000);

  it("says no end where the boost has none, and counts minutes", async () => {
    let dom = await boot(seed({ running: true, campaigns: [boost({ until: null })] }), null, clockAt(NOON));
    await settle();
    expect(runBadge(dom.window.document)).toBe("Weekend boost: $150/h while this rate boost runs, no end");
    dom = await boot(seed({ running: true, campaigns: [boost({ until: NOON + 45 * 60_000 + 20_000 })] }), null, clockAt(NOON));
    await settle();
    expect(runBadge(dom.window.document)).toMatch(/^Weekend boost: \$150\/h while this rate boost runs, (45|44)m left$/);
  }, 30_000);

  it("is not there when today is left out, or the boost is over", async () => {
    let dom = await boot(seed({ running: true, campaigns: [boost({ offDays: [dayOf(NOON)] })] }), null, clockAt(NOON));
    await settle();
    expect(runBadge(dom.window.document)).toBeNull();
    dom = await boot(seed({ running: true, campaigns: [boost({ until: NOON - H })] }), null, clockAt(NOON));
    await settle();
    expect(runBadge(dom.window.document)).toBeNull();
    dom.window.document.querySelector(".runbar-what").click();
    await settle();
    expect(dom.window.document.querySelector(".face .boost-tag")).toBeNull();
  }, 30_000);
});

describe("target bonuses", () => {
  // Three hours worked today, before noon.
  const worked = () => ({
    ...seed(),
    projects: [{ ...seed().projects[0], tasks: [{ id: "t1", label: "First task", createdAt: 1 }] }],
    sessions: [{
      id: "w", projectId: "p", taskId: "t1", kind: "billed", rate: 100, currency: "USD", createdAt: NOON - 3 * H,
      segments: [{ startedAt: NOON - 3 * H, endedAt: NOON }], closedAt: NOON, deletedAt: null,
    }],
    earnings: [],
  });

  it("are made in a project's settings for this week, and pay once reached, on the day they were", async () => {
    const { dom, d } = await open(worked());
    await type(dom, aria(d, "Add a bonus"), "target");
    expect(aria(d, "Target period").value).toBe("week");
    expect(aria(d, "Target first day").value <= dayOf(NOON)).toBe(true);
    await type(dom, aria(d, "Target goal"), "2");
    await type(dom, aria(d, "Target amount"), "500");
    expect(section(d).textContent).toMatch(/\+\$500 at 2 hours worked/);
    btn(section(d), /^Add bonus$/).click();
    await settle();
    expect(stored(dom).campaigns[0]).toMatchObject({ kind: "target", goal: 2, measure: "hours", amount: 500, projectId: "p" });
    // Already three hours in: reached an hour before noon.
    const line = stored(dom).earnings.find((e) => e.target);
    expect(line).toMatchObject({ cents: 500_00, at: NOON - H, bonusId: stored(dom).campaigns[0].id, deletedAt: null });
  }, 30_000);

  it("counting tasks handed in, leave rejected ones out unless the box is ticked", async () => {
    const { dom, d } = await open(worked());
    await type(dom, aria(d, "Add a bonus"), "target");
    expect(aria(d, "Count rejected tasks too")).toBeNull();
    await type(dom, aria(d, "Target counts"), "handedIn");
    expect(aria(d, "Count rejected tasks too").checked).toBe(false);
    aria(d, "Count rejected tasks too").click();
    await settle();
    await type(dom, aria(d, "Target goal"), "5");
    await type(dom, aria(d, "Target amount"), "100");
    expect(section(d).textContent).toMatch(/\+\$100 at 5 tasks handed in, rejected ones too/);
    btn(section(d), /^Add bonus$/).click();
    await settle();
    expect(stored(dom).campaigns[0]).toMatchObject({ measure: "handedIn", countRejected: true });
  }, 30_000);

  it("show their progress in the Campaigns tab, and Manage can leave a day out", async () => {
    const target = {
      id: "g", kind: "target", name: "Ten hours", amount: 300, goal: 10, measure: "hours", currency: "USD",
      scope: { project: "p" }, projectId: "p", from: dayOf(NOON - 24 * H), until: dayOf(NOON + 5 * 24 * H),
      offDays: [], offTasks: [], offProjects: [], createdAt: 1, deletedAt: null,
    };
    const dom = await boot({ ...worked(), campaigns: [target] }, { "meter:look": "classic" }, clockAt(NOON));
    const d = dom.window.document;
    await settle();
    await toProjects(d, "Bonuses");
    const card = [...d.querySelectorAll(".cmp-card")].find((c) => c.textContent.includes("Ten hours"));
    expect(card.textContent).toMatch(/\+\$300 at 10 hours worked/);
    expect(card.textContent).toMatch(/3h of 10h/);
    expect(card.querySelector('[role="progressbar"]').getAttribute("aria-valuenow")).toBe("30");
    btn(card, /^Manage$/).click();
    await settle();
    const day = [...card.querySelectorAll(".cmp-row")].find((r) => r.textContent.includes("3h"));
    day.querySelector('input[type="checkbox"]').click();
    await settle();
    expect(stored(dom).campaigns[0].offDays).toEqual([dayOf(NOON)]);
    expect(card.textContent).toMatch(/0m of 10h/);
  }, 30_000);
});

describe("campaign reminders", () => {
  const ending = (extra = {}) => boost({ until: NOON + 30 * 60_000 + 20_000, ...extra });

  it("say a rate boost is ending within the hour, once, and not again after a reload", async () => {
    const dom = await boot(seed({ campaigns: [ending()] }), null, clockAt(NOON));
    await until(() => /Weekend boost ends in 31 min, at [^.]+\. \$150\/h until then\./.test(dom.window.document.querySelector(".mtr").textContent),
      { what: "the ending reminder" });
    const said = dom.window.localStorage.getItem("meter:reminded");
    expect(JSON.parse(said)).toEqual([`ending|c1|${NOON + 30 * 60_000 + 20_000}`]);
    const again = await boot(seed({ campaigns: [ending()] }), { "meter:reminded": said }, clockAt(NOON));
    await settle();
    expect(again.window.document.querySelector(".mtr").textContent).not.toMatch(/Weekend boost ends in/);
  }, 30_000);

  it("say a rate boost starts within the hour, once, and not for one further off", async () => {
    const soon = boost({ from: NOON + 40 * 60_000 + 20_000, until: NOON + 5 * H });
    const dom = await boot(seed({ campaigns: [soon] }), null, clockAt(NOON));
    await until(() => /Weekend boost starts in 41 min, at [^.]+\. \$150\/h until [^.]+\./.test(dom.window.document.querySelector(".mtr").textContent),
      { what: "the starting reminder" });
    const said = dom.window.localStorage.getItem("meter:reminded");
    expect(JSON.parse(said)).toEqual([`starting|c1|${NOON + 40 * 60_000 + 20_000}`]);
    const again = await boot(seed({ campaigns: [soon] }), { "meter:reminded": said }, clockAt(NOON));
    await settle();
    expect(again.window.document.querySelector(".mtr").textContent).not.toMatch(/starts in \d+ min/);
    const far = await boot(seed({ campaigns: [boost({ from: NOON + 2 * H, until: NOON + 5 * H })] }), null, clockAt(NOON));
    await settle();
    expect(far.window.document.querySelector(".mtr").textContent).not.toMatch(/starts in \d+ min/);
  }, 30_000);

  it("say nothing of a boost with more than an hour left", async () => {
    const dom = await boot(seed({ campaigns: [ending({ until: NOON + 2 * H })] }), null, clockAt(NOON));
    await settle();
    expect(dom.window.document.querySelector(".mtr").textContent).not.toMatch(/ends in \d+ min/);
  }, 30_000);

  it("say a target was reached as it is reached, and write its bonus", async () => {
    const target = {
      id: "g", kind: "target", name: "Three hours", amount: 300, goal: 3, measure: "hours", currency: "USD",
      scope: { project: "p" }, projectId: "p", from: dayOf(NOON), until: dayOf(NOON),
      offDays: [], offTasks: [], offProjects: [], createdAt: 1, deletedAt: null,
    };
    const state = {
      ...seed({ campaigns: [target] }),
      sessions: [{
        id: "s", projectId: "p", kind: "billed", rate: 100, currency: "USD", createdAt: NOON - 3 * H,
        segments: [{ startedAt: NOON - 3 * H + 2_000, endedAt: null, lastTick: NOON }], closedAt: null, deletedAt: null,
      }],
      earnings: [],
    };
    const dom = await boot(state, null, clockAt(NOON));
    await until(() => /Three hours: target reached, \+\$300\./.test(dom.window.document.querySelector(".mtr").textContent),
      { what: "the target reminder", timeout: 8000 });
    expect(stored(dom).earnings.find((e) => e.target)).toMatchObject({ cents: 300_00, bonusId: "g", deletedAt: null });
  }, 30_000);
});

describe("a rate boost while it runs", () => {
  const pocket = (state) => boot(state, { "meter:look": "pocket" }, clockAt(NOON));

  it("edges the Now card in gold, says what the boost has added, and runs its time down", async () => {
    const dom = await pocket(seed({ running: true, campaigns: [boost()] }));
    await settle();
    const d = dom.window.document;
    const card = d.querySelector(".pk-hero-wrap .runbar");
    expect(card.classList.contains("boosted")).toBe(true);
    // An hour at $150 instead of $100, plus the seconds a slow machine's
    // clock has moved on past noon while the app booted.
    expect(card.querySelector(".runbar-extra").textContent).toMatch(/^ · \+\$50\.0\d from the boost$/);
    expect(card.querySelector(".runbar-boost").textContent).toBe("Bonus rate $150/h");
    const run = card.querySelector(".boost-run");
    expect(run.textContent).toBe("Weekend boost2d 1h left");
    expect(run.classList.contains("is-ending")).toBe(false);
    // 24h gone of a 73h10m window: about two thirds left.
    expect(Number(run.querySelector('[role="progressbar"]').getAttribute("aria-valuenow"))).toBe(67);
  }, 30_000);

  it("turns the bar coral in the boost's last hour, and shows none for a boost with no end", async () => {
    let dom = await pocket(seed({ running: true, campaigns: [boost({ until: NOON + 40 * 60_000 })] }));
    await settle();
    let run = dom.window.document.querySelector(".boost-run");
    expect(run.classList.contains("is-ending")).toBe(true);
    expect(run.querySelector(".boost-run-left").textContent).toBe("40m left");
    dom = await pocket(seed({ running: true, campaigns: [boost({ until: null })] }));
    await settle();
    run = dom.window.document.querySelector(".boost-run");
    expect(run).toBeNull();
    expect(dom.window.document.querySelector(".runbar-boost").textContent).toBe("Bonus rate $150/h · no end");
  }, 30_000);

  it("puts a gold dot on the Bonuses tab in every style, and none once it is over", async () => {
    for (const look of ["pocket", "classic", "almanac", "console"]) {
      let dom = await boot(seed({ campaigns: [boost()] }), { "meter:look": look }, clockAt(NOON));
      await settle();
      const tab = (d) => [...d.querySelectorAll("[role=tab]")].find((t) => /^Bonus(es)?$/.test(t.textContent.trim()));
      let t = tab(dom.window.document);
      expect(t?.querySelector(".live-dot"), look).toBeTruthy();
      expect(t.getAttribute("title"), look).toMatch(/a rate boost is running$/);
      dom = await boot(seed({ campaigns: [boost({ until: NOON - H })] }), { "meter:look": look }, clockAt(NOON));
      await settle();
      t = tab(dom.window.document);
      expect(t.querySelector(".live-dot"), look).toBeNull();
    }
  }, 60_000);
});

describe("the Bonuses tab's week and targets", () => {
  it("draws this week with each rate boost's hours and a line at now, and steps a week on", async () => {
    const dom = await boot(seed({ campaigns: [boost()] }), { "meter:look": "classic" }, clockAt(NOON));
    const d = dom.window.document;
    await settle();
    await toProjects(d, "Bonuses");
    const week = d.querySelector(".cmp-week");
    expect(week.querySelector(".eyebrow").textContent).toBe("This week");
    expect(week.querySelectorAll(".cmp-week-days span").length).toBe(7);
    expect(week.querySelectorAll(".cmp-week-band").length).toBe(1);
    expect(week.querySelector(".cmp-week-now")).toBeTruthy();
    expect(week.querySelector(".cmp-week-name").textContent).toBe("Weekend boost");
    btn(week, /^›$/).click();
    await settle();
    expect(d.querySelector(".cmp-week .eyebrow").textContent).toBe("Next week");
    expect(d.querySelector(".cmp-week .cmp-week-now")).toBeNull();
  }, 30_000);

  it("is not there without a rate boost", async () => {
    const task = { id: "t1", kind: "task", name: "Per task", amount: 5, per: "task", on: "acceptance", currency: "USD",
      scope: { project: "p" }, from: "", until: "", offDays: [], offTasks: [], offProjects: [], createdAt: 1, deletedAt: null };
    const dom = await boot(seed({ campaigns: [task] }), { "meter:look": "classic" }, clockAt(NOON));
    const d = dom.window.document;
    await settle();
    await toProjects(d, "Bonuses");
    expect(d.querySelector(".cmp-card")).toBeTruthy();
    expect(d.querySelector(".cmp-week")).toBeNull();
  }, 30_000);
});

describe("targets on Now, and bonuses by week in Insights", () => {
  const target = {
    id: "g", kind: "target", name: "Ten hours", amount: 300, goal: 10, measure: "hours", currency: "USD",
    scope: { project: "p" }, projectId: "p", from: dayOf(NOON - 24 * H), until: dayOf(NOON + 5 * 24 * H),
    offDays: [], offTasks: [], offProjects: [], createdAt: 1, deletedAt: null,
  };

  it("lists each target running on Now, with its ring and pace, and opens Bonuses from it", async () => {
    const dom = await boot(seed({ running: true, campaigns: [target] }), null, clockAt(NOON));
    const d = dom.window.document;
    await settle();
    const sec = d.querySelector(".cmp-now");
    expect(sec).toBeTruthy();
    const row = sec.querySelector(".cmp-target.is-small");
    expect(row.querySelector(".cmp-target-title").textContent).toBe("Ten hours");
    expect(row.querySelector(".cmp-target-done").textContent).toMatch(/^1h( 0m)? of 10h$|^1h of 10h$/);
    expect(row.querySelector(".cmp-target-pace").textContent).toMatch(/behind pace$/);
    btn(sec, /^View bonuses$/).click();
    await settle();
    expect([...d.querySelectorAll("[role=tab]")].find((t) => t.getAttribute("aria-selected") === "true").textContent.trim()).toBe("Bonuses");
  }, 30_000);

  it("is not on Now when no target runs", async () => {
    const dom = await boot(seed({ running: true, campaigns: [boost()] }), null, clockAt(NOON));
    await settle();
    expect(dom.window.document.querySelector(".cmp-now")).toBeNull();
  }, 30_000);

  it("draws eight weeks of bonus money in Insights, this week's boost on the last bar", async () => {
    const dom = await boot(seed({ running: true, campaigns: [boost()] }), null, clockAt(NOON));
    const d = dom.window.document;
    await settle();
    await toProjects(d, "Overview");
    const chart = d.querySelector(".bw");
    expect(chart).toBeTruthy();
    const cols = chart.querySelectorAll(".bw-col");
    expect(cols.length).toBe(8);
    expect(cols[7].querySelector(".bw-total").textContent).toMatch(/^\$50(\.0\d)?$/);
    expect(cols[7].querySelector(".bw-boost")).toBeTruthy();
    expect(cols[0].querySelector(".bw-total").textContent).toBe("");
    expect([...chart.querySelectorAll(".bw-key li")].map((l) => l.textContent)).toEqual(["Rate boosts"]);
  }, 30_000);

  it("has no chart without bonus money", async () => {
    const dom = await boot(seed({ running: true }), null, clockAt(NOON));
    const d = dom.window.document;
    await settle();
    await toProjects(d, "Overview");
    expect(d.querySelector(".bw")).toBeNull();
  }, 30_000);
});
