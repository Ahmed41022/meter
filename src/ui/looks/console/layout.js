/**
 * Console's arrangement of the shared screens: a terminal. No boxes, one line
 * per thing, rules between rows, headings written like comments, lists that
 * read as logs and tables. Twice as much on a screen as the other styles.
 * Only placement and shape live here; the colours are css.js's tokens.
 */
const P = '.mtr[data-look="console"]';

export const CONSOLE_LAYOUT = `
/* ---- no boxes: panels become ruled lists ---- */
${P} .cs-screen .panel, ${P} .cs-screen .tile, ${P} .cs-screen .card, ${P} .cs-screen .stmt-card{background:none;border:0;
  border-radius:0;box-shadow:none;}
${P} .cs-screen .panel{padding:0;border-top:1px solid var(--line-hi);}
${P} .cs-screen .sec{margin-top:20px;}
${P} .cs-screen .sec-head{margin-bottom:4px;flex-wrap:wrap;gap:2px 12px;}
${P} .cs-screen .sec-head > .eyebrow:first-child::before, ${P} .settings-title::before{content:"## ";color:var(--jade);}
${P} .cs-screen .eyebrow{font-family:var(--mono);font-size:11px;}

/* rows: one line each, figures in columns */
${P} .cs-screen .trow, ${P} .cs-screen .row{padding:7px 0;border-bottom:1px dashed var(--line);gap:12px;align-items:baseline;}
${P} .cs-screen .trow:first-child{padding-top:7px;}
${P} .cs-screen .trow > div, ${P} .cs-screen .row > div{display:flex;align-items:baseline;gap:10px;min-width:0;}
${P} .cs-screen .trow-label, ${P} .cs-screen .row-when{font:500 13px var(--mono);white-space:nowrap;overflow:hidden;text-overflow:ellipsis;}
${P} .cs-screen .trow-sub, ${P} .cs-screen .row-meta{margin:0;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;font-size:11px;}
${P} .cs-screen .trow-amt, ${P} .cs-screen .row-amt{font-size:13px;min-width:74px;text-align:right;}
${P} .cs-screen .trow-time{font-size:12px;min-width:54px;text-align:right;}
${P} .cs-screen .trow.clickable:hover, ${P} .cs-screen .row.clickable:hover{background:var(--cs-p3);}
${P} .cs-screen .payrow{border-bottom:1px dashed var(--line);}

/* a day of history: a log, the day as a header line */
${P} .cs-screen .day-head{font-family:var(--mono);border-bottom:1px solid var(--line-hi);padding:10px 0 4px;margin:0;}
${P} .cs-screen .day-name{font:600 12px var(--mono);text-transform:uppercase;letter-spacing:.04em;}
${P} .cs-screen .day-name::before{content:"$ ";color:var(--jade);}
${P} .cs-screen .day .panel{border-top:0;}
${P} .cs-screen .day .row{grid-template-columns:1fr auto;}

/* to-dos: terse lines with square boxes */
${P} .cs-screen .obj{padding:6px 0;border-bottom:1px dashed var(--line);}
${P} .cs-screen .obj-check input{width:14px;height:14px;border-radius:0;}
${P} .cs-screen .obj-text{font:13px var(--mono);}
${P} .cs-screen .obj-add, ${P} .cs-screen .todo-done{margin-top:8px;}

/* Start again: prompts, not buttons */
${P} .cs-screen .panel.agains{border-top:0;gap:4px 16px;}
${P} .cs-screen .again{flex-direction:row;align-items:baseline;gap:8px;border:0;background:none;padding:2px 0;border-radius:0;}
${P} .cs-screen .again::before{content:">";color:var(--jade);font:700 13px var(--mono);}
${P} .cs-screen .again-name{font:600 13px var(--mono);}
${P} .cs-screen .again:hover{background:none;}
${P} .cs-screen .again:hover .again-name{color:var(--jade);}

/* goals: a segmented meter, like a progress bar in a terminal */
${P} .cs-screen .trg{padding:10px 0;}
${P} .cs-screen .trg + .trg{margin-top:0;padding-top:10px;border-top:1px dashed var(--line);}
${P} .cs-screen .bar{height:10px;border-radius:0;background:repeating-linear-gradient(90deg,var(--line-hi) 0 5px,transparent 5px 7px);}
${P} .cs-screen .bar-fill{border-radius:0;background:repeating-linear-gradient(90deg,var(--jade) 0 5px,transparent 5px 7px);}

/* ---- Projects and Life: a table, numbered ---- */
${P} .cs-screen .grand{display:flex;align-items:baseline;flex-wrap:wrap;gap:4px 14px;margin-bottom:12px;padding-right:40px;}
${P} .cs-screen .grand-amt{font-size:26px;}
${P} .cs-screen .sortbar{gap:2px 12px;}
${P} .cs-screen .sortbtn{border:0;background:none;padding:2px 0;font:12px var(--mono);color:var(--muted);border-radius:0;}
${P} .cs-screen .sortbtn.on{color:var(--jade);background:none;}
${P} .cs-screen .sortbtn.on::before{content:"[";} ${P} .cs-screen .sortbtn.on::after{content:"]";}
${P} .cs-work .stack, ${P} .cs-life .stack{display:block;counter-reset:prj;border-top:1px solid var(--line-hi);}
/* A project is a numbered log entry: the name and its [start] on the first
   line, the money as two labelled columns, then the task counts in
   brackets and the fortnight as a bar strip. */
${P} .cs-screen .stack .card{counter-increment:prj;display:grid;grid-template-columns:28px minmax(0,1fr);gap:8px 10px;align-content:start;
  align-items:baseline;padding:12px 4px 10px;border-bottom:1px dashed var(--line);}
${P} .cs-screen .stack .card::before{content:counter(prj, decimal-leading-zero);font:11px var(--mono);color:var(--faint);grid-row:1;}
${P} .cs-screen .stack .card > *{grid-column:2;}
${P} .cs-screen .stack .card:hover{background:var(--cs-p3);}
${P} .cs-screen .stack .card.live{box-shadow:inset 3px 0 0 var(--jade);border-color:var(--line);}
${P} .cs-screen .pc-head{align-items:baseline;}
${P} .cs-screen .card-name{font:600 14px var(--mono);letter-spacing:0;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;}
${P} .cs-screen .card-meta{font-size:11px;margin-top:2px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;}
${P} .cs-screen .card-amt{font-size:15px;}
${P} .cs-screen .card-dur{font-size:11px;margin-top:2px;}
${P} .cs-screen .pc-body{display:grid;grid-template-columns:repeat(auto-fit,minmax(180px,1fr));gap:6px 24px;align-items:start;}
${P} .cs-screen .pc-owed{text-align:left;}
${P} .cs-screen .pc-label{font:11px var(--mono);letter-spacing:0;text-transform:lowercase;margin-bottom:3px;}
${P} .cs-screen .pc-label::before{content:"// ";color:var(--jade);}
${P} .cs-screen .pc-owed-amt{font-size:15px;color:var(--ink);}
${P} .cs-screen .pc-owed.late .pc-owed-amt{color:var(--flag);}
${P} .cs-screen .pc-go{font:600 11.5px var(--mono);border-radius:4px;padding:3px 8px;border-color:var(--jade);background:none;}
${P} .cs-screen .pc-go:hover{background:var(--jade);color:var(--on-jade);}
${P} .cs-screen .pc-go-word{text-transform:lowercase;}
${P} .cs-screen .pc-tasks{gap:2px 12px;}
${P} .cs-screen .pc-chip{font:11.5px var(--mono);padding:0;border:0;border-radius:0;background:none;color:var(--ink-2);}
${P} .cs-screen .pc-chip::before{content:"[";color:var(--faint);}
${P} .cs-screen .pc-chip::after{content:"]";color:var(--faint);}
${P} .cs-screen .pc-chip.pc-review{color:var(--amber);background:none;}
${P} .cs-screen .pc-chip.pc-done{color:var(--jade);background:none;}
${P} .cs-screen .pc-chip.pc-rejected{color:var(--flag);background:none;}
${P} .cs-screen .pc-act{border-top:0;padding-top:0;justify-content:flex-start;gap:14px;}
${P} .cs-screen .pc-fortnight{order:-1;}
${P} .cs-screen .pc-spark{height:12px;width:70px;gap:1px;}
${P} .cs-screen .pc-spark i{border-radius:0;}
${P} .cs-screen .pc-spark i.on{background:var(--jade);opacity:.7;}
${P} .cs-screen .pc-spark i.today.on{opacity:1;}
${P} .cs-screen .pc-fortnight-word{display:none;}

/* ---- Pay ---- */
${P} .cs-screen .stmt-totals{display:grid;grid-template-columns:repeat(auto-fit,minmax(150px,1fr));gap:0;
  border-top:1px solid var(--line-hi);border-bottom:1px solid var(--line-hi);}
${P} .cs-screen .stmt-card{padding:10px 12px;border-left:1px solid var(--line);}
${P} .cs-screen .stmt-card:first-child{border-left:0;padding-left:0;}

/* ---- Stats: the tiles as one grid of readouts ---- */
${P} .cs-screen .tiles{gap:0;border:1px solid var(--line-hi);}
${P} .cs-screen .tile{padding:10px 12px;border-right:1px solid var(--line);border-bottom:1px solid var(--line);}
${P} .cs-screen .tile-val{font-size:22px;}

/* ---- Setup: sections as [headings] ---- */
${P} .settings-sec{border:0;border-top:1px solid var(--line-hi);border-radius:0;background:none;padding:14px 0 0;box-shadow:none;}
${P} .settings-title{font:600 13px var(--mono);text-transform:lowercase;letter-spacing:0;}
/* each setting as a line of a config file: key = value */
${P} .cs-settings .panel > .field{display:grid;grid-template-columns:minmax(0,1fr) minmax(0,46%);align-items:center;gap:4px 12px;
  padding:6px 0;margin:0;border-bottom:1px dashed var(--line);}
${P} .cs-settings .panel > .field > .eyebrow{font:12px var(--mono);text-transform:lowercase;letter-spacing:0;color:var(--ink-2);margin:0;}
${P} .cs-settings .panel > .field > .eyebrow::after{content:" =";color:var(--jade);}
${P} .cs-settings .panel > .field .inp{padding:5px 8px;font-size:12.5px;}

/* ---- a project: a status block, not a card ---- */
${P} .cs-project .face{background:none;border:0;border-bottom:1px solid var(--line-hi);border-radius:0;padding:0 0 14px;box-shadow:none;}
${P} .cs-project .face-top{margin-bottom:10px;}
${P} .cs-project .plate-name{font-family:var(--mono);}
${P} .cs-project .money{font-family:var(--mono);}
${P} .cs-project .rail{margin-top:12px;height:12px;}
${P} .cs-project .tick{border-radius:0;}
${P} .cs-project .controls{margin-top:12px;}

/* ---- A wide window: every screen uses the width, as a dashboard does,
   rather than one column and an empty right half. Each is split where its
   content divides: what to do beside what was done. ---- */
@media (min-width: 1700px) {
  /* The timer and any notice above span the same width as the screen. */
  ${P} .cs-body > *{max-width:1800px;}

  /* Track: to-dos and goals side by side as before, Start again and Today
     under them, and the Recent log down a third column of its own. The last
     row takes up whatever the log is taller by, so nothing on the left is
     pushed apart. */
  ${P} .cs-today{grid-template-columns:repeat(2,minmax(0,1fr)) minmax(0,1.1fr);grid-template-rows:auto auto auto auto 1fr;
    column-gap:28px;}
  ${P} .cs-today > *{grid-column:1/3;}
  ${P} .cs-today > .sec:nth-child(-n+2){grid-column:auto;}
  ${P} .cs-today > .sec:has(> .day){grid-column:3;grid-row:1/-1;padding-left:28px;border-left:1px solid var(--line);}

  /* Projects and Life: the table runs down two columns, numbered down the first. */
  ${P} .cs-work .stack:has(> .card), ${P} .cs-life .stack:has(> .card){columns:2;column-gap:36px;column-rule:1px solid var(--line);}
  ${P} .cs-screen .stack .card{break-inside:avoid;}

  /* Stats: the headline and the readouts across the top, the sections in
     two columns under them. */
  ${P} .cs-overview{columns:2;column-gap:36px;column-rule:1px solid var(--line);}
  ${P} .cs-overview > :not(.sec), ${P} .cs-overview > .sec:has(.trg, .goal-foot){column-span:all;}
  ${P} .cs-overview > .sec:has(.trg, .goal-foot){margin-bottom:16px;}
  ${P} .cs-overview > .sec{break-inside:avoid;}
  ${P} .cs-overview > .sec:first-of-type, ${P} .cs-overview > .tiles + .sec{margin-top:20px;}

  /* Setup: two columns of sections. */
  ${P} .cs-settings{columns:2;column-gap:36px;column-rule:1px solid var(--line);}
  ${P} .cs-settings .settings-sec{break-inside:avoid;margin:0 0 20px;}

  /* A project: the meter, money without the clock and objectives on the
     left; its tasks, ledger and settings on the right. */
  ${P} .cs-project{columns:2;column-gap:36px;column-rule:1px solid var(--line);}
  ${P} .cs-project > *{break-inside:avoid;}
  ${P} .cs-project > .sec:has(> .sortbar){break-before:column;margin-top:0;}

  /* Pay: upcoming payments on the left, to answer; the history on the right.
     With nothing coming, one column. */
  ${P} .cs-payments .pay-tab:has(> .print-hide:not(:empty)){display:grid;grid-template-columns:minmax(0,1fr) minmax(0,1fr);
    gap:0 36px;align-items:start;}
  ${P} .cs-payments .pay-tab:has(> .print-hide:not(:empty)) > .sec{margin-top:0;padding-left:36px;
    border-left:1px solid var(--line);min-height:100%;}
  /* A pane is half as wide: a long line's detail goes under it, not cut off. */
  ${P} .cs-payments .pay-tab > .print-hide .trow > div{flex-wrap:wrap;row-gap:1px;}
  ${P} .cs-payments .pay-tab > .print-hide .trow-sub{white-space:normal;}
}

@media (max-width: 640px) {
  ${P} .cs-screen .trow{grid-template-columns:minmax(0,1fr) auto auto;}
  ${P} .cs-screen .trow.pick{grid-template-columns:auto minmax(0,1fr) auto auto;}
  ${P} .cs-payments .trow > div, ${P} .cs-project .trow > div{flex-wrap:wrap;row-gap:1px;}
  ${P} .cs-payments .trow-sub, ${P} .cs-project .trow-sub{flex-basis:100%;white-space:normal;}
  /* A log line too long for a phone: what and when first, the detail under it. */
  ${P} .cs-screen .row > div{flex-wrap:wrap;row-gap:1px;}
  ${P} .cs-screen .row-meta{flex-basis:100%;}
  ${P} .cs-screen .tiles{grid-template-columns:1fr 1fr;}
  ${P} .cs-screen .stmt-totals{grid-template-columns:1fr;}
  ${P} .cs-screen .stmt-card{border-left:0;border-top:1px solid var(--line);padding-left:0;}
  ${P} .cs-screen .stmt-card:first-child{border-top:0;}
  ${P} .cs-project .money{font-size:48px;}
  ${P} .cs-project .clock{display:inline-flex;margin-top:4px;}
}
`;
