import { flushSync } from "react-dom";

/**
 * How the app moves.
 *
 * Every animation here is CSS: no library, nothing that waits for one to end,
 * so a click acts at once and a test reads the page as it is. Only opacity
 * and the individual `translate` / `scale` properties move. They compose with
 * an element's own `transform` rather than replace it, and they never make the
 * page lay itself out again. An entrance holds its first frame only while it
 * waits (`backwards`), so once played it leaves the element to its own
 * styles, its hover lift included.
 *
 * Three settings, per device (storage/settings.js `MOTION`):
 *  - FULL: each style's own character (below);
 *  - SUBTLE: fades and colour only, nothing travels, bounces or breathes;
 *  - OFF: nothing, and the same whenever the system asks for less motion.
 *
 * Nothing that changes every second moves: the running clock and its money
 * tick as they always have. What moves is what happened: a screen opened,
 * something unfolded, a timer started or switched, a bar filled, a target met.
 *
 * Each style's character is in its timings:
 *  - Pocket: soft and springy, a little overshoot, the running card breathes;
 *  - Classic: calm, short fades and rises, no bounce;
 *  - Console: a terminal's, in quick steps, lines one after another, the
 *    heading typed;
 *  - Almanac: paper and ink, a slow gentle rise, rules and underlines drawn.
 */

export const MOTION = { FULL: "full", SUBTLE: "subtle", OFF: "off" };
export const MOTION_CHOICES = [
  [MOTION.FULL, "Full", "Each style's own movement."],
  [MOTION.SUBTLE, "Subtle", "Gentle fades only."],
  [MOTION.OFF, "Off", "Nothing moves."],
];
export const motionOf = (value) => (Object.values(MOTION).includes(value) ? value : MOTION.FULL);

/** Whether the system has asked for less motion. */
const reduced = () => {
  try {
    return Boolean(globalThis.matchMedia?.("(prefers-reduced-motion: reduce)").matches);
  } catch {
    return false;
  }
};

/**
 * Make a change that repaints the whole page, such as the theme or the
 * style, as a cross-fade where the browser can, and at once where it cannot
 * or motion is off.
 */
export const withViewTransition = (update) => {
  const doc = globalThis.document;
  if (!doc?.startViewTransition || reduced() || doc.documentElement.dataset.motion === MOTION.OFF) {
    update();
    return;
  }
  try {
    doc.startViewTransition(() => flushSync(update));
  } catch {
    update();
  }
};

const M = ".mtr";
// Lists whose items come in one after another: the first eight, the rest at once.
const STAGGER = [2, 3, 4, 5, 6, 7, 8].map((n) =>
  `${M} :is(.stack,.cmp-list,.tiles,.cmp-sec) > :nth-child(${n}){animation-delay:calc(var(--m-stagger) * ${n - 1});}`).join("\n");

export const MOTION_CSS = `
/* ── timings: Classic's, then each style's own ─────────────────────────── */
${M}{--m-fast:120ms;--m-mid:220ms;--m-slow:360ms;--m-ease:cubic-bezier(.2,.7,.2,1);--m-pop:cubic-bezier(.2,.7,.2,1);
  --m-rise:8px;--m-scale:.97;--m-press:.97;--m-stagger:35ms;--m-lift:-2px;}
${M}[data-look="pocket"]{--m-mid:240ms;--m-slow:400ms;--m-pop:cubic-bezier(.34,1.42,.64,1);--m-rise:10px;--m-scale:.94;
  --m-press:.95;--m-stagger:45ms;--m-lift:-3px;}
${M}[data-look="console"]{--m-fast:80ms;--m-mid:140ms;--m-slow:200ms;--m-ease:steps(4,end);--m-pop:steps(3,end);
  --m-rise:0px;--m-scale:1;--m-press:1;--m-stagger:30ms;--m-lift:0px;}
${M}[data-look="almanac"]{--m-mid:320ms;--m-slow:480ms;--m-ease:cubic-bezier(.25,.1,.25,1);--m-pop:cubic-bezier(.25,.1,.25,1);
  --m-rise:4px;--m-scale:1;--m-press:.99;--m-stagger:50ms;--m-lift:0px;}
/* Subtle: the same moments, faded in place. */
${M}[data-look][data-motion="subtle"]{--m-fast:100ms;--m-mid:160ms;--m-slow:240ms;--m-ease:ease-out;--m-pop:ease-out;
  --m-rise:0px;--m-scale:1;--m-press:1;--m-stagger:0ms;--m-lift:0px;}

@keyframes m-fade{from{opacity:0;}}
@keyframes m-name{0%,30%{opacity:0;}}
@keyframes m-beat{0%,100%{scale:1;}50%{scale:1.35;}}
@keyframes m-ring{from{stroke-dasharray:0 200;}}
@keyframes m-in{from{opacity:0;translate:0 var(--m-rise);}}
@keyframes m-drop{from{opacity:0;translate:0 calc(var(--m-rise) * -.6);}}
@keyframes m-pop{from{opacity:0;scale:var(--m-scale);}}
@keyframes m-swap{from{opacity:0;translate:calc(var(--m-rise) * 1.2) 0;}}
@keyframes m-toast{from{opacity:0;translate:0 calc(var(--m-rise) + 8px);}}
@keyframes m-tap{from{scale:var(--m-scale);}}
@keyframes m-grow{from{scale:0 1;}}
@keyframes m-glow{from{box-shadow:0 0 0 0 color-mix(in srgb, var(--jade) 60%, transparent);}
  to{box-shadow:0 0 0 12px color-mix(in srgb, var(--jade) 0%, transparent);}}
@keyframes m-breathe{0%,100%{box-shadow:0 18px 50px -18px color-mix(in srgb, var(--jade) 45%, transparent);}
  50%{box-shadow:0 22px 64px -10px color-mix(in srgb, var(--jade) 75%, transparent);}}
@keyframes m-type{from{clip-path:inset(0 100% 0 0);}}
@keyframes m-draw{from{scale:0 1;}}

/* ── a screen opening: faded in (no travel, so nothing fixed inside it jumps) */
${M} :is(.wrap,.pk-screen,.cs-screen,.al-main) > *{animation:m-fade var(--m-mid) var(--m-ease) backwards;}

/* ── lists: cards and panels rise in, one after another ────────────────── */
${M} :is(.card,.panel,.cmp-card,.stat,.tile){animation:m-in var(--m-mid) var(--m-ease) backwards;}
${STAGGER}

/* ── things that open ───────────────────────────────────────────────────── */
${M} .sec-head ~ *, ${M} .cmp-manage, ${M} .bonus-form, ${M} .cmp-edit, ${M} .prompt{
  animation:m-drop var(--m-mid) var(--m-ease) backwards;}
${M} :is(.sw-menu,.pk-more,.pk-fab-menu,.cs-palette,.rl-confirm,.whatsnew,.banner,.restore){
  animation:m-pop var(--m-mid) var(--m-pop) backwards;transform-origin:top center;}
${M} .toast{animation:m-toast var(--m-mid) var(--m-pop) backwards;}

/* ── feedback: a press, a lift, a choice landing ────────────────────────── */
${M} :is(.btn,.seg,.seg-btn,.sw-btn,.look-opt,.pk-navbtn,.pk-fab,.task-chip,.chip):active:not(:disabled){scale:var(--m-press);}
${M} :is(.btn,.seg,.seg-btn,.sw-btn,.look-opt,.pk-navbtn,.pk-fab,.task-chip,.chip){transition-property:color,background-color,border-color,box-shadow,opacity,scale;
  transition-duration:var(--m-fast);transition-timing-function:ease;}
@media (hover:hover){
  ${M} :is(button.card,a.card,.card[role="button"],.cmp-card){transition:translate var(--m-mid) var(--m-ease),box-shadow var(--m-mid) var(--m-ease);}
  ${M} :is(button.card,a.card,.card[role="button"]):hover{translate:0 var(--m-lift);}
}
${M} :is(.seg.on,.seg-btn.on,.look-opt.on,.al-navbtn.on,.pk-navbtn.on,.cs-ri.on){animation:m-tap var(--m-mid) var(--m-pop);}
${M} input[type="checkbox"]:checked{animation:m-tap var(--m-fast) var(--m-pop);}

/* ── the timer: started, switched, and its controls changing ────────────── */
${M} .runbar{animation:m-drop var(--m-mid) var(--m-ease) backwards;}
${M} :is(.runbar-task,.task-chip){animation:m-swap var(--m-mid) var(--m-ease) backwards;}
${M} .controls > :is(.btn,button){animation:m-pop var(--m-fast) var(--m-pop) backwards;}
${M} .face{transition:background-color var(--m-slow) var(--m-ease),box-shadow var(--m-slow) var(--m-ease);}

/* ── progress: bars fill from empty, and a target met glows once ───────── */
${M} .bar-fill{transform-origin:left center;animation:m-grow var(--m-slow) var(--m-ease) backwards;}
${M} .bar-fill.done{animation:m-grow var(--m-slow) var(--m-ease) backwards, m-glow 1.1s ease-out 1;}
${M} .cmp-target.is-reached .cmp-ring{animation:m-glow 1.1s ease-out 1;border-radius:999px;}

/* ── each style's own touches ──────────────────────────────────────────── */
/* Pocket: the running card breathes. */
${M}[data-look="pocket"] .pk-hero-wrap .runbar:not(.behind):not(.idling){animation:m-drop var(--m-mid) var(--m-ease) backwards, m-breathe 4.5s ease-in-out infinite;}
${M}[data-look="pocket"][data-motion="subtle"] .pk-hero-wrap .runbar:not(.behind):not(.idling){animation:m-fade var(--m-mid) ease-out backwards;}
/* Pocket: the side menu grows wider, the strip above it with it, and each
   tab's name fades in where it now sits, beside its icon or under it. */
${M}[data-look="pocket"] .pk, ${M}[data-look="pocket"] .titlebar{transition:--pk-rail var(--m-mid) var(--m-ease);}
${M}[data-look="pocket"] .pk-main{transition:padding-left var(--m-mid) var(--m-ease);}
${M}[data-look="pocket"] .pk-navbtn, ${M}[data-look="pocket"] .pk-sidetoggle{transition:color var(--m-fast) ease;}
${M}[data-look="pocket"] .pk-navbtn > svg, ${M}[data-look="pocket"] .pk-sidetoggle > svg{transition:translate var(--m-mid) var(--m-ease);}
${M}[data-look="pocket"] .pk-side{transition:box-shadow var(--m-mid) ease,border-radius var(--m-mid) ease;}
${M}[data-look="pocket"] .pk .pk-navword, ${M}[data-look="pocket"] .pk .pk-logo-word{animation:m-fade var(--m-mid) ease-out backwards;}
${M}[data-look="pocket"] .pk.pk-wide .pk-navword, ${M}[data-look="pocket"] .pk.pk-wide .pk-logo-word{animation:m-name var(--m-mid) ease-out backwards;}
/* The gold dot on the Bonuses tab beats gently while a boost runs; it
   follows its icon as Pocket's rail opens. */
${M} .live-dot{animation:m-beat 2.4s ease-in-out infinite;}
${M}[data-motion="subtle"] .live-dot{animation:none;}
${M}[data-look="pocket"] .pk-navbtn .live-dot{transition:translate var(--m-mid) var(--m-ease);}
/* A target's ring fills from empty when its card comes in. */
${M} .cmp-ring-fill{animation:m-ring var(--m-slow) var(--m-ease) backwards;}
/* Console: the path in the bar is typed. */
${M}[data-look="console"] .cs-crumb{animation:m-type var(--m-slow) steps(18,end) backwards;}
${M}[data-look="console"][data-motion="subtle"] .cs-crumb{animation:m-fade var(--m-mid) ease-out backwards;}
/* Almanac: the tab's underline and the strip's rules are drawn. */
${M}[data-look="almanac"] .al-navbtn.on{animation:none;}
${M}[data-look="almanac"] .al-navbtn{background-image:linear-gradient(var(--al-red),var(--al-red));background-repeat:no-repeat;
  background-position:left bottom;background-origin:border-box;background-size:0 2px;transition:background-size var(--m-mid) var(--m-ease),color var(--m-fast) ease;}
${M}[data-look="almanac"] .al-navbtn.on{border-bottom-color:transparent;background-size:100% 2px;}
${M}[data-look="almanac"] .al-strip{animation:m-fade var(--m-slow) var(--m-ease) backwards;}
${M}[data-look="almanac"] .al-h1{animation:m-in var(--m-slow) var(--m-ease) backwards;}

/* ── off, by the setting or the system ─────────────────────────────────── */
${M}[data-motion="off"] *, ${M}[data-motion="off"] *::before, ${M}[data-motion="off"] *::after{
  animation:none !important;transition:none !important;scale:none !important;translate:none !important;}
@media (prefers-reduced-motion: reduce){
  ${M} *, ${M} *::before, ${M} *::after{animation:none !important;transition:none !important;scale:none !important;translate:none !important;}
}
/* The whole page cross-fading, for a theme or a style: brief, and never when off. */
::view-transition-old(root), ::view-transition-new(root){animation-duration:220ms;}
:root[data-motion="off"]::view-transition-old(root), :root[data-motion="off"]::view-transition-new(root){animation:none;}
`;
