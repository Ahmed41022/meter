/**
 * How much the app moves: the Motion setting in Settings › Appearance, kept
 * on this device, and the rules that honour it (ui/motion.js).
 */
import { describe, it, expect } from "vitest";
import { boot, guardBuiltApp, settle, toProjects } from "./app.integration.helpers.js";
import { MOTION_CSS, motionOf } from "../src/ui/motion.js";

guardBuiltApp();

const seed = () => ({ projects: [], sessions: [], prefs: [{ id: "newsSeen", value: "9.9.9", createdAt: 1, deletedAt: null }] });
const root = (d) => d.querySelector(".mtr");
const choice = (d, name) => [...d.querySelectorAll('.motion-pick [role="radio"]')].find((b) => b.textContent === name);

describe("the Motion setting", () => {
  it("starts on Full, and Subtle or Off is kept on this device", async () => {
    const dom = await boot(seed());
    const d = dom.window.document;
    await toProjects(d, "Settings");
    expect(root(d).dataset.motion).toBe("full");
    expect(choice(d, "Full").getAttribute("aria-checked")).toBe("true");
    choice(d, "Subtle").click();
    await settle();
    expect(root(d).dataset.motion).toBe("subtle");
    expect(d.documentElement.dataset.motion).toBe("subtle");
    expect(dom.window.localStorage.getItem("meter:motion")).toBe("subtle");
    choice(d, "Off").click();
    await settle();
    expect(root(d).dataset.motion).toBe("off");
    expect(d.querySelector(".motion-pick").textContent).toMatch(/Nothing moves\./);
    choice(d, "Full").click();
    await settle();
    expect(dom.window.localStorage.getItem("meter:motion")).toBeNull();
  }, 30_000);

  it("opens as it was left", async () => {
    const dom = await boot(seed(), { "meter:motion": "off" });
    expect(root(dom.window.document).dataset.motion).toBe("off");
  }, 30_000);
});

describe("the rules", () => {
  it("read an unknown value as Full", () => {
    expect(motionOf("off")).toBe("off");
    expect(motionOf("bouncy")).toBe("full");
    expect(motionOf(null)).toBe("full");
  });

  it("stop everything when off or when the system asks for less motion", () => {
    expect(MOTION_CSS).toMatch(/\[data-motion="off"\] \*[^{]*\{\s*animation:none !important;transition:none !important;/);
    expect(MOTION_CSS).toMatch(/@media \(prefers-reduced-motion: reduce\)\{\s*\.mtr \*[^{]*\{animation:none !important;transition:none !important;/);
  });

  it("move nothing with transform, so an element's own position is never overwritten", () => {
    const keyframes = MOTION_CSS.match(/@keyframes[^{]+\{[\s\S]*?\}\}/g);
    expect(keyframes.length).toBeGreaterThan(8);
    for (const k of keyframes) expect(k).not.toMatch(/transform:/);
  });
});

describe("Subtle", () => {
  it("stops Pocket's running card breathing: its rule outranks the breathing one", () => {
    const breathe = MOTION_CSS.match(/\n([^\n{]*)\{[^}]*m-breathe 4\.5s/)[1].trim();
    const subtle = MOTION_CSS.match(/\n([^\n{]*data-motion="subtle"\][^\n{]*\.runbar[^\n{]*)\{/)[1].trim();
    const weight = (sel) => (sel.match(/\.[a-z-]+|\[[^\]]+\]/g) ?? []).length;
    expect(weight(subtle)).toBeGreaterThan(weight(breathe));
  });
});

describe("Pocket's coloured timer card", () => {
  it("gives the project's tags (Paused, Done) a see-through white pill, not the pale amber made for white cards", async () => {
    const { POCKET_LAYOUT } = await import("../src/ui/looks/pocket/layout.js");
    const rule = POCKET_LAYOUT.match(/\.face \.tag:not\(\.prompt \*\)\{([^}]*)\}/);
    expect(rule).not.toBeNull();
    expect(rule[1]).toMatch(/background:rgba\(255,255,255,[.\d]+\)/);
    expect(rule[1]).toMatch(/color:var\(--pk-white\)/);
  });
});

describe("Pocket's side rail", () => {
  it("opens by growing wider, the strip above it in step, its icons where they were", async () => {
    const { POCKET_CSS } = await import("../src/ui/looks/pocket/css.js");
    // one registered width the rail, the grid and the strip above all read
    expect(POCKET_CSS).toMatch(/@property --pk-rail\{syntax:"<length>"/);
    expect(POCKET_CSS).toMatch(/\.titlebar\{background:linear-gradient\(to right,transparent var\(--pk-rail\),var\(--paper\) var\(--pk-rail\)\)/);
    expect(POCKET_CSS).toMatch(/\.pk\.pk-open\{grid-template-columns:var\(--pk-rail\)/);
    // open, the icon keeps its 64px column: only the name moves beside it
    expect(POCKET_CSS).toMatch(/\.pk\.pk-wide \.pk-navword\{grid-area:1\/2\/3\/3;/);
    expect(POCKET_CSS).not.toMatch(/\.pk\.pk-(open|peek|hover) \.pk-side\{align-items:stretch/);
    expect(MOTION_CSS).toMatch(/\.titlebar\{transition:--pk-rail /);
  });
});

describe("Pocket's coral, readable", () => {
  it("puts white Stop text on a deeper coral, and late money in a deeper coral too", async () => {
    const { POCKET_LAYOUT } = await import("../src/ui/looks/pocket/layout.js");
    const { POCKET_CSS } = await import("../src/ui/looks/pocket/css.js");
    expect(POCKET_LAYOUT).toMatch(/\.pc-go\.pc-stop:hover\{background:var\(--pk-coral-deep\);color:var\(--pk-white\);\}/);
    expect(POCKET_LAYOUT).toMatch(/\.pc-late\{color:var\(--pk-coral-ink\);\}/);
    // 4.8:1 against white, as text and under it.
    expect(POCKET_CSS).toMatch(/--pk-coral-deep:#CC4128; --pk-coral-ink:#C23B22;/);
  });
});
