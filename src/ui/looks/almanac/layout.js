/**
 * Almanac's arrangement of the shared screens: a newspaper. No cards; sections
 * open under a rule with a small-capital heading, figures are reached along a
 * dotted leader as in a price list, goals sit in a boxed weather report, and
 * projects are numbered listings. Only placement and shape live here; the
 * colours are css.js's tokens.
 */
const P = '.mtr[data-look="almanac"]';
const S = `${P} .al-main`;

export const ALMANAC_LAYOUT = `
/* ---- sections: a rule above, a small-capital heading, no box ---- */
${S} .panel, ${S} .tile, ${S} .stmt-card{background:none;border:0;border-radius:0;box-shadow:none;padding:0;}
${S} .sec{margin-top:30px;}
${S} .sec-head{border-top:2px solid var(--ink);border-bottom:1px solid var(--line);padding:6px 0;margin-bottom:6px;}
${S} .sec-head .eyebrow:first-child{color:var(--ink);font-weight:700;}

/* ---- price-list rows: name, a dotted leader, the figures ---- */
${S} .trow, ${S} .row{grid-template-columns:minmax(0,1fr) auto auto;gap:10px;padding:9px 0;border-bottom:1px solid var(--line-2);}
${S} .trow > div:first-of-type, ${S} .row > div:first-child{display:flex;align-items:baseline;gap:6px;min-width:0;}
${S} .trow > div:first-of-type::after, ${S} .row > div:first-child::after{content:"";flex:1 1 20px;min-width:20px;
  border-bottom:2px dotted var(--line-hi);transform:translateY(-4px);}
${S} .trow-label, ${S} .row-when{font:500 16px var(--sans);white-space:nowrap;overflow:hidden;text-overflow:ellipsis;flex:0 1 auto;}
${S} .trow-sub, ${S} .row-meta{margin:0;font:italic 13px var(--sans);color:var(--muted);white-space:nowrap;overflow:hidden;
  text-overflow:ellipsis;flex:0 1 auto;}
${S} .trow-time, ${S} .trow-amt, ${S} .row-amt{font:500 15px var(--sans);font-variant-numeric:lining-nums tabular-nums;}
${S} .trow-amt, ${S} .row-amt{font-weight:600;}
${S} .trow.pick{grid-template-columns:auto minmax(0,1fr) auto auto;}
${S} .day-head{border-bottom:1px solid var(--ink);padding:14px 0 4px;}
${S} .day-name{font:700 17px var(--sans);}
${S} .day-sum{font:italic 14px var(--sans);color:var(--muted);}

/* ---- Today ---- */
/* Start again: a line of text, the way a paper says "continued on". */
${S} .panel.agains{display:block;font-size:16px;}
${S} .again{display:inline;border:0;background:none;padding:0;border-radius:0;}
${S} .again + .again::before{content:" · ";color:var(--faint);}
${S} .again-name{font:600 16px var(--sans);border-bottom:1px solid var(--al-red);}
${S} .again-task{font:italic 14px var(--sans);margin-left:4px;}
${S} .again-task::before{content:"(";} ${S} .again-task::after{content:")";}
${S} .again:hover{background:none;} ${S} .again:hover .again-name{color:var(--al-red);}

/* To-dos: notices, a ballot box each. */
${S} .obj{padding:9px 0;border-bottom:1px solid var(--line-2);}
${S} .obj-check input{width:16px;height:16px;border-radius:0;accent-color:var(--ink);}
${S} .obj-text{font-size:16px;}

/* Goals: the weather box. */
${S} .sec:has(.trg, .goal-foot) .panel{border:1px solid var(--ink);padding:14px 16px;box-shadow:4px 4px 0 var(--al-offset);background:var(--card);}
${S} .sec:has(.trg, .goal-foot) .sec-head{border:0;padding-bottom:2px;}
${S} .sec:has(.trg, .goal-foot) .sec-head .eyebrow:first-child::before{content:"The weather · ";color:var(--al-red);}
${S} .trg-name{font:700 18px var(--sans);}
${S} .goal-val{font:600 15px var(--sans);}
${S} .bar{height:3px;border-radius:0;background:var(--line);}
${S} .bar-fill{border-radius:0;background:var(--al-red);}
${S} .goal-pace{font:italic 14px var(--sans);}

/* ---- Work and Life: numbered listings ---- */
${P} .al-work .stack, ${P} .al-life .stack{counter-reset:lst;}
/* A listing: its number, the name with a ruled START box beside it, the
   italic standfirst, then two columns (earned, owed) under small capitals,
   the tasks in a line of small capitals, and a footnote rule with the
   fortnight in ink. */
${S} .stack .card{counter-increment:lst;display:grid;grid-template-columns:minmax(0,1fr);gap:10px;align-content:start;
  border-top:1px solid var(--ink);padding:12px 0 14px;}
${S} .stack .card::before{content:"No. " counter(lst);font:600 10.5px var(--al-label);letter-spacing:.16em;
  text-transform:uppercase;color:var(--al-red);margin-bottom:-6px;}
${S} .stack .card.pcard.live{box-shadow:none;border-color:var(--ink);}
${S} .stack .card.live::before{content:"No. " counter(lst) " · On the clock";}
${S} .stack .card-meta{font:italic 14px var(--sans);}
${S} .stack .card-amt{font:600 22px var(--sans);text-align:left;}
${S} .stack .card-dur{font:italic 13px var(--sans);text-align:left;}
${S} .pc-body{display:grid;grid-template-columns:repeat(auto-fit,minmax(150px,1fr));gap:8px 20px;align-items:start;}
${S} .pc-owed{text-align:left;padding-left:16px;border-left:1px solid var(--line);}
${S} .pc-earned, ${S} .pc-owed{min-width:0;}
${S} .pc-earned .card-amt, ${S} .pc-owed-amt{white-space:normal;}
${S} .pc-label{font:600 10px var(--al-label);letter-spacing:.16em;color:var(--muted);margin-bottom:4px;}
${S} .pc-owed-amt{font:600 22px var(--sans);color:var(--ink);}
${S} .pc-owed.late .pc-owed-amt, ${S} .pc-owed.late .pc-label, ${S} .pc-late{color:var(--al-red);}
${S} .pc-owed-note{font:italic 13px var(--sans);}
${S} .pc-go{border-radius:2px;border-color:var(--ink);color:var(--ink);background:none;
  font:600 10.5px var(--al-label);letter-spacing:.14em;text-transform:uppercase;padding:6px 10px;}
${S} .pc-go:hover{background:var(--ink);color:var(--paper);}
${S} .pc-go.pc-stop{border-color:var(--al-red);color:var(--al-red);}
${S} .pc-go.pc-stop:hover{background:var(--al-red);color:var(--paper);}
${S} .pc-go.pc-switch{border-color:var(--line-hi);color:var(--ink-2);}
${S} .pc-tasks{gap:0;}
${S} .pc-chip{font:600 10.5px var(--al-label);letter-spacing:.14em;text-transform:uppercase;padding:0;border:0;
  border-radius:0;background:none;color:var(--ink-2);}
${S} .pc-chip + .pc-chip::before{content:"·";margin:0 8px;color:var(--faint);}
${S} .pc-chip.pc-review{background:none;color:var(--amber);}
${S} .pc-chip.pc-done{background:none;color:var(--ink);}
${S} .pc-chip.pc-rejected{background:none;color:var(--al-red);}
${S} .pc-act{border-top:1px dotted var(--line-hi);padding-top:8px;}
${S} .pc-last, ${S} .pc-fortnight-word{font:italic 13px var(--sans);}
${S} .pcard.live .pc-last{color:var(--al-red);}
${S} .pc-spark{gap:2px;height:16px;}
${S} .pc-spark i{border-radius:0;background:var(--line);}
${S} .pc-spark i.on{background:var(--ink);opacity:.55;}
${S} .pc-spark i.today.on{background:var(--al-red);opacity:1;}
${S} .grand{border-bottom:1px solid var(--line);padding-bottom:12px;}
${S} .grand-amt{font-size:clamp(34px,8vw,52px);}
${S} .sortbtn{border-radius:0;border:0;border-bottom:1px solid transparent;background:none;font:600 11px var(--al-label);
  letter-spacing:.12em;text-transform:uppercase;padding:3px 0;margin-right:10px;}
${S} .sortbtn.on{background:none;color:var(--ink);border-bottom-color:var(--al-red);}

/* ---- Tasks: four ruled columns of listings ---- */
${P} .al-taskcols{display:grid;grid-template-columns:repeat(4,minmax(0,1fr));margin-top:18px;border-top:3px double var(--ink);}
${P} .al-tcol{padding:10px 18px 18px;border-left:1px solid var(--line);min-width:0;}
${P} .al-tcol:first-child{border-left:0;padding-left:0;}
${P} .al-tcol:last-child{padding-right:0;}
${P} .al-tcol-h{display:flex;justify-content:space-between;align-items:baseline;margin:0 0 6px;padding-bottom:6px;border-bottom:1px solid var(--ink);
  font:700 11.5px var(--al-label);letter-spacing:.16em;text-transform:uppercase;}
${P} .al-tcol-h span{font:italic 500 15px var(--sans);letter-spacing:0;color:var(--muted);}
${P} .al-tcol.t-rejected .al-tcol-h{color:var(--al-red);}
${P} .al-task{display:block;width:100%;text-align:left;border:0;border-bottom:1px solid var(--line-2);background:none;padding:9px 0;
  cursor:pointer;color:var(--ink);font:inherit;}
${P} .al-task:hover .al-task-name{color:var(--al-red);}
${P} .al-task-line{display:flex;align-items:baseline;gap:6px;}
${P} .al-task-line::after{content:"";order:1;flex:1 1 14px;min-width:14px;border-bottom:2px dotted var(--line-hi);transform:translateY(-4px);}
${P} .al-task-name{font:600 16px/1.25 var(--sans);overflow-wrap:anywhere;min-width:0;}
${P} .al-task-h{order:2;flex:none;font:500 14px var(--sans);}
${P} .al-task-by{display:block;font:italic 13.5px var(--sans);color:var(--muted);margin-top:2px;}
${P} .al-task.run .al-task-name::before{content:"● ";color:var(--al-red);}
${P} .al-task{cursor:pointer;}
${P} .al-task-line .tm-check{align-self:center;}
${P} .al-task .tm-moves{margin-top:6px;}
${P} .al-task-none{font:italic 14px var(--sans);color:var(--faint);margin:10px 0;}

/* ---- Money and Insights: figures in ruled columns ---- */
${S} .stmt-totals, ${S} .tiles{display:grid;grid-template-columns:repeat(auto-fit,minmax(150px,1fr));gap:0;
  border-top:1px solid var(--ink);border-bottom:1px solid var(--ink);}
${S} .stmt-card, ${S} .tile{padding:12px 16px;border-left:1px solid var(--line);}
${S} .stmt-card:first-child, ${S} .tile:first-child{border-left:0;padding-left:0;}
${S} .tile-val{font-size:34px;}
${S} .hist-month > .sec-head, ${S} .hist-coming > .sec-head{border-top-width:1px;}

/* ---- Settings: two columns of notices on a wide page ---- */
${P} .al-settings{columns:2 340px;column-gap:44px;column-rule:1px solid var(--line);}
${P} .al-settings .settings-sec{break-inside:avoid;border:0;border-top:2px solid var(--ink);border-radius:0;background:none;
  box-shadow:none;padding:10px 0 0;margin:0 0 26px;}
${P} .al-settings .settings-title{font:700 22px var(--sans);letter-spacing:0;text-transform:none;}

/* ---- a project: an article, its name the headline ---- */
${S} .face{background:none;border:0;border-top:3px double var(--ink);border-bottom:1px solid var(--ink);border-radius:0;padding:14px 0 18px;box-shadow:none;}
${S} .plate-name{font:700 38px/1.05 var(--sans);}
${S} .plate-for{font:600 11px var(--al-label);letter-spacing:.16em;text-transform:uppercase;color:var(--muted);margin-top:6px;}
${S} .plate-rate{font:italic 15px var(--sans);}
${S} .money{font-family:var(--sans);font-weight:600;}
${S} .rail{height:14px;gap:3px;}
${S} .tick{border-radius:0;width:1px;}
${S} .tick.filled{background:var(--ink-2);} ${S} .tick.head{background:var(--al-red);}

@media (min-width: 761px) {
  /* The front page's lead: notices and the weather side by side, ruled apart. */
  ${P} .al-today{display:grid;grid-template-columns:minmax(0,1fr) minmax(0,1fr);gap:0 30px;align-items:start;}
  ${P} .al-today > *{grid-column:1/-1;}
  ${P} .al-today > .sec:has(.todos){grid-column:1;}
  ${P} .al-today > .sec:has(.trg, .goal-foot){grid-column:2;}
}
@media (max-width: 900px) {
  ${P} .al-taskcols{grid-template-columns:1fr 1fr;}
  ${P} .al-tcol:nth-child(3){border-left:0;padding-left:0;}
  ${P} .al-tcol:nth-child(2){padding-right:0;}
}
@media (max-width: 640px) {
  ${P} .al-taskcols{grid-template-columns:1fr;}
  ${P} .al-tcol{border-left:0;padding:10px 0 14px;}
  ${S} .trow-label, ${S} .row-when{font-size:15px;}
  /* History lines: the leader runs from the time to the figure, the detail beneath. */
  ${S} .row > div:first-child{flex-wrap:wrap;row-gap:0;}
  ${S} .row-meta{order:3;flex-basis:100%;}
  ${S} .pay-tab .trow > div:first-of-type, ${S} .face ~ .sec .trow > div:first-of-type{flex-wrap:wrap;row-gap:0;}
  ${S} .pay-tab .trow-sub, ${S} .face ~ .sec .trow-sub{order:3;flex-basis:100%;white-space:normal;}
  ${S} .plate-name{font-size:30px;}
  ${S} .stmt-totals, ${S} .tiles{grid-template-columns:1fr 1fr;}
  ${S} .stmt-card:nth-child(odd), ${S} .tile:nth-child(odd){border-left:0;padding-left:0;}
  ${S} .stmt-card:nth-child(n+3), ${S} .tile:nth-child(n+3){border-top:1px solid var(--line);}
  /* The weather comes first on a phone, as the box under a paper's masthead does. */
  ${P} .al-today{display:flex;flex-direction:column;}
  ${P} .al-today > .sec:has(.trg, .goal-foot){order:-1;margin-top:18px;}
}
`;
