/**
 * Pocket's arrangement of the shared screens: a phone app. Things you tap sit
 * in rows you swipe sideways, projects are tiles two to a row, the totals are
 * coloured cards, and the history reads as a timeline. Only placement and
 * shape live here; the colours are css.js's tokens, so another style's palette
 * could be put on this layout.
 */
const P = '.mtr[data-look="pocket"]';

export const POCKET_LAYOUT = `
/* ---- swipe rows: Start again, goals, statement totals, sort ---- */
${P} .agains, ${P} .stmt-totals{display:flex;flex-wrap:nowrap;overflow-x:auto;scroll-snap-type:x mandatory;
  scrollbar-width:none;gap:10px;padding:4px 2px 10px;margin:0 -2px;}
${P} .agains::-webkit-scrollbar, ${P} .stmt-totals::-webkit-scrollbar{display:none;}
${P} .panel.agains{background:none;box-shadow:none;border:0;}
${P} .again{flex:none;scroll-snap-align:start;display:grid;grid-template-columns:auto 1fr;grid-template-rows:auto auto;
  column-gap:10px;align-items:center;border:0;border-radius:999px;padding:8px 18px 8px 8px;background:var(--card);box-shadow:var(--shadow);}
${P} .again::before{content:"";grid-row:1/3;width:34px;height:34px;border-radius:50%;background:var(--pk-hero);}
${P} .again::after{content:"";grid-row:1/3;grid-column:1;justify-self:center;width:0;height:0;margin-left:3px;
  border-left:10px solid var(--pk-white);border-top:6px solid transparent;border-bottom:6px solid transparent;}
${P} .again-name, ${P} .again-task{grid-column:2;white-space:nowrap;}
${P} .again:hover{background:var(--jade-soft);}

/* Goals: a card each, side by side, swiped on a phone. */
${P} .trg{background:var(--raise);border-radius:20px;padding:16px 18px;}
${P} .trg + .trg{border-top:0;margin-top:12px;padding-top:16px;}
${P} .bar{height:12px;background:var(--jade-soft);}
${P} .bar-fill{background:var(--pk-hero);}

/* Today: what was tracked, as tiles. */
${P} .pk-today .panel:has(> .trow){display:grid;grid-template-columns:repeat(auto-fill,minmax(150px,1fr));gap:10px;
  background:none;box-shadow:none;padding:0;}
${P} .pk-today .panel > .trow{display:flex;flex-direction:column;align-items:flex-start;gap:2px;padding:16px;border:0;
  background:var(--card);border-radius:20px;box-shadow:var(--shadow);}
${P} .pk-today .panel > .trow .trow-amt{order:-1;font-family:var(--sans);font-size:22px;font-weight:800;letter-spacing:-.02em;}
${P} .pk-today .panel > .trow .trow-time{font-family:var(--sans);font-weight:600;color:var(--jade);}

/* Recent and every list of past days: a timeline. */
${P} .day .panel{background:none;box-shadow:none;padding:0 0 0 22px;position:relative;}
${P} .day .panel::before{content:"";position:absolute;left:7px;top:6px;bottom:6px;width:2px;border-radius:2px;background:var(--line-hi);}
${P} .day .row{position:relative;background:var(--card);border:0;border-radius:18px;padding:12px 16px;margin-bottom:8px;box-shadow:var(--shadow);}
${P} .day .row::before{content:"";position:absolute;left:-20px;top:50%;width:12px;height:12px;margin-top:-6px;border-radius:50%;
  background:var(--jade);box-shadow:0 0 0 3px var(--paper);}
${P} .day-head{padding-left:22px;}

/* ---- Work and Life ---- */
${P} .grand{background:var(--pk-wallet);color:var(--pk-white);border-radius:26px;padding:20px 22px;}
${P} .grand .eyebrow, ${P} .grand .dash-sub{color:var(--pk-white);opacity:.8;}
${P} .grand-amt{color:var(--pk-white);font-family:var(--sans);font-weight:800;letter-spacing:-.03em;}
${P} .grand .fx-btn{background:rgba(255,255,255,.16);color:var(--pk-white);border:0;}
${P} .sortbar{flex-wrap:nowrap;overflow-x:auto;scrollbar-width:none;padding-bottom:4px;}
${P} .sortbtn{flex:none;border-radius:999px;}
/* A tile: its colour chip top left, the Start button top right, the name
   under them, then the money in two soft wells, the task chips, and the last
   fortnight as bars. */
${P} .stack .card.pcard{grid-template-columns:auto minmax(0,1fr);grid-template-areas:"icon go" "id id";
  gap:14px 12px;align-items:center;align-content:start;position:relative;padding:18px;}
${P} .stack .card.pcard::before{content:"";grid-area:icon;width:40px;height:40px;border-radius:13px;background:var(--pk-hero);}
${P} .stack .card:nth-child(4n+2)::before{background:linear-gradient(140deg,var(--pk-coral),var(--pk-sun));}
${P} .stack .card:nth-child(4n+3)::before{background:linear-gradient(140deg,var(--jade-hi),var(--pk-mark-2));}
${P} .stack .card:nth-child(4n+4)::before{background:linear-gradient(140deg,var(--jade),var(--pk-coral));}
/* The brand purple as text: dark on light paper, light on dark. */
${P} .pcard{--pk-ink-accent:color-mix(in srgb,var(--pk-mark-1) 62%,var(--ink));}
${P} .stack .pcard .pc-head{display:contents;}
${P} .stack .pcard .pc-id{grid-area:id;}
${P} .stack .pcard .pc-go{grid-area:go;justify-self:end;}
${P} .stack .pcard > .pc-body, ${P} .stack .pcard > .pc-tasks, ${P} .stack .pcard > .pc-act{grid-column:1/-1;}
${P} .stack .card-amt{font-family:var(--sans);font-size:24px;font-weight:800;letter-spacing:-.02em;}
${P} .stack .card-meta, ${P} .stack .card-dur, ${P} .pc-owed-note, ${P} .pc-last, ${P} .pc-fortnight-word{font-family:var(--sans);}
${P} .pc-body{display:grid;grid-template-columns:repeat(auto-fit,minmax(140px,1fr));gap:8px;align-items:stretch;}
${P} .pc-earned, ${P} .pc-owed{background:var(--pk-soft);border-radius:16px;padding:12px 14px;text-align:left;min-width:0;}
/* Two currencies can be wider than a well: the second goes under the first. */
${P} .pc-earned .card-amt, ${P} .pc-owed-amt{white-space:normal;overflow-wrap:anywhere;}
${P} .pc-owed-amt{font:800 18px var(--sans);letter-spacing:-.01em;color:var(--pk-ink-accent);}
/* Coral as text and under white text is a shade deeper, to read clearly. */
${P} .pc-owed.late .pc-label, ${P} .pc-owed.late .pc-owed-amt, ${P} .pc-late{color:var(--pk-coral-ink);}
${P} .pc-label{letter-spacing:.06em;}
${P} .pc-go{border:0;background:var(--pk-hero);color:var(--pk-white);padding:9px 16px 9px 14px;
  box-shadow:0 10px 20px -12px var(--pk-glow);}
${P} .pc-go:hover{background:var(--pk-hero);color:var(--pk-white);filter:brightness(1.08);}
${P} .pc-go.pc-stop, ${P} .pc-go.pc-stop:hover{background:var(--pk-coral-deep);color:var(--pk-white);}
${P} .pc-go.pc-switch, ${P} .pc-go.pc-switch:hover{background:var(--pk-soft);color:var(--pk-ink-accent);box-shadow:none;}
${P} .pc-chip{border:0;background:var(--pk-soft);color:var(--ink-2);}
${P} .pc-chip.pc-open{background:color-mix(in srgb,var(--pk-mark-1) 16%,transparent);color:var(--pk-ink-accent);}
${P} .pc-chip.pc-review{background:color-mix(in srgb,var(--pk-sun) 18%,transparent);color:var(--amber);}
${P} .pc-act{border-top:0;padding-top:0;}
${P} .pc-spark{height:22px;width:92px;gap:3px;}
${P} .pc-spark i{border-radius:3px;background:var(--line);}
${P} .pc-spark i.on{background:var(--pk-ink-accent);opacity:.6;}
${P} .pc-spark i.today.on{background:var(--pk-mark-2);opacity:1;}
${P} .stack .card.pcard.live{box-shadow:var(--shadow),0 0 0 2px var(--pk-mark-1);border-color:transparent;}
${P} .pcard.live .pc-last{color:var(--pk-ink-accent);font-weight:600;}

/* ---- Money ---- */
${P} .stmt-card{flex:0 0 min(78%,260px);scroll-snap-align:start;border:0;border-radius:22px;background:var(--card);box-shadow:var(--shadow);}
${P} .stmt-card:first-child{background:var(--pk-hero);color:var(--pk-white);}
${P} .stmt-card:first-child *{color:inherit;}
${P} .hist-month .sec-head, ${P} .hist-coming .sec-head{position:sticky;top:0;z-index:2;background:var(--paper);padding:8px 0;}

/* ---- Insights ---- */
${P} .dash-head .segmented{flex:1;}
${P} .dash-head .seg{flex:1;}
${P} .tile{position:relative;padding:62px 18px 16px;}
${P} .tile::before{content:"";position:absolute;left:18px;top:16px;width:34px;height:34px;border-radius:12px;background:var(--pk-hero);}
${P} .tile:nth-child(2)::before{background:linear-gradient(140deg,var(--pk-coral),var(--pk-sun));}
${P} .tile:nth-child(3)::before{background:linear-gradient(140deg,var(--jade-hi),var(--pk-mark-2));}
${P} .tile-val{font-family:var(--sans);font-weight:800;}

/* ---- Tasks: pills to pick, the tasks as tiles ---- */
${P} .pk-taskpick{display:flex;gap:8px;overflow-x:auto;scrollbar-width:none;padding:2px 2px 14px;margin:0 -2px;}
${P} .pk-pill{flex:none;display:flex;align-items:center;gap:8px;border:0;border-radius:999px;padding:9px 10px 9px 16px;cursor:pointer;
  background:var(--card);color:var(--ink-2);font:inherit;font-weight:700;font-size:14px;box-shadow:var(--shadow);}
${P} .pk-pill b{min-width:26px;padding:2px 7px;border-radius:999px;background:var(--jade-soft);color:var(--jade);font-size:12.5px;}
${P} .pk-pill.on{background:var(--pk-hero);color:var(--pk-white);}
${P} .pk-pill.on b{background:rgba(255,255,255,.22);color:var(--pk-white);}
${P} .pk-tasklist{display:grid;grid-template-columns:repeat(auto-fill,minmax(210px,1fr));gap:12px;}
${P} .pk-task{display:flex;flex-direction:column;align-items:flex-start;gap:4px;min-width:0;text-align:left;cursor:pointer;
  border:0;border-radius:22px;padding:16px 16px 14px;background:var(--card);box-shadow:var(--shadow);color:var(--ink);font:inherit;
  border-top:5px solid var(--pk-tone, var(--jade));}
${P} .pk-task.t-review{--pk-tone:var(--pk-sun);} ${P} .pk-task.t-accepted{--pk-tone:var(--jade);}
${P} .pk-task.t-rejected{--pk-tone:var(--pk-coral);} ${P} .pk-task.t-open{--pk-tone:var(--pk-mark-2);}
${P} .pk-task.run{box-shadow:0 0 0 2px var(--jade), var(--shadow);}
${P} .pk-task-name{font-weight:800;font-size:15.5px;line-height:1.3;overflow-wrap:anywhere;
  display:-webkit-box;-webkit-line-clamp:3;-webkit-box-orient:vertical;overflow:hidden;}
${P} .pk-task-proj{font-size:13px;color:var(--muted);max-width:100%;overflow-wrap:anywhere;}
${P} .pk-task-foot{display:flex;flex-wrap:wrap;align-items:baseline;justify-content:space-between;gap:6px 8px;width:100%;margin-top:auto;padding-top:8px;}
${P} .pk-task-foot b{font-size:19px;font-weight:800;letter-spacing:-.02em;white-space:nowrap;}
/* The tile's tick box sits in its corner; its moves along the bottom. */
${P} .pk-task{position:relative;}
${P} .pk-task > .tm-check{position:absolute;top:14px;right:14px;width:18px;height:18px;}
${P} .pk-task:has(> .tm-check) .pk-task-name{padding-right:26px;}
${P} .pk-task .tm-moves{width:100%;margin-top:8px;}
/* A tile asking for the time takes the whole row: half a phone is too narrow
   for the time box and its two buttons. */
${P} .pk-task:has(.tm-asking){grid-column:1/-1;}
${P} .pk-task-when{font-size:12px;font-weight:700;color:var(--muted);background:var(--raise);border-radius:999px;padding:3px 9px;}
${P} .pk-tasklist + .controls{margin-top:16px;}

/* ---- the round + on every screen ---- */
${P} .pk-fab{position:fixed;z-index:49;right:calc(28px + env(safe-area-inset-right));bottom:calc(28px + env(safe-area-inset-bottom));
  display:flex;align-items:center;gap:8px;border:0;border-radius:999px;padding:12px 20px 12px 14px;cursor:pointer;
  background:var(--pk-hero);color:var(--pk-white);font:inherit;font-weight:800;font-size:15px;box-shadow:0 14px 30px -10px var(--pk-glow);}
${P} .pk-fab span{display:grid;place-items:center;width:28px;height:28px;border-radius:50%;background:rgba(255,255,255,.22);
  font-size:22px;line-height:1;font-weight:700;}
${P} .pk-fab:active{transform:scale(.97);}
${P} .pk-fab.open span{transform:rotate(45deg);}
${P} .pk-fab-scrim{display:block;position:fixed;inset:0;z-index:48;border:0;background:rgba(14,12,26,.35);}
${P} .pk-fab-menu{position:fixed;z-index:49;right:calc(28px + env(safe-area-inset-right));bottom:calc(92px + env(safe-area-inset-bottom));
  display:flex;flex-direction:column;gap:4px;min-width:190px;padding:8px;border-radius:22px;background:var(--card);
  box-shadow:0 18px 40px -16px rgba(20,10,60,.5);}
${P} .pk-fab-menu .pk-moreitem{display:flex;align-items:center;gap:12px;border:0;background:none;font:inherit;font-weight:600;
  color:var(--ink);padding:11px 14px;border-radius:14px;cursor:pointer;text-align:left;}
${P} .pk-fab-menu .pk-moreitem:hover{background:var(--jade-soft);}
${P} .pk-fab-plus{display:grid;place-items:center;width:26px;height:26px;border-radius:50%;background:var(--pk-hero);color:var(--pk-white);font-weight:700;}
/* Room at the foot of every page so the + never sits on the last row. */
${P} .pk-inner{padding-bottom:70px;}

/* ---- a project: its meter as the big coloured card ---- */
${P} .face{background:var(--pk-hero);color:var(--pk-white);border:0;box-shadow:0 18px 40px -22px var(--pk-glow);}
/* The task picker opens inside the card but is a card of its own, in the page's
   colours: none of the white-on-colour rules reach into it. */
${P} .face *:not(.prompt, .prompt *){color:inherit;}
${P} .face .prompt{color:var(--ink);}
${P} .face .state, ${P} .face .task-chip, ${P} .face .boost-tag{background:rgba(255,255,255,.18);border:0;}
/* The project's own tags (Paused, Done) too: their usual pale amber is made
   for a white card, and on this one the white text would sit on pale yellow. */
${P} .face .tag:not(.prompt *){background:rgba(255,255,255,.22);color:var(--pk-white);border:0;}
${P} .face .tick{background:rgba(255,255,255,.35);}
${P} .face .tick.filled{background:rgba(255,255,255,.6);} ${P} .face .tick.head{background:var(--pk-white);}
${P} .face .btn.primary:not(.prompt *){background:var(--pk-white);color:var(--pk-on-white);box-shadow:none;}
${P} .face .btn.ghost:not(.prompt *){background:rgba(255,255,255,.14);border-color:transparent;}
${P} .face .money, ${P} .face .clock-main{font-family:var(--sans);font-weight:800;}

@media (max-width: 640px) {
  /* Now, top to bottom: the meter, one tap to start again, goals, to-dos, today, the timeline. */
  ${P} .pk-today{display:flex;flex-direction:column;}
  ${P} .pk-today > .sec:has(.agains){order:-3;margin-top:4px;}
  ${P} .pk-today > .sec:has(.trg, .goal-foot){order:-2;}
  /* Two goals or more: swiped sideways, one card at a time. */
  ${P} .pk-today > .sec .panel:has(.trg ~ .trg){display:flex;gap:10px;overflow-x:auto;scroll-snap-type:x mandatory;scrollbar-width:none;
    background:none;box-shadow:none;padding:0 0 6px;}
  ${P} .pk-today > .sec .panel:has(.trg ~ .trg) .trg{flex:0 0 84%;scroll-snap-align:start;margin:0;background:var(--card);box-shadow:var(--shadow);}
  ${P} .pk-today > .sec .panel:has(.trg ~ .trg) .goal-foot{flex:none;align-self:center;margin:0 8px;}
  ${P} .pk-today .panel:has(> .trow){grid-template-columns:1fr 1fr;}

  /* Work and Life: two tiles to a row, New project floats above the tab bar. */
  ${P} .pk-work .stack, ${P} .pk-life .stack{grid-template-columns:1fr 1fr;gap:10px;}
  ${P} .stack .card.pcard{padding:14px;gap:10px;}
  ${P} .stack .card.pcard::before{width:32px;height:32px;border-radius:11px;}
  ${P} .stack .card-name{font-size:15px;overflow-wrap:anywhere;}
  ${P} .stack .card-meta{display:-webkit-box;-webkit-line-clamp:2;-webkit-box-orient:vertical;overflow:hidden;}
  ${P} .stack .card-amt{font-size:19px;}
  /* Half a phone wide: the button is its icon, the wells stack, and the
     fortnight sits under the last-worked line. */
  ${P} .pc-go{width:32px;height:32px;padding:0;justify-content:center;}
  ${P} .pc-go-word{display:none;}
  ${P} .pc-earned, ${P} .pc-owed{padding:10px 11px;border-radius:13px;}
  ${P} .pc-owed-amt{font-size:15px;}
  ${P} .pc-act{flex-direction:column;align-items:flex-start;gap:6px;}
  ${P} .pc-last{white-space:normal;}
  ${P} .pc-spark{width:100%;}
  ${P} .pc-fortnight{width:100%;}
  ${P} .pc-fortnight-word{display:none;}
  /* The + does New project here, so the page's own button would be a second one. */
  ${P} .pk-work > .sec:last-child .controls, ${P} .pk-life > .sec:last-child .controls{display:none;}
  ${P} .pk-fab{right:calc(18px + env(safe-area-inset-right));bottom:calc(98px + env(safe-area-inset-bottom));}
  ${P} .pk-fab-menu{right:calc(18px + env(safe-area-inset-right));bottom:calc(162px + env(safe-area-inset-bottom));}

  ${P} .tiles{grid-template-columns:1fr 1fr;}
  ${P} .pk-tasklist{grid-template-columns:1fr 1fr;gap:10px;}
  ${P} .pk-task{padding:14px 13px 12px;}
  ${P} .pk-task-name{font-size:14.5px;}
  ${P} .pk-task-foot{flex-wrap:wrap;}
  /* Settings: a list, the question on the left and the answer on the right. */
  ${P} .pk-settings .panel > .field{display:grid;grid-template-columns:minmax(0,1fr) minmax(0,44%);align-items:center;gap:12px;
    padding:10px 0;margin:0;border-bottom:1px solid var(--line-2);}
  ${P} .pk-settings .panel > .field .eyebrow{text-transform:none;letter-spacing:0;font-size:14px;font-weight:600;color:var(--ink);margin:0;}
  ${P} .pk-settings .panel > .field .inp{border-radius:999px;background:var(--jade-soft);border-color:transparent;color:var(--jade);
    font-weight:700;font-size:13.5px;padding:8px 12px;}
  ${P} .face{border-radius:28px;}
}
`;
