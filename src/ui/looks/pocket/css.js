/**
 * Pocket's colours, type and layout, scoped to `.mtr[data-look="pocket"]` so
 * nothing here reaches another style. The shared tokens (see styles.js) are
 * redefined rather than the components restyled one by one, so every screen
 * picks up the palette; what follows them is shape and layout.
 */
const P = '.mtr[data-look="pocket"]';

const DARK = `
  --paper:#0E0C1A; --card:#181629; --raise:#211E36;
  --pk-coral-ink:#FF8A6B;
  --ink:#F1EFFA; --ink-2:#CFCBE6; --muted:#A9A5C6; --faint:#6F6B8E;
  --line:#2A2742; --line-2:#211E36; --line-hi:#3A3660;
  --jade:#8B7DFF; --jade-hi:#9F93FF; --jade-soft:#2A2552; --jade-soft-hi:#332D63;
  --on-jade:#0E0C1A;
  --flag:#FF8C6E; --flag-soft:#3A2228; --flag-line:#55302F;
  --amber:#FFC94A; --amber-hi:#FFD66E; --amber-soft:#3A3018; --amber-line:#55461F;
  --warn-line:#55461F; --warn-bg:#241E10;
  --idle-face:#1E1A10; --idle-tick:#55461F;
  --heat-work-1:#2A2552; --heat-work-2:#463C99; --heat-work-3:#6A5CE0; --heat-work-4:#8B7DFF;
  --heat-life-1:#211E36; --heat-life-2:#34304F; --heat-life-3:#4F4A72; --heat-life-4:#6F6B8E;
  --pill:#2A2742;
  --inverse:#F1EFFA; --on-inverse:#0E0C1A;
  --jade-on-inverse:#5B4BFF; --amber-on-inverse:#8A5F00;
  --shadow:0 1px 0 rgba(255,255,255,.03), 0 16px 34px -24px rgba(0,0,0,.8);
  --pk-hero:linear-gradient(140deg,#4a3be0,#6a45e8 55%,#8f3fe0);
  --pk-wallet:linear-gradient(150deg,#26214a,#3b2f74);
  --pk-soft:#211E36;
  --pk-on-white:#4A3BE0; --pk-glow:#000000;
  --pk-mark-1:#4A3BE0; --pk-mark-2:#8F3FE0;
  --pk-side:#16142B; --pk-side-edge:#25223F; --pk-side-on:#25223F;
  color-scheme:dark;
`;

export const POCKET_CSS = `
@import url('https://fonts.googleapis.com/css2?family=Plus+Jakarta+Sans:wght@400;500;600;700;800&display=swap');

${P} {
  --paper:#F3F1FB; --card:#FFFFFF; --raise:#F7F6FC;
  --ink:#1D1B2E; --ink-2:#4A4766; --muted:#6A6784; --faint:#A3A0BB;
  --line:#EBE8F6; --line-2:#F1EFF9; --line-hi:#D9D4F0;
  --jade:#5B4BFF; --jade-hi:#6F60FF; --jade-soft:#ECE9FF; --jade-soft-hi:#E0DBFF;
  --on-jade:#FFFFFF;
  --flag:#E5533A; --flag-soft:#FFE9E2; --flag-line:#F6CFC4;
  --amber:#B97F00; --amber-hi:#D49400; --amber-soft:#FFF3D4; --amber-line:#F0DDA8;
  --warn-line:#F0DDA8; --warn-bg:#FFF9E8;
  --idle-face:#FFFBF0; --idle-tick:#F0DDA8;
  --heat-work-1:#ECE9FF; --heat-work-2:#C2BAFF; --heat-work-3:#8B7DFF; --heat-work-4:#5B4BFF;
  --heat-life-1:#F1EFF9; --heat-life-2:#D9D4F0; --heat-life-3:#B4AEDA; --heat-life-4:#8C86B8;
  --pill:#FFFFFF;
  --inverse:#1D1B2E; --on-inverse:#F3F1FB;
  --jade-on-inverse:#B9B0FF; --amber-on-inverse:#FFD37A;
  --sans:'Plus Jakarta Sans',system-ui,-apple-system,'Segoe UI',sans-serif;
  --mono:'Plus Jakarta Sans',system-ui,-apple-system,'Segoe UI',sans-serif;
  --shadow:0 1px 0 var(--line), 0 12px 30px -24px rgba(40,30,120,.35);
  --pk-hero:linear-gradient(140deg,#5b4bff,#7d5bff 55%,#a35bff);
  --pk-wallet:linear-gradient(150deg,#1d1b2e,#38306b);
  --pk-soft:#F7F6FC;
  --pk-white:#FFFFFF; --pk-on-white:#5B4BFF; --pk-coral:#FF7A59; --pk-coral-deep:#CC4128; --pk-coral-ink:#C23B22; --pk-sun:#E9A400; --pk-glow:#5B4BFF;
  --pk-mark-1:#5B4BFF; --pk-mark-2:#A35BFF; --pk-mark-knob:#FFC83D; --pk-gold:#FFE08A;
  --pk-side:#E8E4F8; --pk-side-edge:#DCD6F1; --pk-side-on:#FFFFFF;
  padding:0;
}
@media (prefers-color-scheme: dark) { ${P}:not([data-theme="light"]) { ${DARK} } }
${P}[data-theme="dark"] { ${DARK} }

/* ---- the frame: side bar, main column, bottom bar on a phone ---- */
/* How wide the rail is, shut and open. A registered length, so the strip the
   window is dragged by (.titlebar) can follow the rail as it grows. */
@property --pk-rail{syntax:"<length>";inherits:true;initial-value:84px;}
${P}{--pk-rail:84px;}
${P}:has(.pk-wide){--pk-rail:232px;}
${P} .pk{display:grid;grid-template-columns:84px minmax(0,1fr);min-height:100vh;}
/* The rail: a shade apart from the page, each tab's name under its icon.
   Open, it only grows wider: every icon stays exactly where it was and each
   name moves beside its icon, so nothing jumps (see .pk-wide below). */
${P} .pk-side{position:sticky;top:0;height:100vh;width:100%;box-sizing:border-box;display:flex;flex-direction:column;align-items:flex-start;gap:6px;
  padding:calc(22px + env(titlebar-area-height, 0px)) 10px 16px calc(10px + env(safe-area-inset-left));
  background:var(--pk-side);border-right:1px solid var(--pk-side-edge);overflow-x:hidden;overflow-y:auto;scrollbar-width:none;z-index:40;}
/* The strip along the top is the rail's colour above the rail, the page's beyond. */
${P} .titlebar{background:linear-gradient(to right,transparent var(--pk-rail),var(--paper) var(--pk-rail));}
${P} .pk-logo{display:flex;align-items:center;gap:10px;width:100%;box-sizing:border-box;padding-left:14px;font-weight:800;font-size:21px;
  letter-spacing:-.02em;margin:0 0 18px;white-space:nowrap;}
${P} .pk-logo-word{display:none;}
${P} .pk-logo .meter-mark{width:36px;height:36px;flex:none;}
/* the mark: Pocket's tile, the app icon's dial in white, a sun knob, a coral hub */
${P} .mk-pocket .mk-s1{stop-color:var(--pk-mark-1);}
${P} .mk-pocket .mk-s2{stop-color:var(--pk-mark-2);}
${P} .mk-pocket .mk-track, ${P} .mk-pocket .mk-arc{fill:none;stroke:var(--pk-white);stroke-width:48;stroke-linecap:round;}
${P} .mk-pocket .mk-track{stroke-opacity:.28;}
${P} .mk-pocket .mk-needle{fill:var(--pk-white);stroke:var(--pk-white);stroke-width:12;stroke-linejoin:round;}
${P} .mk-pocket .mk-knob{fill:var(--pk-mark-knob);stroke:var(--pk-white);stroke-width:12;}
${P} .mk-pocket .mk-hub{fill:var(--pk-coral);}
${P} .pk-nav{display:flex;flex-direction:column;align-items:flex-start;gap:6px;width:100%;}
/* Each tab: its icon in a 64px column, its name under it; open, the name
   sits beside the icon instead, in the same height. */
${P} .pk-navbtn, ${P} .pk-sidetoggle{display:grid;grid-template-columns:64px auto;grid-template-rows:22px 12px;row-gap:5px;
  justify-items:center;align-items:center;width:64px;box-sizing:border-box;padding:8px 0 7px;border-radius:16px;border:0;background:none;
  color:var(--muted);font:inherit;font-size:11px;font-weight:700;line-height:12px;cursor:pointer;text-align:center;flex:none;}
${P} .pk-navbtn > svg, ${P} .pk-sidetoggle > svg{grid-area:1/1;}
${P} .pk-navword{grid-area:2/1;white-space:nowrap;}
${P} .pk-sidetoggle{margin-top:auto;}
${P} .pk-navbtn:hover, ${P} .pk-sidetoggle:hover{color:var(--ink);}
${P} .pk-navbtn.on{background:var(--pk-side-on);color:var(--jade);box-shadow:var(--shadow);}
${P} .pk-sidescrim{display:none;}
${P} .pk svg, ${P} .pk-tabbar svg, ${P} .pk-more svg{width:22px;height:22px;stroke:currentColor;fill:none;stroke-width:2;
  stroke-linecap:round;stroke-linejoin:round;flex:none;}
${P} .pk-main{grid-column:2;min-width:0;padding:calc(26px + env(titlebar-area-height, 0px)) calc(30px + env(safe-area-inset-right)) 60px 24px;}
${P} .pk-inner{max-width:880px;margin:0 auto;}
${P} .pk-hello{margin-bottom:20px;}
${P} .pk-eyebrow{display:block;color:var(--muted);font-size:14px;font-weight:500;}
${P} .pk-hello h1{margin:2px 0 0;font-size:30px;font-weight:800;letter-spacing:-.025em;line-height:1.15;}
${P} .pk-back{border:0;background:var(--card);color:var(--jade);font:inherit;font-weight:700;font-size:14px;
  padding:9px 16px;border-radius:999px;box-shadow:var(--shadow);cursor:pointer;}
${P} .pk-tabbar, ${P} .pk-more, ${P} .pk-scrim{display:none;}

/* ---- Now: the running card and the money card side by side ---- */
${P} .pk-now-top{display:grid;grid-template-columns:minmax(0,7fr) minmax(0,5fr);gap:16px;margin-bottom:22px;align-items:stretch;}
${P} .pk-now-top:has(> .pk-hero-wrap:only-child){grid-template-columns:1fr;}
${P} .pk-hero-wrap{display:flex;flex-direction:column;gap:12px;min-width:0;}
${P} .pk-label{display:block;font-size:13px;font-weight:600;opacity:.8;}
${P} .pk-hero{background:var(--pk-hero);color:var(--pk-white);border-radius:26px;padding:24px;flex:1;}
${P} .pk-idle-title{font-size:28px;font-weight:800;letter-spacing:-.02em;margin-top:6px;}
${P} .pk-idle-sub{opacity:.85;margin-top:4px;}
${P} .pk-hero-wrap .runbar{flex:1;flex-wrap:wrap;align-content:flex-start;gap:8px 10px;margin:0;padding:24px;
  border:0;border-radius:26px;background:var(--pk-hero);color:var(--pk-white);box-shadow:0 18px 40px -22px var(--pk-glow);}
${P} .pk-hero-wrap .runbar.behind{flex:none;padding:16px 20px;opacity:.92;}
${P} .pk-hero-wrap .runbar-dot{background:var(--pk-white);}
${P} .pk-hero-wrap .runbar-what{flex:1 1 calc(100% - 24px);color:var(--pk-white);}
${P} .pk-hero-wrap .runbar-name{color:var(--pk-white);font-size:22px;font-weight:800;}
${P} .pk-hero-wrap .runbar-task{color:rgba(255,255,255,.85);}
${P} .pk-hero-wrap .runbar-time{flex-basis:100%;order:2;color:var(--pk-white);font-family:var(--sans);font-size:54px;font-weight:800;
  letter-spacing:-.03em;line-height:1.05;margin:6px 0 2px;}
${P} .pk-hero-wrap .runbar.behind .runbar-time{font-size:28px;}
${P} .pk-hero-wrap .runbar-limit, ${P} .pk-hero-wrap .runbar-amt, ${P} .pk-hero-wrap .runbar-tag{order:3;
  background:rgba(255,255,255,.18);color:var(--pk-white);border:0;border-radius:999px;padding:5px 12px;font-size:13px;font-weight:600;}
${P} .pk-hero-wrap .runbar-main{order:4;color:var(--pk-white);}
/* The switch row on a coloured card, the Now card's and the project page's alike. */
${P} .pk-hero-wrap .swrow-label, ${P} .face .swrow-label{color:rgba(255,255,255,.8);}
${P} .pk-hero-wrap .sw-btn, ${P} .face .sw-btn{background:rgba(255,255,255,.18);border:0;color:var(--pk-white);padding:8px 14px;font-weight:700;}
${P} .pk-hero-wrap .sw-btn:hover, ${P} .face .sw-btn:hover{background:rgba(255,255,255,.3);color:var(--pk-white);}
${P} .pk-hero-wrap .sw-btn.sw-other, ${P} .face .sw-btn.sw-other{background:none;box-shadow:inset 0 0 0 1px rgba(255,255,255,.5);}
${P} .pk-hero-wrap .sw-hint, ${P} .face .sw-hint{color:rgba(255,255,255,.7);}
${P} .sw-btn,${P} .sw-trigger{border-radius:999px;}
${P} .runbar .sw-trigger{background:var(--line-2);border:0;font-weight:700;}
${P} .pk-hero-wrap .runbar-stop{order:5;margin-left:auto;background:var(--pk-white);color:var(--pk-on-white);border:0;border-radius:999px;
  padding:11px 24px;font-weight:800;font-size:14px;}
/* A boost running: a gold edge round the card, the money in gold, and the
   boost's time running down in white and gold, on the Now card and the
   project's alike. */
${P} .pk-hero-wrap .runbar.boosted, ${P} .face.boosted{outline:3px solid var(--pk-mark-knob);outline-offset:3px;}
${P} .pk-hero-wrap .runbar.boosted .runbar-amt{color:var(--pk-gold);}
${P} .pk-hero-wrap .boost-run-top, ${P} .face .boost-run-top{color:rgba(255,255,255,.88);}
${P} .pk-hero-wrap .boost-run-bar, ${P} .face .boost-run-bar{background:rgba(255,255,255,.25);}
${P} .pk-hero-wrap .boost-run-fill, ${P} .face .boost-run-fill{background:var(--pk-mark-knob);}
${P} .pk-hero-wrap .boost-run.is-ending .boost-run-fill, ${P} .face .boost-run.is-ending .boost-run-fill{background:var(--pk-coral);}
${P} .pk-hero-wrap .boost-run.is-ending .boost-run-left, ${P} .face .boost-run.is-ending .boost-run-left{color:var(--pk-white);}
/* The gold dot on the Bonuses tab: by its icon on the rail, which keeps its
   place as the rail opens, and on the phone's More. */
${P} .pk-navbtn, ${P} .pk-barbtn{position:relative;}
${P} .pk-navbtn .live-dot{position:absolute;left:39px;top:6px;margin:0;width:8px;height:8px;box-shadow:0 0 0 2px var(--pk-side);}
${P} .pk.pk-wide .pk-navbtn .live-dot{translate:0 8.5px;}
${P} .pk-barbtn .live-dot{position:absolute;right:16px;top:4px;margin:0;width:8px;height:8px;}
${P} .pk-moreitem .live-dot{margin-left:auto;vertical-align:middle;}

${P} .pk-wallet{background:var(--pk-wallet);color:var(--pk-white);border-radius:26px;padding:24px;display:flex;flex-direction:column;
  gap:16px;position:relative;overflow:hidden;min-width:0;}
${P} .pk-wallet::after{content:"";position:absolute;width:220px;height:220px;border-radius:50%;right:-70px;top:-80px;
  background:radial-gradient(circle,rgba(255,191,46,.5),transparent 65%);pointer-events:none;}
${P} .pk-big{font-size:40px;font-weight:800;letter-spacing:-.025em;line-height:1.1;margin-top:4px;overflow-wrap:anywhere;}
${P} .pk-wallet-sub{opacity:.8;font-size:13.5px;margin-top:4px;}
${P} .pk-next{margin-top:auto;display:grid;grid-template-columns:auto 1fr auto;gap:12px;align-items:center;text-align:left;
  background:rgba(255,255,255,.1);border:0;border-radius:18px;padding:10px 14px 10px 10px;color:var(--pk-white);font:inherit;cursor:pointer;}
${P} .pk-cal{display:flex;flex-direction:column;align-items:center;background:var(--pk-white);color:var(--pk-on-white);border-radius:13px;
  padding:5px 10px;line-height:1.1;}
${P} .pk-cal small{font-size:10px;font-weight:700;text-transform:uppercase;letter-spacing:.06em;}
${P} .pk-cal b{font-size:20px;}
${P} .pk-next-what{display:flex;flex-direction:column;min-width:0;}
${P} .pk-next-when{font-weight:700;}
${P} .pk-next-co{font-size:12.5px;opacity:.75;}
${P} .pk-next-amt{font-weight:800;font-size:18px;white-space:nowrap;}

/* Other tabs keep a compact strip for what is running. */
${P} .runbar{border:0;border-radius:18px;background:var(--card);box-shadow:var(--shadow);padding:12px 16px;}
${P} .runbar-stop{border-radius:999px;}

/* ---- the shared screens, rounder and softer ---- */
${P} .panel, ${P} .tile, ${P} .face, ${P} .banner, ${P} .whatsnew, ${P} .prompt{border-radius:24px;border-color:transparent;box-shadow:var(--shadow);}
${P} .banner{border-color:var(--warn-line);}
${P} .card{border-radius:22px;border-color:transparent;padding:18px 20px;}
${P} .card:hover{border-color:var(--line-hi);}
${P} .btn{border-radius:999px;font-weight:700;}
${P} .btn.primary{box-shadow:0 10px 24px -12px var(--jade);}
${P} .inp{border-radius:12px;}
${P} .segmented, ${P} .tabs{border-radius:999px;background:var(--line);}
${P} .seg, ${P} .tab{border-radius:999px;}
${P} .tag, ${P} .state, ${P} .chip{border-radius:999px;}
${P} .eyebrow{letter-spacing:.06em;}
${P} .look-opt, ${P} .icon-opt{border-radius:18px;}
${P} .foot{margin-top:40px;}

/* Work and Life: the project cards two to a row where there is room. */
${P} .pk-work .stack, ${P} .pk-life .stack{display:grid;grid-template-columns:repeat(auto-fill,minmax(300px,1fr));gap:14px;}
${P} .pk-work .stack > *, ${P} .pk-life .stack > *{margin:0;}

/* Now on a wide screen: the to-do list and the goals side by side. */
@media (min-width: 641px) {
  ${P} .pk-today{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:0 16px;align-items:start;}
  ${P} .pk-today > *{grid-column:1/-1;}
  ${P} .pk-today > .sec:nth-child(-n+2){grid-column:auto;}
}

/* The menu opened. On a wide window it takes its room and moves the page over;
   between a phone and a desk (a laptop at 150%, a half-screen window) there is
   no room to give, so it lies over the page until a tab is picked. Resting
   the pointer on the rail (PocketShell.jsx) lays it over the page too, at any
   width the rail shows, without dimming it, since it shuts again as soon as
   the pointer leaves. Each way the rail is .pk-wide: wider, the names beside
   the icons. */
@media (min-width: 641px) {
  ${P} .pk.pk-wide .pk-logo-word{display:inline;}
  ${P} .pk.pk-wide .pk-navbtn, ${P} .pk.pk-wide .pk-sidetoggle{width:100%;}
  ${P} .pk.pk-wide .pk-navbtn > svg, ${P} .pk.pk-wide .pk-sidetoggle > svg{translate:0 8.5px;}
  ${P} .pk.pk-wide .pk-navword{grid-area:1/2/3/3;justify-self:start;padding:0 14px 0 2px;font-size:15px;font-weight:600;line-height:1.2;text-align:left;}
  ${P} .pk.pk-peek .pk-side, ${P} .pk.pk-hover .pk-side{width:var(--pk-rail);box-shadow:0 18px 60px -10px rgba(20,10,60,.45);
    border-right-color:transparent;border-radius:0 26px 26px 0;}
  ${P} .pk.pk-peek .pk-side{z-index:60;}
}
@media (min-width: 1081px) {
  ${P} .pk.pk-open{grid-template-columns:var(--pk-rail) minmax(0,1fr);}
  ${P} .pk.pk-open .pk-main{padding-left:6px;}
}
@media (min-width: 641px) and (max-width: 1080px) {
  ${P} .pk-sidescrim{display:block;position:fixed;inset:0;z-index:55;border:0;padding:0;background:rgba(14,12,26,.35);}
  ${P} .pk-main{padding-left:14px;}
}
/* Narrower still: the big cards and the to-do list and goals one under the
   other, rather than each squeezed to a column too thin for its figures. */
@media (min-width: 641px) and (max-width: 880px) {
  ${P} .pk-now-top{grid-template-columns:1fr;}
  ${P} .pk-today{grid-template-columns:1fr;}
  ${P} .pk-today > .sec:nth-child(-n+2){grid-column:1/-1;}
}

@media (max-width: 640px) {
  ${P} .pk{grid-template-columns:1fr;}
  ${P} .pk-side, ${P} .pk-sidescrim{display:none;}
  ${P} .pk-main{grid-column:1;padding:calc(18px + env(safe-area-inset-top) + env(titlebar-area-height, 0px))
    calc(14px + env(safe-area-inset-right)) calc(112px + env(safe-area-inset-bottom)) calc(14px + env(safe-area-inset-left));}
  ${P} .pk-hello h1{font-size:25px;}
  ${P} .pk-now-top{grid-template-columns:1fr;gap:12px;}
  ${P} .pk-hero-wrap .runbar-time{font-size:46px;}
  ${P} .pk-big{font-size:34px;}
  ${P} .pk-tabbar{display:flex;position:fixed;left:12px;right:12px;bottom:calc(12px + env(safe-area-inset-bottom));z-index:50;
    justify-content:space-around;padding:8px;border-radius:26px;
    background:color-mix(in srgb, var(--card) 92%, transparent);backdrop-filter:blur(10px);
    box-shadow:0 12px 30px -12px rgba(40,30,120,.4);}
  ${P} .pk-barbtn{display:flex;flex-direction:column;align-items:center;gap:2px;border:0;background:none;font:inherit;
    font-size:11px;font-weight:700;color:var(--faint);padding:6px 10px;border-radius:18px;cursor:pointer;min-width:58px;}
  ${P} .pk-barbtn.on{color:var(--jade);background:var(--jade-soft);}
  ${P} .pk-scrim{display:block;position:fixed;inset:0;z-index:51;border:0;background:rgba(14,12,26,.35);}
  ${P} .pk-more{display:flex;flex-direction:column;gap:4px;position:fixed;right:12px;bottom:calc(92px + env(safe-area-inset-bottom));
    z-index:52;background:var(--card);border-radius:22px;padding:8px;box-shadow:0 18px 40px -16px rgba(20,10,60,.5);min-width:180px;}
  ${P} .pk-moreitem{display:flex;align-items:center;gap:12px;border:0;background:none;font:inherit;font-weight:600;
    color:var(--ink);padding:12px 14px;border-radius:14px;cursor:pointer;text-align:left;}
  ${P} .pk-moreitem.on{background:var(--jade-soft);color:var(--jade);}
  ${P} .toast{bottom:calc(100px + env(safe-area-inset-bottom));}
  /* Answer buttons two by two rather than squeezed into one row. */
  ${P} .payact{display:grid;grid-template-columns:1fr 1fr;gap:8px;}
  ${P} .payact .btn{width:100%;padding:11px 10px;}
  ${P} .payact .inp{grid-column:1/-1;}
}

@media print {
  ${P} .pk{display:block;}
  ${P} .pk-side, ${P} .pk-tabbar{display:none;}
}
`;
