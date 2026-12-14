/**
 * Almanac's colours, type and layout, scoped to `.mtr[data-look="almanac"]`:
 * ink on warm paper, serif type, ruled lines instead of cards, square corners.
 * The shared tokens are redefined so every screen takes the palette; the
 * night edition swaps paper and ink.
 */
const P = '.mtr[data-look="almanac"]';

const DARK = `
  --paper:#15130F; --card:#1C1915; --raise:#25211A;
  --ink:#EDE5D3; --ink-2:#D2C8B4; --muted:#B4AA96; --faint:#7F7765;
  --line:#37322A; --line-2:#25211A; --line-hi:#4A4438;
  --jade:#86B58A; --jade-hi:#9CC79F; --jade-soft:#1F2A20; --jade-soft-hi:#263427;
  --on-jade:#15130F;
  --flag:#E2694F; --flag-soft:#33201A; --flag-line:#4F2C22;
  --amber:#D8A64B; --amber-hi:#E6B762; --amber-soft:#2E2615; --amber-line:#4A3D20;
  --warn-line:#4A3D20; --warn-bg:#1F1B12;
  --idle-face:#1E1A12; --idle-tick:#4A3D20;
  --heat-work-1:#1F2A20; --heat-work-2:#35553A; --heat-work-3:#5F8C63; --heat-work-4:#86B58A;
  --heat-life-1:#25211A; --heat-life-2:#37322A; --heat-life-3:#5A5344; --heat-life-4:#7F7765;
  --pill:#25211A;
  --inverse:#EDE5D3; --on-inverse:#15130F;
  --jade-on-inverse:#3F6B45; --amber-on-inverse:#8A6420;
  --al-red:#E2694F; --al-ribbon:#2A251D; --al-ribbon-ink:#EDE5D3; --al-offset:#0C0B08;
  --al-dot:rgba(255,255,255,.018); --al-dot-glow:rgba(226,105,79,.25);
  color-scheme:dark;
`;

export const ALMANAC_CSS = `
@import url('https://fonts.googleapis.com/css2?family=Newsreader:opsz,wght@6..72,400;6..72,500;6..72,600;6..72,700&display=swap');

${P} {
  --paper:#F4EFE4; --card:#FBF8F1; --raise:#F0EADD;
  --ink:#1C1A15; --ink-2:#3E3A32; --muted:#5B554A; --faint:#8D8574;
  --line:#CFC5B0; --line-2:#E6DFCF; --line-hi:#B5AA92;
  --jade:#3F6B45; --jade-hi:#4C7F53; --jade-soft:#DCE8D9; --jade-soft-hi:#CDE0CA;
  --on-jade:#FBF8F1;
  --flag:#A8321F; --flag-soft:#F6E1DA; --flag-line:#E7C3B8;
  --amber:#96680F; --amber-hi:#B07A15; --amber-soft:#F3E7CC; --amber-line:#E0CDA0;
  --warn-line:#E0CDA0; --warn-bg:#FAF3E2;
  --idle-face:#FBF6EA; --idle-tick:#E0CDA0;
  --heat-work-1:#DCE8D9; --heat-work-2:#A9C6A8; --heat-work-3:#6E9871; --heat-work-4:#3F6B45;
  --heat-life-1:#E6DFCF; --heat-life-2:#CFC5B0; --heat-life-3:#A89E87; --heat-life-4:#8D8574;
  --pill:#FBF8F1;
  --inverse:#1C1A15; --on-inverse:#F4EFE4;
  --jade-on-inverse:#A9D0AC; --amber-on-inverse:#E8C98A;
  --sans:'Newsreader',Georgia,'Times New Roman',serif;
  --mono:'Newsreader',Georgia,'Times New Roman',serif;
  --al-label:'Archivo',system-ui,'Segoe UI',sans-serif;
  --shadow:none;
  --al-red:#B8402A; --al-ribbon:#1C1A15; --al-ribbon-ink:#F4EFE4; --al-offset:#E6DFCF;
  --al-dot:rgba(0,0,0,.025); --al-dot-glow:rgba(224,100,75,.25);
  padding:0; font-size:16px; line-height:1.45;
  background-image:radial-gradient(var(--al-dot) 1px, transparent 1px); background-size:4px 4px;
}
@media (prefers-color-scheme: dark) { ${P}:not([data-theme="light"]) { ${DARK} } }
${P}[data-theme="dark"] { ${DARK} }

/* ---- the frame: ribbon, masthead, sections ---- */
${P} .al{min-height:100vh;padding-top:env(titlebar-area-height, 0px);}
${P} .al-ribbon{position:sticky;top:env(titlebar-area-height, 0px);z-index:30;background:var(--al-ribbon);color:var(--al-ribbon-ink);}
${P} .al-ribbon .runbar{max-width:1200px;margin:0 auto;padding:9px calc(40px + env(safe-area-inset-right)) 9px calc(40px + env(safe-area-inset-left));
  border:0;border-radius:0;background:none;color:inherit;box-shadow:none;font-family:var(--al-label);font-size:13px;}
${P} .al-ribbon .runbar + .runbar{border-top:1px solid var(--line);}
${P} .al-ribbon .runbar-dot{background:var(--al-red);box-shadow:0 0 0 4px var(--al-dot-glow);}
${P} .al-ribbon .runbar-name, ${P} .al-ribbon .runbar-what{color:inherit;}
${P} .al-ribbon .runbar-task{color:inherit;opacity:.75;}
${P} .al-ribbon .runbar-time{margin-left:auto;font:500 21px var(--sans);color:inherit;font-variant-numeric:lining-nums tabular-nums;}
${P} .al-ribbon .runbar-amt, ${P} .al-ribbon .runbar-limit, ${P} .al-ribbon .runbar-tag{color:inherit;opacity:.85;background:none;border:0;
  font-family:var(--al-label);}
${P} .al-ribbon .runbar-main{color:inherit;}
${P} .al-ribbon .runbar-stop{background:none;color:inherit;border:1px solid currentColor;border-radius:2px;padding:5px 14px;
  font:600 11.5px var(--al-label);letter-spacing:.1em;text-transform:uppercase;}

${P} .al-mast{max-width:1200px;margin:0 auto;padding:24px calc(40px + env(safe-area-inset-right)) 0 calc(40px + env(safe-area-inset-left));}
${P} .al-mast-top{display:flex;justify-content:space-between;align-items:flex-end;gap:16px;padding-bottom:10px;border-bottom:3px double var(--ink);}
${P} .al-brand{font:700 44px/1 var(--sans);letter-spacing:-.01em;}
${P} .al-brand{display:flex;align-items:center;gap:12px;}
${P} .al-brand .meter-mark{width:42px;height:42px;flex:none;}
/* the mark: the app icon's dial printed as a barometer, ink rings and a red needle */
${P} .mk-almanac .mk-ring{fill:none;stroke:var(--ink);stroke-width:18;}
${P} .mk-almanac .mk-ring.thin{stroke-width:7;}
${P} .mk-almanac .mk-tick{stroke:var(--ink);stroke-width:14;}
${P} .mk-almanac .mk-tick.major{stroke-width:22;}
${P} .mk-almanac .mk-arc{fill:none;stroke:var(--ink);stroke-width:30;}
${P} .mk-almanac .mk-needle{fill:var(--al-red);stroke:var(--al-red);stroke-width:8;stroke-linejoin:round;}
${P} .mk-almanac .mk-hub{fill:var(--ink);}
${P} .mk-almanac .mk-pin{fill:var(--paper);}
${P} .al-brand i{color:var(--al-red);font-style:normal;}
${P} .al-date{font:400 17px var(--sans);text-align:right;}
${P} .al-date small{display:block;font:600 10.5px var(--al-label);letter-spacing:.16em;text-transform:uppercase;color:var(--faint);margin-top:2px;}
${P} .al-nav{display:flex;gap:28px;padding:10px 0;border-bottom:1px solid var(--ink);overflow-x:auto;scrollbar-width:none;}
${P} .al-navbtn{border:0;border-bottom:2px solid transparent;background:none;padding:2px 0;cursor:pointer;white-space:nowrap;
  font:600 12px var(--al-label);letter-spacing:.18em;text-transform:uppercase;color:var(--muted);}
${P} .al-navbtn:hover{color:var(--ink);}
${P} .al-navbtn.on{color:var(--ink);border-bottom-color:var(--al-red);}

${P} .al-main{max-width:1200px;margin:0 auto;padding:26px calc(40px + env(safe-area-inset-right)) 60px calc(40px + env(safe-area-inset-left));}
${P} .al-h1{margin:0;font:700 44px/1.05 var(--sans);letter-spacing:-.015em;}
${P} .al-dek{margin:10px 0 6px;font-size:18px;color:var(--muted);max-width:680px;}
${P} .al-back{border:0;background:none;padding:0;margin-bottom:16px;cursor:pointer;color:var(--al-red);
  font:600 12px var(--al-label);letter-spacing:.12em;text-transform:uppercase;border-bottom:1px solid var(--al-red);}
${P} .al-sc{font:600 11px var(--al-label);letter-spacing:.16em;text-transform:uppercase;color:var(--muted);}
${P} .al-link{border:0;background:none;padding:0;margin-top:14px;cursor:pointer;color:var(--al-red);
  font:600 12px var(--al-label);letter-spacing:.1em;text-transform:uppercase;border-bottom:1px solid var(--al-red);}
${P} .al-red{color:var(--al-red);}

/* ---- Today: the front page, money in a box on the right ---- */
${P} .al-front{display:grid;grid-template-columns:minmax(0,1.6fr) minmax(0,1fr);gap:0 44px;}
${P} .al-side{border-left:1px solid var(--line);padding-left:44px;}
${P} .al-box{background:var(--card);border:1px solid var(--ink);padding:18px 20px;box-shadow:5px 5px 0 var(--al-offset);position:sticky;top:80px;}
${P} .al-box-date{font:500 19px var(--sans);margin-top:6px;}
${P} .al-box-amt{font:600 46px/1.05 var(--sans);margin:4px 0 2px;overflow-wrap:anywhere;}
${P} .al-box-from{color:var(--muted);}
${P} .al-box-lines{margin-top:12px;}
${P} .al-box-lines div{display:flex;justify-content:space-between;gap:10px;padding:5px 0;border-top:1px dotted var(--line);font-size:14px;}
${P} .al-box-note{margin:10px 0 0;font-size:14px;color:var(--muted);}

/* ---- Money: the next paydays as a strip ---- */
${P} .al-strip{display:grid;grid-template-columns:repeat(4,minmax(0,1fr));margin:18px 0 8px;border-top:1px solid var(--ink);border-bottom:1px solid var(--ink);}
${P} .al-pd{padding:14px 16px 16px;border-left:1px solid var(--line);min-width:0;}
${P} .al-pd:first-child{border-left:0;}
${P} .al-pd.next{background:var(--card);}
${P} .al-pd-d{color:var(--muted);font-size:14px;}
${P} .al-pd-d b{display:block;font:600 26px/1.1 var(--sans);color:var(--ink);}
${P} .al-pd-a{font:600 26px var(--sans);margin:8px 0 2px;overflow-wrap:anywhere;}
${P} .al-pd.next .al-pd-a{color:var(--al-red);}
${P} .al-pd-co{font-size:13px;color:var(--muted);}

/* ---- the shared screens: ruled paper rather than cards ---- */
${P} .num{font-variant-numeric:lining-nums tabular-nums;}
${P} .eyebrow, ${P} .settings-title, ${P} .tile .eyebrow{font-family:var(--al-label);letter-spacing:.16em;}
${P} .panel, ${P} .tile, ${P} .face, ${P} .whatsnew, ${P} .prompt{border-radius:2px;border-color:var(--line);background:var(--card);}
${P} .banner{border-radius:2px;}
${P} .card{border-radius:0;border:0;border-top:3px solid var(--ink);background:none;padding:14px 0 16px;}
${P} .card:hover{transform:none;border-top-color:var(--al-red);}
${P} .card-name{font-size:22px;}
${P} .btn{border-radius:2px;font-family:var(--al-label);font-size:12px;letter-spacing:.1em;text-transform:uppercase;}
${P} .btn.primary{background:var(--ink);color:var(--paper);border-color:var(--ink);}
${P} .btn.primary:hover{background:var(--ink-2);border-color:var(--ink-2);}
${P} .inp{border-radius:2px;}
${P} .segmented, ${P} .tabs{border-radius:2px;}
${P} .seg, ${P} .tab{border-radius:2px;font-family:var(--al-label);}
${P} .tag, ${P} .state, ${P} .chip{border-radius:2px;font-family:var(--al-label);}
${P} .grand-amt, ${P} .tile-val, ${P} .clock{font-family:var(--sans);font-weight:600;}
${P} .look-opt, ${P} .icon-opt{border-radius:2px;}
${P} .al-work .stack, ${P} .al-life .stack{display:grid;grid-template-columns:repeat(auto-fill,minmax(300px,1fr));gap:0 36px;}
${P} .al-work .stack > *, ${P} .al-life .stack > *{margin:0;}
${P} .foot{margin-top:44px;padding-top:14px;border-top:3px double var(--ink);}

@media (max-width: 760px) {
  ${P} .al-front{grid-template-columns:1fr;}
  ${P} .al-side{border-left:0;padding-left:0;margin:22px 0 8px;}
  ${P} .al-box{position:static;}
  ${P} .al-strip{grid-template-columns:1fr 1fr;}
  ${P} .al-pd:nth-child(3){border-left:0;}
  ${P} .al-pd:nth-child(n+3){border-top:1px solid var(--line);}
}
@media (max-width: 640px) {
  ${P} .al-mast{padding:calc(14px + env(safe-area-inset-top)) calc(16px + env(safe-area-inset-right)) 0 calc(16px + env(safe-area-inset-left));}
  ${P} .al-brand{font-size:32px;}
  ${P} .al-brand .meter-mark{width:32px;height:32px;}
  ${P} .al-date{font-size:13.5px;}
  ${P} .al-nav{display:grid;grid-template-columns:repeat(4,auto);justify-content:space-between;gap:8px 12px;overflow:visible;}
  ${P} .al-navbtn{letter-spacing:.12em;font-size:11.5px;justify-self:start;}
  ${P} .al-main{padding:18px calc(16px + env(safe-area-inset-right)) 40px calc(16px + env(safe-area-inset-left));}
  ${P} .al-ribbon .runbar{padding:8px 16px;}
  ${P} .al-ribbon .runbar-time{font-size:18px;}
  ${P} .al-h1{font-size:32px;}
  ${P} .al-dek{font-size:16px;}
  ${P} .al-box-amt{font-size:38px;}
  ${P} .payact{display:grid;grid-template-columns:1fr 1fr;gap:8px;}
  ${P} .payact .btn{width:100%;padding:10px;}
  ${P} .payact .inp{grid-column:1/-1;}
}

@media print {
  ${P} .al-ribbon, ${P} .al-mast{display:none;}
}
`;
