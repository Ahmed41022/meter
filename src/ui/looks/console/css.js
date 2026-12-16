/**
 * Console's colours, type and layout, scoped to `.mtr[data-look="console"]`.
 * Lime on near-black, monospaced figures, square-ish corners. The shared
 * tokens are redefined so every screen takes the palette; in the light theme
 * the lime darkens to stay readable on white.
 */
const P = '.mtr[data-look="console"]';

const DARK = `
  --paper:#0B0D0F; --card:#121518; --raise:#181C20;
  --ink:#E6EBE8; --ink-2:#C2CBC6; --muted:#9AA5A0; --faint:#626C68;
  --line:#262C32; --line-2:#181C20; --line-hi:#323A41;
  --jade:#C8F53A; --jade-hi:#D6FF5C; --jade-soft:#232C12; --jade-soft-hi:#2C3814;
  --on-jade:#0B0D0F;
  --flag:#FF6B7F; --flag-soft:#3A1A20; --flag-line:#5A2630;
  --amber:#FFB547; --amber-hi:#FFC76E; --amber-soft:#33270F; --amber-line:#4D3A16;
  --warn-line:#4D3A16; --warn-bg:#1E1A10;
  --idle-face:#1A170E; --idle-tick:#4D3A16;
  --heat-work-1:#232C12; --heat-work-2:#4A6416; --heat-work-3:#86B51F; --heat-work-4:#C8F53A;
  --heat-life-1:#20252A; --heat-life-2:#323A41; --heat-life-3:#4E5860; --heat-life-4:#6E7880;
  --pill:#20252A;
  --inverse:#E6EBE8; --on-inverse:#0B0D0F;
  --jade-on-inverse:#5D7F00; --amber-on-inverse:#8A5A00;
  --shadow:none;
  --cs-lime:#C8F53A; --cs-on-lime:#0B0D0F; --cs-cyan:#4FD6E8; --cs-glow:rgba(200,245,58,.35);
  --cs-rail:#121518; --cs-p3:#20252A;
  --cs-mark-tile:#1A1F23; --cs-mark-edge:#323A41;
  color-scheme:dark;
`;

export const CONSOLE_CSS = `
@import url('https://fonts.googleapis.com/css2?family=Barlow:wght@400;500;600;700&family=JetBrains+Mono:wght@400;500;600;700&display=swap');

${P} {
  --paper:#EEF0EC; --card:#FFFFFF; --raise:#F7F8F5;
  --ink:#14181A; --ink-2:#3A433E; --muted:#566059; --faint:#8B948E;
  --line:#DFE3DC; --line-2:#ECEEE9; --line-hi:#CFD5CC;
  --jade:#4F6E00; --jade-hi:#5D7F00; --jade-soft:#EAF5C8; --jade-soft-hi:#DDF0A6;
  --on-jade:#FFFFFF;
  --flag:#D63A54; --flag-soft:#FBE6EA; --flag-line:#F0C4CC;
  --amber:#C77700; --amber-hi:#DB8600; --amber-soft:#FBEFD9; --amber-line:#EED8AE;
  --warn-line:#EED8AE; --warn-bg:#FDF7EA;
  --idle-face:#FCFAF3; --idle-tick:#EED8AE;
  --heat-work-1:#EAF5C8; --heat-work-2:#C5E27A; --heat-work-3:#8DB42A; --heat-work-4:#4F6E00;
  --heat-life-1:#ECEEE9; --heat-life-2:#CFD5CC; --heat-life-3:#A9B1AA; --heat-life-4:#8B948E;
  --pill:#FFFFFF;
  --inverse:#14181A; --on-inverse:#EEF0EC;
  --jade-on-inverse:#C8F53A; --amber-on-inverse:#FFC76E;
  --sans:'Barlow',system-ui,-apple-system,'Segoe UI',sans-serif;
  --mono:'JetBrains Mono',ui-monospace,'Cascadia Mono',Consolas,monospace;
  --shadow:none;
  --cs-lime:#C8F53A; --cs-on-lime:#14181A; --cs-cyan:#0B8EA3; --cs-glow:rgba(120,170,0,.25);
  --cs-rail:#FFFFFF; --cs-p3:#ECEEE9;
  --cs-mark-tile:#14181A; --cs-mark-edge:#14181A; --cs-mark-off:#3A433E; --cs-mark-ink:#E6EBE8;
  padding:0; font-size:14.5px;
}
@media (prefers-color-scheme: dark) { ${P}:not([data-theme="light"]) { ${DARK} } }
${P}[data-theme="dark"] { ${DARK} }

/* ---- the frame: rail, top bar, body, status line ---- */
${P} .cs{display:grid;grid-template-columns:64px minmax(0,1fr);grid-template-rows:auto 1fr auto;min-height:100vh;
  padding-top:env(titlebar-area-height, 0px);}
${P} .cs-rail{grid-row:1/4;position:sticky;top:env(titlebar-area-height, 0px);height:calc(100vh - env(titlebar-area-height, 0px));
  display:flex;flex-direction:column;align-items:center;gap:4px;padding:12px 0;background:var(--cs-rail);border-right:1px solid var(--line);}
${P} .cs-rail svg.cs-logo{width:36px;height:36px;margin-bottom:12px;stroke:none;}
/* the mark: a terminal tile, the app icon's dial as lime ticks, a blinking cursor */
${P} .mk-console .mk-tile{fill:var(--cs-mark-tile);stroke:var(--cs-mark-edge);stroke-width:12;}
${P} .mk-console .mk-tick{stroke:var(--cs-mark-off);stroke-width:30;stroke-linecap:round;}
${P} .mk-console .mk-tick.on{stroke:var(--cs-lime);}
${P} .mk-console .mk-needle{stroke:var(--cs-mark-ink);stroke-width:26;stroke-linecap:round;}
${P} .mk-console .mk-hub, ${P} .mk-console .mk-cursor{fill:var(--cs-lime);}
${P} .mk-console .mk-cursor{animation:cs-blink 1.1s steps(1) infinite;}
@keyframes cs-blink{50%{opacity:0;}}
@media (prefers-reduced-motion: reduce){ ${P} .mk-console .mk-cursor{animation:none;} }
${P} .cs-ri{width:52px;height:50px;border-radius:10px;border:0;background:none;display:grid;place-items:center;align-content:center;gap:3px;
  color:var(--faint);position:relative;cursor:pointer;font:inherit;padding:0;}
${P} .cs-ri:hover{color:var(--ink-2);}
${P} .cs-ri small{font:600 8.5px var(--sans);letter-spacing:.06em;text-transform:uppercase;}
${P} .cs-ri.on{background:var(--cs-p3);color:var(--jade);}
${P} .cs-ri.on::before{content:"";position:absolute;left:-6px;top:12px;bottom:12px;width:3px;border-radius:2px;background:var(--cs-lime);}
${P} .cs svg, ${P} .cs-palette svg{width:20px;height:20px;stroke:currentColor;fill:none;stroke-width:1.8;stroke-linecap:round;stroke-linejoin:round;flex:none;}

${P} .cs-top{grid-column:2;position:sticky;top:env(titlebar-area-height, 0px);z-index:20;display:flex;align-items:center;gap:14px;
  min-height:52px;padding:8px 20px;background:var(--paper);border-bottom:1px solid var(--line);}
${P} .cs-crumb{font-weight:600;font-size:15px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;min-width:0;}
${P} .cs-sep{color:var(--faint);font-weight:400;}
${P} .cs-crumb-back{border:0;background:none;padding:0;font:inherit;color:var(--jade);cursor:pointer;}
${P} .cs-cmd{margin-left:auto;display:flex;align-items:center;gap:10px;width:340px;max-width:50%;padding:7px 12px;border-radius:8px;
  border:1px solid var(--line-hi);background:var(--raise);color:var(--faint);font:inherit;font-size:13px;cursor:pointer;}
${P} .cs-cmd:hover{border-color:var(--jade);}
${P} .cs-cmd svg{width:16px;height:16px;}
${P} .cs-kbd{margin-left:auto;font:600 11px var(--mono);border:1px solid var(--line-hi);border-bottom-width:2px;border-radius:4px;
  padding:1px 5px;color:var(--muted);white-space:nowrap;}

${P} .cs-body{grid-column:2;min-width:0;padding:18px 20px 28px;}
/* The page in the middle of the window, not against the rail. */
${P} .cs-body > *{max-width:1100px;margin-left:auto;margin-right:auto;}
${P} .cs-foot-m{display:none;}

${P} .cs-status{grid-column:2;position:sticky;bottom:0;z-index:20;display:flex;align-items:center;gap:18px;min-height:34px;padding:0 16px;
  border-top:1px solid var(--line);background:var(--cs-rail);font:12px var(--mono);color:var(--muted);}
${P} .cs-rec{display:flex;align-items:center;gap:8px;border:0;background:none;color:var(--jade);font:600 12px var(--mono);cursor:pointer;padding:0;}
${P} .cs-rec i{width:8px;height:8px;border-radius:50%;background:var(--cs-lime);box-shadow:0 0 10px var(--cs-lime);}
${P} .cs-rec-name{color:var(--muted);font-weight:400;}
${P} .cs-status-r{margin-left:auto;}
${P} .cs-status .foot{margin:0;flex-direction:row;gap:14px;}
${P} .cs-status .version{margin:0;}

/* ---- Track: the running meter as a big monospaced clock ---- */
${P} .cs-track .runbar{flex-wrap:wrap;align-content:flex-start;gap:8px 12px;padding:18px 20px;margin-bottom:14px;border-radius:12px;
  border:1px solid var(--cs-lime);background:var(--card);box-shadow:0 8px 30px -12px var(--cs-glow);}
${P} .cs-track .runbar-what{flex:1 1 calc(100% - 24px);}
${P} .cs-track .runbar-name{font-size:18px;}
${P} .cs-track .runbar-time{flex-basis:100%;order:2;font:600 56px/1 var(--mono);letter-spacing:-.03em;color:var(--ink);margin:4px 0;}
${P} .cs-track .runbar.behind .runbar-time{font-size:30px;}
${P} .cs-track .runbar-limit, ${P} .cs-track .runbar-amt, ${P} .cs-track .runbar-tag{order:3;font:600 12px var(--mono);
  padding:3px 8px;border-radius:5px;border:1px solid var(--line-hi);background:var(--cs-p3);color:var(--ink-2);}
${P} .cs-track .runbar-amt{color:var(--jade);border-color:var(--jade);}
${P} .cs-track .runbar-main{order:4;}
${P} .cs-track .runbar-stop{order:5;margin-left:auto;background:var(--cs-lime);color:var(--cs-on-lime);border-color:var(--cs-lime);
  border-radius:8px;font-weight:700;padding:8px 18px;}
${P} .runbar{border-radius:10px;}
/* A boost running: a gold edge round the card, the money in gold. */
${P} .cs-track .runbar.boosted{box-shadow:0 0 0 2px var(--boost);}
${P} .cs-track .runbar.boosted .runbar-amt{color:var(--boost-ink);border-color:var(--boost);}
/* The gold dot on the Bonus tab while a rate boost runs. */
${P} .cs-ri{position:relative;}
${P} .cs-ri .live-dot{position:absolute;top:7px;right:calc(50% - 16px);margin:0;width:7px;height:7px;}

/* ---- Track on a wide screen: to-dos and goals side by side ---- */
@media (min-width: 900px) {
  ${P} .cs-today{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:0 14px;align-items:start;}
  ${P} .cs-today > *{grid-column:1/-1;}
  ${P} .cs-today > .sec:nth-child(-n+2){grid-column:auto;}
}

/* ---- Tasks: the board ---- */
${P} .cs-colpick{display:none;}
${P} .cs-board{display:grid;grid-template-columns:repeat(4,minmax(0,1fr));gap:12px;align-items:start;}
${P} .cs-col{background:var(--card);border:1px solid var(--line);border-radius:12px;min-width:0;}
${P} .cs-colhead{display:flex;align-items:center;gap:8px;padding:11px 13px;border-bottom:1px solid var(--line);font-weight:600;font-size:13px;}
${P} .cs-dot{width:8px;height:8px;border-radius:2px;}
${P} .cs-dot.lime{background:var(--cs-lime);} ${P} .cs-dot.amber{background:var(--amber);}
${P} .cs-dot.cyan{background:var(--cs-cyan);} ${P} .cs-dot.rose{background:var(--flag);}
${P} .cs-count{margin-left:auto;font:600 11px var(--mono);color:var(--muted);background:var(--cs-p3);border-radius:4px;padding:1px 6px;}
${P} .cs-cards{padding:10px;display:flex;flex-direction:column;gap:8px;}
${P} .cs-task{display:flex;flex-direction:column;gap:4px;text-align:left;width:100%;padding:10px 12px;border-radius:9px;cursor:pointer;
  background:var(--raise);border:1px solid var(--line-hi);color:inherit;font:inherit;}
${P} .cs-task:hover{border-color:var(--jade);}
${P} .cs-task.run{border-color:var(--cs-lime);box-shadow:0 8px 30px -12px var(--cs-glow);}
/* A long name wraps onto a second line (then stops) rather than running out of the card. */
${P} .cs-task-top{display:flex;justify-content:space-between;align-items:flex-start;gap:10px;min-width:0;}
${P} .cs-task-id{flex:1;min-width:0;font:600 13px/1.35 var(--mono);overflow-wrap:anywhere;
  display:-webkit-box;-webkit-line-clamp:2;-webkit-box-orient:vertical;overflow:hidden;}
${P} .cs-task-top .tm-check{margin-top:2px;}
${P} .cs-task .tm-moves{margin-top:4px;}
${P} .cs-task-h{flex:none;font:12px/1.5 var(--mono);color:var(--muted);white-space:nowrap;}
/* The project and how the task finished ("Handed in Nov 16 · paid"): two lines
   at most, so "paid" is not the part cut off. */
${P} .cs-task-sub{font-size:12.5px;color:var(--muted);overflow:hidden;display:-webkit-box;-webkit-box-orient:vertical;-webkit-line-clamp:2;}
/* The board may use a wide window's whole width. */
${P} .cs-body > .cs-tasks{max-width:1600px;}
${P} .cs-more, ${P} .cs-ghost{font-size:12.5px;color:var(--faint);text-align:center;padding:6px;}
${P} .cs-more{border:1px dashed var(--line-hi);border-radius:9px;background:none;font:inherit;font-size:12.5px;cursor:pointer;}
${P} .cs-more:hover{color:var(--jade);border-color:var(--jade);}
${P} .cs-ghost{border:1px dashed var(--line-hi);border-radius:9px;}

/* ---- Ctrl K ---- */
${P} .cs-scrim{position:fixed;inset:0;z-index:70;border:0;background:rgba(0,0,0,.45);}
${P} .cs-palette{position:fixed;z-index:71;top:12vh;left:50%;transform:translateX(-50%);width:min(640px,calc(100vw - 24px));
  background:var(--card);border:1px solid var(--line-hi);border-radius:14px;box-shadow:0 30px 80px -20px rgba(0,0,0,.6);overflow:hidden;}
${P} .cs-q{width:100%;border:0;border-bottom:1px solid var(--line);background:none;color:var(--ink);font:inherit;font-size:16px;
  padding:14px 16px;outline:none;}
${P} .cs-list{max-height:min(420px,60vh);overflow:auto;padding:4px 0 8px;}
${P} .cs-grp{padding:8px 16px 4px;font-size:11px;color:var(--faint);text-transform:uppercase;letter-spacing:.08em;}
${P} .cs-it{display:flex;align-items:center;gap:12px;width:100%;padding:9px 16px;border:0;background:none;color:var(--ink);
  font:inherit;font-size:14px;text-align:left;cursor:pointer;}
${P} .cs-it.on{background:var(--cs-p3);}
${P} .cs-none{padding:14px 16px;color:var(--muted);}

/* ---- the shared screens: tighter, squarer, numbers in mono ---- */
${P} .panel, ${P} .tile, ${P} .face, ${P} .banner, ${P} .whatsnew, ${P} .prompt{border-radius:12px;}
${P} .card{border-radius:12px;}
${P} .card:hover{border-color:var(--jade);}
${P} .btn{border-radius:8px;}
${P} .inp{border-radius:7px;font-family:var(--mono);}
${P} .segmented, ${P} .tabs{border-radius:8px;}
${P} .seg, ${P} .tab{border-radius:6px;}
${P} .tag, ${P} .state, ${P} .chip{border-radius:5px;font-family:var(--mono);}
${P} .ledger-group{font-family:var(--mono);}
${P} .eyebrow{letter-spacing:.08em;}
${P} .grand-amt, ${P} .tile-val, ${P} .card-amt, ${P} .clock{font-family:var(--mono);letter-spacing:-.02em;}
${P} .cs-work .stack, ${P} .cs-life .stack{display:grid;grid-template-columns:repeat(auto-fill,minmax(280px,1fr));gap:12px;}
${P} .cs-work .stack > *, ${P} .cs-life .stack > *{margin:0;}

@media (max-width: 640px) {
  ${P} .cs{grid-template-columns:1fr;grid-template-rows:auto 1fr;}
  ${P} .cs-rail{position:fixed;left:0;right:0;bottom:0;top:auto;height:auto;z-index:50;flex-direction:row;justify-content:space-around;
    gap:0;padding:6px 2px calc(8px + env(safe-area-inset-bottom));border-right:0;border-top:1px solid var(--line);}
  ${P} .cs-logo{display:none;}
  ${P} .cs-ri{width:auto;flex:1;height:48px;}
  ${P} .cs-ri small{font-size:8px;letter-spacing:.03em;}
  ${P} .cs-ri.on::before{left:14px;right:14px;top:-7px;bottom:auto;width:auto;height:3px;}
  ${P} .cs-top{grid-column:1;padding:10px 14px;padding-top:calc(10px + env(safe-area-inset-top));gap:10px;}
  ${P} .cs-cmd{width:auto;max-width:none;}
  ${P} .cs-cmd .cs-kbd{display:none;}
  ${P} .cs-body{grid-column:1;padding:14px 14px calc(88px + env(safe-area-inset-bottom));}
  ${P} .cs-status{display:none;}
  ${P} .cs-foot-m{display:block;}
  ${P} .cs-track .runbar-time{font-size:44px;}
  ${P} .cs-colpick{display:flex;gap:2px;padding:3px;margin-bottom:10px;border-radius:10px;background:var(--card);border:1px solid var(--line);}
  ${P} .cs-colbtn{flex:1;padding:7px 0;border:0;border-radius:7px;background:none;font:inherit;font-size:12.5px;font-weight:600;color:var(--faint);cursor:pointer;}
  ${P} .cs-colbtn.on{background:var(--cs-p3);color:var(--ink);}
  ${P} .cs-board{grid-template-columns:1fr;}
  ${P} .cs-col{display:none;}
  ${P} .cs-col.on{display:block;}
  ${P} .cs-palette{top:10px;}
  ${P} .toast{bottom:calc(84px + env(safe-area-inset-bottom));}
  ${P} .payact{display:grid;grid-template-columns:1fr 1fr;gap:8px;}
  ${P} .payact .btn{width:100%;padding:10px;}
  ${P} .payact .inp{grid-column:1/-1;}
}

@media print {
  ${P} .cs{display:block;padding:0;}
  ${P} .cs-rail, ${P} .cs-top, ${P} .cs-status{display:none;}
}
`;
