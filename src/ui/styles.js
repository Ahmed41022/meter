/** Component styles. Kept as a string so the build stays a single file with
 *  no CSS pipeline — the app ships as one HTML document. */
export const CSS = `
@import url('https://fonts.googleapis.com/css2?family=Archivo:wght@400;500;600;700&family=DM+Mono:wght@300;400;500&display=swap');

.mtr {
  --paper:#F1F3EF; --card:#FFFFFF; --raise:#F7F9F5;
  --ink:#101613; --ink-2:#3C4742; --muted:#75827B; --faint:#B4BEB8;
  --line:#E2E7E0; --line-2:#EDF0EA; --line-hi:#CBD6CE;
  --jade:#0F7B5A; --jade-hi:#12946B; --jade-soft:#DCEFE5; --jade-soft-hi:#CDE9DC;
  --on-jade:#FFFFFF;
  --flag:#C2493C; --flag-soft:#FBEAE7; --flag-line:#EBD7D4;
  --boost:#E0A100; --boost-ink:#8F6200; --boost-soft:#FBF1D6;
  --amber:#A8762A; --amber-hi:#BE8930; --amber-soft:#F4EBD8; --amber-line:#E3D3B0;
  --warn-line:#E7DCC4; --warn-bg:#FDF8EC;
  --idle-face:#FCFAF5; --idle-tick:#EBDCBE;
  /* The activity calendar's four steps, per scale. */
  --heat-work-1:#DCEFE5; --heat-work-2:#A5D8C1; --heat-work-3:#4FA986; --heat-work-4:#0F7B5A;
  --heat-life-1:#E3E7E3; --heat-life-2:#BFC7C1; --heat-life-3:#99A49C; --heat-life-4:#75827B;
  /* Toasts and tooltips sit on a colour opposed to the page, so they need a
     pair of their own rather than reusing --ink: inverting text colour for a
     surface breaks the moment the page itself goes dark. */
  --pill:#FFFFFF;
  /* A QR code stays white in both themes (it will not scan inverted), so this
     token is deliberately not redefined in the dark palette. */
  --qr-paper:#FFFFFF;
  --inverse:#101613; --on-inverse:#F1F3EF;
  --jade-on-inverse:#8FD9BB; --amber-on-inverse:#E8C98A;
  --sans:'Archivo',system-ui,-apple-system,'Segoe UI',sans-serif;
  --mono:'DM Mono',ui-monospace,'SFMono-Regular',Menlo,monospace;
  --shadow:0 1px 2px rgba(16,22,19,.05), 0 10px 30px rgba(16,22,19,.06);
  color-scheme:light;
  background:var(--paper); color:var(--ink); font-family:var(--sans);
  min-height:100vh; padding:26px 16px 96px; font-size:15px;
  -webkit-font-smoothing:antialiased;
  /* The page asks for the whole screen with viewport-fit=cover, which puts the
     notch and the gesture bar OVER the content unless it pays them back. The
     shorthand above stays as the fallback: a browser without env() drops these
     four and keeps it. */
  padding-top:calc(26px + env(safe-area-inset-top) + env(titlebar-area-height, 0px));
  padding-right:calc(16px + env(safe-area-inset-right));
  padding-bottom:calc(96px + env(safe-area-inset-bottom));
  padding-left:calc(16px + env(safe-area-inset-left));
}
.mtr *{box-sizing:border-box;}
/* The desktop window draws no title bar of its own, only its three buttons
   over the page (desktop/main.js), and the page gives back the strip they sit
   in: this bar, in the page's colour, is what the window is dragged by. Its
   height is the window's to say, and nothing in a browser, so there it is
   nothing at all. */
.titlebar{position:fixed;top:0;left:0;right:0;height:env(titlebar-area-height, 0px);
  background:var(--paper);z-index:60;-webkit-app-region:drag;app-region:drag;}
.mtr :focus-visible{outline:2px solid var(--jade); outline-offset:2px;}
.wrap{max-width:720px;margin:0 auto;}
.eyebrow{font-weight:600;text-transform:uppercase;letter-spacing:.1em;
  font-size:10.5px;color:var(--muted);}
.num{font-family:var(--mono);font-variant-numeric:tabular-nums;}

/* Wraps rather than overflows if the tabs still cannot fit beside the name: a
   second line is a smaller cost than a page that scrolls sideways. */
.topbar{display:flex;align-items:center;justify-content:space-between;gap:12px;margin-bottom:26px;
  flex-wrap:wrap;row-gap:10px;}
.mark{font-weight:700;letter-spacing:-.02em;font-size:19px;color:var(--ink);}
.linkbtn{background:none;border:0;color:var(--muted);font-family:inherit;font-weight:600;
  font-size:13px;cursor:pointer;padding:7px 4px;border-radius:6px;}
.linkbtn:hover{color:var(--jade);}

/* meter face */
/* Dark.
 *
 * Every value below is a redefinition of a token declared above — no rule
 * outside this block knows which theme is running, which is the whole point of
 * having spent the effort to tokenise the colours.
 *
 * The selector is doubled deliberately. The media query follows the operating
 * system, and the attribute form is what a manual switch would set later; the
 * :not() guard means such a switch can override the system rather than fight
 * it. Adding the switch is then a checkbox and one attribute, not a palette.
 */
@media (prefers-color-scheme: dark) {
  .mtr:not([data-theme="light"]) {
    --paper:#0E1210; --card:#161A17; --raise:#1C211D;
    --ink:#E7EDE9; --ink-2:#BCC6C0; --muted:#889288; --faint:#5E6863;
    --line:#282E2A; --line-2:#20251F; --line-hi:#3A423C;
    --jade:#18A87A; --jade-hi:#22C08D; --jade-soft:#12332A; --jade-soft-hi:#17402F;
    --on-jade:#04140E;
    --flag:#E4796A; --flag-soft:#38211E; --flag-line:#4C2B26;
    --boost:#E8B23A; --boost-ink:#F2C14E; --boost-soft:#33290F;
    --amber:#D6A54A; --amber-hi:#E8B95E; --amber-soft:#332918; --amber-line:#4A3C22;
    --warn-line:#463A22; --warn-bg:#241E12;
    --idle-face:#1B1810; --idle-tick:#4A3C22;
    --heat-work-1:#14332A; --heat-work-2:#1A6046; --heat-work-3:#1F8F68; --heat-work-4:#2AC294;
    --heat-life-1:#242A26; --heat-life-2:#3B433D; --heat-life-3:#5C665F; --heat-life-4:#818C84;
    --pill:#2C332E;
    --pill:#2C332E;
  --inverse:#E7EDE9; --on-inverse:#0E1210;
    --jade-on-inverse:#0F7B5A; --amber-on-inverse:#8A5F16;
    /* Shadow does almost no work on a dark surface; depth comes from the
       borders instead, so this is a whisper rather than the light version. */
    --shadow:0 1px 2px rgba(0,0,0,.4), 0 10px 30px rgba(0,0,0,.35);
    color-scheme:dark;
  }
}

.mtr[data-theme="dark"] {
  --paper:#0E1210; --card:#161A17; --raise:#1C211D;
  --ink:#E7EDE9; --ink-2:#BCC6C0; --muted:#889288; --faint:#5E6863;
  --line:#282E2A; --line-2:#20251F; --line-hi:#3A423C;
  --jade:#18A87A; --jade-hi:#22C08D; --jade-soft:#12332A; --jade-soft-hi:#17402F;
  --on-jade:#04140E;
  --flag:#E4796A; --flag-soft:#38211E; --flag-line:#4C2B26;
  --boost:#E8B23A; --boost-ink:#F2C14E; --boost-soft:#33290F;
  --amber:#D6A54A; --amber-hi:#E8B95E; --amber-soft:#332918; --amber-line:#4A3C22;
  --warn-line:#463A22; --warn-bg:#241E12;
  --idle-face:#1B1810; --idle-tick:#4A3C22;
  --heat-work-1:#14332A; --heat-work-2:#1A6046; --heat-work-3:#1F8F68; --heat-work-4:#2AC294;
  --heat-life-1:#242A26; --heat-life-2:#3B433D; --heat-life-3:#5C665F; --heat-life-4:#818C84;
  --pill:#2C332E;
  --inverse:#E7EDE9; --on-inverse:#0E1210;
  --jade-on-inverse:#0F7B5A; --amber-on-inverse:#8A5F16;
  --shadow:0 1px 2px rgba(0,0,0,.4), 0 10px 30px rgba(0,0,0,.35);
  color-scheme:dark;
}

.face{background:var(--card);border:1px solid var(--line);border-radius:16px;
  padding:26px 24px 22px;box-shadow:var(--shadow);}
.face-top{display:flex;justify-content:space-between;align-items:flex-start;gap:14px;margin-bottom:22px;}
.plate-name{font-weight:700;font-size:20px;letter-spacing:-.02em;line-height:1.15;}
.plate-rate{margin-top:5px;font-size:12.5px;color:var(--muted);font-family:var(--mono);}
.state{font-weight:600;text-transform:uppercase;letter-spacing:.09em;font-size:10px;
  padding:6px 11px;border-radius:999px;background:var(--line-2);color:var(--muted);white-space:nowrap;}
.state.on{background:var(--jade-soft);color:var(--jade);}
.state.idling{background:var(--amber-soft);color:var(--amber);}

/* Idle mode repaints the whole face. The money figure sits in the same slot
   but means the opposite thing, so it must never look the same. */
.face.idle{background:var(--idle-face);border-color:var(--amber-line);}
.face.idle .money-head{color:var(--amber);}
.face.idle .money-tail{color:var(--amber);opacity:.55;}
.face.idle .tick.filled{background:var(--idle-tick);}
.face.idle .tick.head{background:var(--amber);}
.face.idle .btn.primary{background:var(--amber);border-color:var(--amber);}
.face.idle .btn.primary:hover{background:var(--amber-hi);border-color:var(--amber-hi);}
.money-label{margin-top:9px;font-size:12px;color:var(--amber);font-weight:600;}

/* utilisation */
.util{display:flex;justify-content:space-between;align-items:baseline;gap:12px;margin-bottom:10px;}
.util-pct{font-family:var(--mono);font-size:20px;font-variant-numeric:tabular-nums;}
.split{display:flex;height:7px;border-radius:999px;overflow:hidden;background:var(--line-2);}
.split-billed{background:var(--jade);}
.split-idle{background:var(--amber);}
.split-legend{display:flex;justify-content:space-between;margin-top:9px;gap:12px;}
.legend-item{display:flex;align-items:center;gap:7px;font-size:12px;color:var(--muted);}
.swatch{width:9px;height:9px;border-radius:3px;flex:none;}
.row.is-idle .row-amt{color:var(--amber);}
/* A rejected sitting still prints what it would have been worth, because the
   hours and the rate are both still true. Struck through and muted so the
   column cannot be added up into a total the ledger does not agree with. */
.row.is-void .row-amt{color:var(--muted);text-decoration:line-through;
  text-decoration-thickness:1px;}

/* task picker */
.picker{display:flex;gap:9px;align-items:flex-end;margin-top:20px;flex-wrap:wrap;}
.picker > label{flex:1;min-width:170px;margin:0;}
.picker .inp{margin:0;}
.prompt{margin-top:20px;padding:18px;border:1px solid var(--line);border-radius:12px;
  background:var(--raise);}
.prompt .controls{margin-top:16px;}
.prompt .field{margin-bottom:0;margin-top:14px;}
/* The container for a row of .seg-btn choices. Named apart from .seg, which
   is a BUTTON inside .segmented — sharing the name gave every segmented
   control's buttons this rule's margin-top and made each one 12px taller than
   it looked like it should be. */
.modes{display:flex;gap:6px;margin-top:10px;flex-wrap:wrap;}
/* Sized to their words. Growing to fill the row stretched two choices into
   two half-page slabs, which read as a wall of boxes rather than a choice
   between two things — and the longer the page got, the more of them. */
.seg-btn{flex:0 1 auto;font-family:inherit;font-weight:600;font-size:13px;padding:8px 16px;
  border-radius:999px;border:1px solid var(--line);background:var(--card);
  color:var(--muted);cursor:pointer;line-height:1.35;
  transition:border-color .12s ease,color .12s ease,background .12s ease;}
.seg-btn:hover:not(:disabled):not(.on){border-color:var(--line-hi);color:var(--ink-2);}
.seg-btn.on{background:var(--jade-soft);border-color:var(--jade);color:var(--jade);}
.seg-btn:disabled{opacity:.4;cursor:not-allowed;}
/* .hint carries a negative top margin so it can tuck under a field's label.
   After a row of choices that wedges the text against the buttons. */
.modes + .hint{margin-top:10px;}
.hint.warn{color:var(--amber);}
/* The "?" beside a label, and what it opens (Help.jsx). Small to look at, but
   its reach is a finger's: the ring is drawn on the button, the hit area is
   the larger box around it. */
.help-q{position:relative;display:inline-flex;align-items:center;justify-content:center;
  width:16px;height:16px;margin-left:7px;padding:0;border-radius:999px;
  border:1px solid var(--line-hi);background:transparent;color:var(--muted);
  font:700 10px/1 var(--sans);letter-spacing:0;text-transform:none;cursor:pointer;
  vertical-align:1px;}
.help-q::before{content:"?";}
.help-q::after{content:"";position:absolute;inset:-9px;}
.help-q:hover,.help-q[aria-expanded="true"]{border-color:var(--jade);color:var(--jade);}
.help-q:focus-visible{outline:2px solid var(--jade);outline-offset:2px;}
.help-text{display:block;margin-top:0;}
.sec-head + .help-text{margin-top:-4px;}
/* Bonus campaigns, in a project's settings and the create card. */
.bonus-row{display:flex;align-items:flex-start;justify-content:space-between;gap:10px;
  padding:10px 0;border-top:1px solid var(--line-2);}
.bonus-row:first-of-type{border-top:0;}
.bonus-what{min-width:0;flex:1;}
.bonus-name{font-weight:600;color:var(--ink);overflow-wrap:anywhere;}
.bonus-sub{font-size:12.5px;color:var(--muted);line-height:1.5;margin-top:2px;overflow-wrap:anywhere;}
.bonus-acts{display:flex;gap:4px;flex:none;}
.camp-row{display:flex;align-items:flex-start;justify-content:space-between;gap:10px;
  padding:10px 0;border-top:1px solid var(--line-2);}
.camp-list{margin-top:6px;}
.bonus-past{font-size:12.5px;color:var(--ink-2);margin-top:6px;}
.bonus-form{margin-top:12px;padding:16px;border:1px solid var(--line);border-radius:12px;background:var(--raise);}
.bonus-form .controls{margin-top:6px;}
.bonuses{margin-bottom:16px;}
/* A date box has a width of its own that will not shrink to its half of the
   row; on a phone the form's choices stack, so none is cut to a few letters. */
.bonus-form .pair > *{min-width:0;}
.bonus-form .inp{min-width:0;width:100%;box-sizing:border-box;}
@media (max-width:520px){.bonus-form .pair{flex-direction:column;gap:0;}}

/* Nothing typed on the settings panel is saved until this says so. */
.savebar{display:flex;align-items:center;gap:10px;flex-wrap:wrap;margin-top:20px;
  padding:12px 14px;border-radius:11px;border:1px solid var(--line-2);}
.savebar.on{border-color:var(--jade);background:var(--jade-soft);}
.savebar-note{font-size:13px;font-weight:600;color:var(--jade);flex:1;min-width:110px;}
.savebar-note.quiet{color:var(--muted);font-weight:500;}
.savebar .btn{flex:0 0 auto;min-width:0;padding:9px 14px;font-size:13px;}

/* ledger selection + filtering */
.selbar{display:flex;align-items:center;gap:10px;flex-wrap:wrap;padding:13px 16px;
  border:1px solid var(--jade);background:var(--jade-soft);border-radius:11px;
  margin-bottom:12px;}
/* The date the action will be stamped with, inline in the bar. It is narrow
   on purpose: it is one day, not a field anyone types into often. */
.selbar-when{display:flex;align-items:center;gap:8px;}
.selbar-when .inp{width:auto;padding:6px 9px;font-size:12px;}
.selbar-count{font-weight:600;font-size:13.5px;color:var(--jade);flex:1;min-width:110px;}
.selbar .btn{flex:0 0 auto;min-width:0;padding:9px 14px;font-size:13px;}
/* The Tasks tab's moves (looks/TaskMoves.jsx): a tick box on each card, its
   next move as a small button, the time asked inline before it is made. */
.tm-check{width:16px;height:16px;margin:0;flex:none;accent-color:var(--jade);cursor:pointer;}
.tm-moves{display:flex;flex-wrap:wrap;align-items:center;gap:6px;cursor:default;}
.tm-moves .btn.tm-btn{flex:0 0 auto;width:auto;min-width:0;padding:5px 11px;font-size:12.5px;border-radius:7px;}
/* Asking the time: the box on a line of its own, as wide as the card allows,
   and the two buttons sharing the line under it. */
.tm-moves.tm-asking{width:100%;}
.tm-moves.tm-asking .tm-when{flex:1 1 100%;min-width:0;}
.tm-moves.tm-asking .tm-when .inp{flex:1;min-width:0;width:100%;font-size:12px;padding:5px 8px;}
.tm-moves.tm-asking .btn.tm-btn{flex:1 1 0;}
.tm-bar{margin-bottom:12px;}
.tm-bar .selbar{margin-bottom:6px;}
.tm-hint{margin:0 0 4px;}
.tm-head{display:flex;align-items:flex-start;gap:10px;min-width:0;}
.tm-head .tm-check{margin-top:3px;}
.trow.tm-row{align-items:center;}
.trow.tm-row > .tm-asking{grid-column:1/-1;}
.trow.tm-row > .tm-asking .tm-when{flex:1 1 auto;}
.trow.tm-row > .tm-asking .btn.tm-btn{flex:0 0 auto;}
.chip{display:inline-flex;align-items:center;gap:8px;font-size:12px;font-weight:600;
  background:var(--jade-soft);color:var(--jade);border-radius:999px;padding:5px 12px;
  border:0;cursor:pointer;font-family:inherit;}
.chip:hover{background:var(--jade-soft-hi);}

/* Ordering the task list. Quiet until chosen: four filled pills would
   outshout the rows they only arrange, and the one in use has to be obvious
   at a glance or the list reads as sorted by nothing at all. */
.sortbar{display:flex;align-items:center;flex-wrap:wrap;gap:6px;margin:-4px 0 12px;}
.sortbtn{font-family:inherit;font-size:12px;font-weight:600;padding:5px 11px;
  border-radius:999px;border:1px solid var(--line-2);background:none;
  color:var(--muted);cursor:pointer;}
.sortbtn:hover:not(.on){border-color:var(--line-hi);color:var(--ink-2);}
.sortbtn.on{background:var(--jade-soft);border-color:var(--jade);color:var(--jade);}

/* The filtered task's note, kept beside the sessions rather than above them. */
.filter-note{margin:10px 0 12px;padding:10px 13px;border-radius:10px;
  background:var(--raise);border:1px solid var(--line-2);
  font-family:var(--mono);font-size:12px;line-height:1.55;color:var(--ink-2);
  white-space:pre-wrap;overflow-wrap:anywhere;}
.filter-note .linkish{display:block;margin-top:7px;font-size:11.5px;}
.row.sel{background:var(--jade-soft);}
/* The row a warning sent you to. Amber rather than the jade of a selection:
   it is being pointed at, not picked. */
.row.focus{background:var(--amber-soft);box-shadow:inset 3px 0 0 var(--amber);}
.twice{display:block;margin-top:8px;}
.row-check{width:18px;height:18px;accent-color:var(--jade);cursor:pointer;flex:none;}
.row.pick{grid-template-columns:auto 1fr auto auto;}
.preview{margin-top:16px;padding:14px 15px;border-radius:10px;background:var(--card);
  border:1px solid var(--line);}
.preview-line{display:flex;align-items:baseline;gap:12px;flex-wrap:wrap;margin-top:7px;}
.preview-now{font-family:var(--mono);font-size:19px;font-variant-numeric:tabular-nums;
  color:var(--jade);}
.preview-was{font-family:var(--mono);font-size:12.5px;color:var(--muted);
  text-decoration:line-through;}
/* The same muted figure without the strike: a correction shows what a number
   WAS, but a new entry has no superseded value to cross out. */
.preview-note{font-family:var(--mono);font-size:12.5px;color:var(--muted);}
.edited{display:inline-block;font-size:10px;font-weight:600;text-transform:uppercase;
  letter-spacing:.08em;padding:2px 7px;border-radius:999px;background:var(--line-2);
  color:var(--muted);margin-left:8px;vertical-align:1px;}
.finder{display:flex;align-items:center;gap:10px;margin:0 0 12px;}
.find{flex:1;min-width:0;padding:11px 13px;border:1px solid var(--line);border-radius:10px;
  background:var(--card);color:var(--ink);font:inherit;font-size:14px;}
.find:focus{outline:none;border-color:var(--jade);}
.find::-webkit-search-cancel-button{-webkit-appearance:none;appearance:none;}
.find-clear{font-size:12.5px;flex:0 0 auto;}

.rhy-read{font-size:13px;color:var(--ink-2);line-height:1.5;margin-bottom:14px;}
.rhy-read strong{color:var(--ink);font-weight:700;}
.rhy-span{display:block;margin-top:2px;font-size:11.5px;color:var(--muted);}
.cyc{margin-bottom:14px;}
.cyc-bars{display:flex;align-items:flex-end;gap:3px;height:52px;}
.cyc-col{flex:1;min-width:0;height:100%;display:flex;align-items:flex-end;}
.cyc-bar{width:100%;min-height:2px;background:var(--jade-soft);border-radius:3px 3px 0 0;}
.cyc-col.on .cyc-bar{background:var(--jade);}
.cyc-labs{display:flex;gap:3px;margin-top:5px;}
.cyc-lab{flex:1;min-width:0;text-align:center;font-size:10px;color:var(--muted);
  font-family:var(--mono);letter-spacing:.02em;}

.concentration{margin:0 0 10px;font-size:12.5px;color:var(--ink-2);}
.concentration strong{color:var(--ink);font-weight:700;}

.sync-read{margin:0;font-size:13px;color:var(--ink-2);line-height:1.5;}
.sync-note{margin:9px 0 0;font-size:12.5px;color:var(--muted);line-height:1.55;}
.sync-intro{margin:0 0 12px;font-size:12.5px;color:var(--muted);line-height:1.55;}
/* Secondary by construction: things done once and then never again should not
   sit at the same size as the button pressed every day. */
.sync-more{display:flex;align-items:center;gap:11px;margin-top:16px;}
.sync-more .linkish{font-size:12.5px;}
.sync-sep{color:var(--line);font-size:12.5px;}
.settle-row{display:flex;gap:10px;align-items:flex-end;margin-bottom:10px;}
.settle-row .field{margin-bottom:0;}
.settle-what{flex:1 1 auto;min-width:0;}
.settle-many{flex:0 0 96px;}
.settle-sum{font-family:var(--mono);font-size:13px;color:var(--ink-2);
  padding-bottom:12px;white-space:nowrap;}
.settle-total{margin:14px 0 0;font-size:13px;color:var(--ink-2);}
.settle-total strong{font-family:var(--mono);color:var(--ink);}
@media (max-width:420px){
  .settle-row{flex-wrap:wrap;}
  .settle-what{flex:1 1 100%;}
}
/* The running strip. Sits above everything because it is about right now,
   while the rest of the page is about what has already happened. */
.runbar{display:flex;align-items:center;gap:10px;margin-bottom:16px;padding:9px 12px;
  border:1px solid var(--jade);border-radius:11px;background:var(--jade-soft);
  color:var(--ink);}
.runbar.idling{border-color:var(--amber-line);background:var(--amber-soft);}
/* Work in the background: the same strip, set back from the main one. */
.runbar + .runbar{margin-top:-8px;}
.runbar.behind{gap:8px;border-color:var(--line);background:var(--card);}
.runbar.behind .runbar-dot{background:var(--muted);}
.runbar-tag.quiet{color:var(--muted);max-width:none;flex:none;font-size:10px;letter-spacing:.03em;}
.runbar .runbar-main{font-size:12px;white-space:nowrap;}
.goal-form .modes{margin-top:0;}
.wgoal.paused .trg-top,.wgoal.paused .goal-results{opacity:.65;}
.trg-name.plain:hover{color:var(--ink);text-decoration:none;}
.goal-results{display:flex;align-items:center;gap:9px;margin-top:9px;font-size:12px;color:var(--muted);}
.goal-dots{display:inline-flex;gap:4px;}
.goal-dots i{width:7px;height:7px;border-radius:50%;box-shadow:inset 0 0 0 1.5px var(--line-hi);}
.goal-dots i.met{background:var(--jade);box-shadow:none;}
.goal-actions{display:flex;flex-wrap:wrap;gap:8px 16px;margin-top:14px;}
.goal-actions .linkish{font-size:12.5px;}
.goal-actions .linkish:disabled{color:var(--faint);cursor:default;text-decoration:none;}
.goal-actions .linkish.danger{color:var(--flag);}
.goal-foot{display:flex;justify-content:space-between;gap:16px;margin-top:22px;}
.goal-foot.first{margin-top:0;}
.whatsnew{margin:18px 0 8px;padding:18px 20px;border:1px solid var(--jade);border-radius:14px;
  background:var(--card);}
.whatsnew-head{display:flex;justify-content:space-between;align-items:center;}
.whatsnew-release + .whatsnew-release{margin-top:18px;}
.whatsnew-title{margin:8px 0 10px;font-weight:600;font-size:16px;}
.whatsnew ul{margin:0 0 12px;padding-left:18px;font-size:13.5px;line-height:1.55;color:var(--ink-2);}
.whatsnew li + li{margin-top:6px;}
.whatsnew li strong{color:var(--ink);}
.whatsnew .linkish{font-size:12.5px;}
.version .linkish{font-size:inherit;color:inherit;}
.meters{display:flex;flex-wrap:wrap;gap:8px;margin:16px 0 20px;}
.runbar.behind .runbar-limit .runbar-limit-more{display:none;}
.meter-pick .tag{margin-left:0;}
.money + .task-chip{margin-top:14px;}
.note-box + .hint{margin-top:8px;display:block;}
.newproject-extra{margin-top:16px;}
.meter-pick{display:flex;align-items:baseline;gap:8px;max-width:100%;padding:6px 11px;font:inherit;
  font-size:12.5px;border:1px solid var(--line);border-radius:9px;background:none;
  color:var(--ink-2);cursor:pointer;}
.meter-pick.on{border-color:var(--jade);color:var(--ink);background:var(--jade-soft);}
.meter-pick-name{overflow:hidden;text-overflow:ellipsis;white-space:nowrap;min-width:0;}
.meter-pick-time{font-family:var(--mono);}
.runbar-dot{width:8px;height:8px;border-radius:999px;background:var(--jade);flex:0 0 auto;
  animation:runpulse 2s ease-in-out infinite;}
.runbar.idling .runbar-dot{background:var(--amber);}
@keyframes runpulse{0%,100%{opacity:1;}50%{opacity:.35;}}
@media (prefers-reduced-motion:reduce){.runbar-dot,.pip-dot{animation:none;}}
.runbar-what{flex:1 1 auto;min-width:0;display:flex;align-items:baseline;gap:8px;
  background:none;border:0;padding:0;font:inherit;color:inherit;cursor:pointer;text-align:left;}
.runbar-name{font-weight:600;font-size:13.5px;white-space:nowrap;overflow:hidden;
  text-overflow:ellipsis;}
.runbar-what:hover .runbar-name{text-decoration:underline;text-underline-offset:2px;}
.runbar-task{font-size:12px;color:var(--ink-2);white-space:nowrap;overflow:hidden;
  text-overflow:ellipsis;}
.runbar-time{font-family:var(--mono);font-size:13px;white-space:nowrap;}
.runbar-amt{font-family:var(--mono);font-size:13px;font-weight:500;white-space:nowrap;}
.runbar-tag{font-size:11px;color:var(--amber);text-transform:uppercase;letter-spacing:.08em;
  max-width:14em;min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;}
/* How much of a task's time limit is left, then what the time over it pays.
   Muted until the line is crossed, then the colour that flags a cost. */
/* The rate boost counting for the running sitting: a jade pill, whose "left"
   part gives way on a phone. */
.runbar-tag.runbar-boost{color:var(--jade);background:var(--jade-soft);text-transform:none;letter-spacing:.01em;
  font-weight:600;max-width:none;flex:none;padding:2px 8px;border-radius:6px;}
.tag.boost-tag{background:var(--jade-soft);color:var(--jade);text-transform:none;letter-spacing:.01em;margin-left:0;}
.boost-line{margin-top:8px;}
/* A boost running on this timer: its money in gold, what the boost has added,
   and the boost's time running down, coral in its last hour. */
.runbar.boosted .runbar-amt{color:var(--boost-ink);}
.runbar.card.boosted{box-shadow:0 0 0 2px var(--boost);}
.face.boosted{box-shadow:0 0 0 2px var(--boost);}
.runbar-extra{font-weight:600;}
.boost-run{flex:1 0 100%;order:6;display:grid;gap:5px;min-width:0;margin-top:2px;}
.boost-line .boost-run{margin-top:10px;max-width:440px;}
.boost-run-top{display:flex;justify-content:space-between;gap:12px;font-size:12px;color:var(--muted);}
.boost-run-name{overflow:hidden;text-overflow:ellipsis;white-space:nowrap;min-width:0;}
.boost-run-left{font-weight:600;white-space:nowrap;}
.boost-run-bar{height:6px;border-radius:999px;background:var(--line);overflow:hidden;}
.boost-run-fill{height:100%;border-radius:inherit;background:var(--boost);}
.boost-run.is-ending .boost-run-fill{background:var(--flag);}
.boost-run.is-ending .boost-run-left{color:var(--flag);}
/* The gold dot on the Bonuses tab while a rate boost runs (LiveDot.jsx). */
.live-dot{display:inline-block;width:7px;height:7px;border-radius:50%;background:var(--boost);
  margin-left:5px;vertical-align:super;flex:none;}
.runbar-limit{font-size:11.5px;color:var(--muted);white-space:nowrap;}
.runbar-limit.over{color:var(--flag);font-weight:600;}
.trow-sub.over{color:var(--flag);}
.runbar-stop{font-family:inherit;font-weight:600;font-size:12px;padding:5px 12px;
  border:1px solid var(--jade);border-radius:7px;background:var(--card);color:var(--jade);
  cursor:pointer;white-space:nowrap;}
.runbar-stop:hover{background:var(--jade);color:var(--on-jade);}
.runbar.idling .runbar-stop{border-color:var(--amber);color:var(--amber);}
.runbar.idling .runbar-stop:hover{background:var(--amber);color:var(--on-jade);}
/* Switching the running meter to another task: a row of pills on the project
   page and the Now card, a menu behind one button on the strip. Wraps, so it
   never runs past a narrow screen. */
.swrow{display:flex;flex-wrap:wrap;align-items:center;gap:7px 8px;margin-top:16px;min-width:0;}
.runbar .swrow{flex:1 0 100%;order:6;margin-top:6px;}
.swrow-label{margin-right:2px;}
.sw-btn,.sw-trigger{font-family:inherit;font-weight:600;font-size:12.5px;line-height:1.2;padding:6px 12px;
  border:1px solid var(--line);border-radius:999px;background:var(--card);color:var(--ink-2);
  cursor:pointer;max-width:100%;min-width:0;display:inline-flex;}
.sw-btn:hover,.sw-trigger:hover,.sw-trigger[aria-expanded="true"]{border-color:var(--jade);color:var(--jade);}
.sw-btn.sw-other{border-style:dashed;}
.sw-name{overflow:hidden;text-overflow:ellipsis;white-space:nowrap;min-width:0;max-width:16em;}
.sw-hint{font-size:11px;color:var(--muted);font-family:var(--mono);}
.sw-wrap{position:relative;display:inline-flex;flex:0 0 auto;}
.sw-trigger{padding:5px 10px;font-size:12px;border-radius:7px;}
.sw-menu{position:absolute;right:0;top:calc(100% + 6px);z-index:30;min-width:190px;max-width:min(300px,calc(100vw - 32px));
  display:flex;flex-direction:column;padding:5px;border:1px solid var(--line-hi);border-radius:11px;
  background:var(--card);color:var(--ink);box-shadow:var(--shadow);}
.sw-item{display:flex;align-items:baseline;justify-content:space-between;gap:14px;text-align:left;
  font-family:inherit;font-size:13px;padding:8px 10px;border:0;border-radius:7px;background:none;
  color:var(--ink);cursor:pointer;}
.sw-item:hover,.sw-item:focus-visible{background:var(--jade-soft);}
.sw-item.sw-other{color:var(--muted);}
.sw-key{font-family:var(--mono);font-size:11px;color:var(--muted);white-space:nowrap;}
.swprompt{margin-bottom:16px;}
.swprompt-title{font-size:13px;font-weight:600;color:var(--ink-2);margin:0 2px 8px;}
@media (max-width:600px){.sw-hint{display:none;}}
@media (max-width:420px){
  .runbar{gap:8px;padding:8px 10px;}
  .runbar-task{display:none;}
  /* Where there are several, or a countdown to fit, the name and the task that
     tells two apart take a line of their own above the figures. */
  .runbar.tall{flex-wrap:wrap;row-gap:6px;column-gap:7px;}
  .runbar.behind .runbar-time,.runbar.behind .runbar-amt{font-size:12px;}
  .runbar.behind .runbar-tag{font-size:10px;letter-spacing:.03em;}
  .runbar.tall .runbar-what{flex:1 1 calc(100% - 24px);}
  .runbar.tall .runbar-task{display:inline;}
  .runbar.tall .runbar-time{margin-left:15px;}
  .runbar.tall .runbar-stop{margin-left:auto;}
  .meter-pick{flex-wrap:wrap;}
  .runbar .runbar-main{display:none;}
  .runbar-limit-more{display:none;}
  .runbar-boost .boost-left{display:none;}
}

.foot{margin-top:34px;display:flex;flex-direction:column;align-items:center;gap:9px;}
/* Sync state, from any screen. The panel that configures it is in Settings. */
.pip{display:inline-flex;align-items:center;gap:7px;background:none;border:0;
  font:inherit;font-size:11.5px;font-family:var(--mono);color:var(--muted);
  cursor:pointer;padding:4px 2px;}
.pip:hover:not(:disabled){color:var(--ink-2);}
.pip:disabled{cursor:default;}
.pip-dot{width:7px;height:7px;border-radius:50%;background:var(--faint);flex:none;}
.pip-ok .pip-dot{background:var(--jade);}
.pip-syncing .pip-dot{background:var(--jade);animation:runpulse 1.1s ease-in-out infinite;}
.pip-error{color:var(--amber);}
.pip-error .pip-dot{background:var(--amber);}
.segmented.theme{gap:2px;padding:2px;border-radius:999px;}
.seg.icon{display:grid;place-items:center;width:28px;height:28px;padding:0;
  border-radius:999px;color:var(--muted);transition:color .12s ease,background .12s ease;}
.seg.icon:hover{color:var(--ink-2);}
.seg.icon.on{background:var(--pill);color:var(--jade);box-shadow:none;}
.version{margin:0;text-align:center;font-size:11px;color:var(--muted);letter-spacing:.04em;}
.origin{font-family:var(--mono);font-size:12px;background:var(--raise);
  border:1px solid var(--line);border-radius:5px;padding:1px 5px;color:var(--ink);
  user-select:all;word-break:break-all;}

.backup-note{margin:10px 0 0;font-size:12px;color:var(--muted);}
/* Settings tab: one titled block per concern. The title looks like an eyebrow
   but is a real heading, so a screen reader can jump between sections; it is
   not given the eyebrow class because the Sync panel inside has eyebrows of its
   own that other code looks up by their text. */
.settings-sec + .settings-sec{margin-top:34px;}
.settings-sec .segmented.theme{display:inline-flex;}
/* The style picker: one card per style, the chosen one marked. */
.look-pick{display:grid;grid-template-columns:repeat(auto-fill,minmax(150px,1fr));gap:8px;margin-top:14px;}
.motion-pick{display:grid;gap:8px;justify-items:start;margin-top:18px;}
.motion-pick .hint{margin:0;}
.look-opt{display:flex;flex-direction:column;align-items:flex-start;gap:3px;text-align:left;
  padding:10px 12px;border:1px solid var(--line);border-radius:10px;background:var(--card);
  color:var(--ink);font:inherit;cursor:pointer;}
.look-opt:hover{border-color:var(--line-hi);}
.look-opt.on{border-color:var(--jade);box-shadow:inset 0 0 0 1px var(--jade);}
.look-name{font-weight:600;font-size:14px;}
.look-blurb{font-size:12px;color:var(--muted);line-height:1.35;}
/* A switch that hides some rows of a list (done tasks, bonuses). */
.hide-switch{align-self:center;display:inline-flex;align-items:center;gap:7px;font-size:13px;color:var(--ink-2);cursor:pointer;user-select:none;}
.hide-switch input{accent-color:var(--jade);margin:0;}
.hide-count{color:var(--muted);}
/* Recent tasks in the ledger: a line naming each task over its sessions. */
.ledger-group{display:flex;align-items:center;flex-wrap:wrap;gap:4px 8px;padding:10px 14px 6px;border-top:1px solid var(--line);
  background:var(--raise);font-size:13px;}
.ledger-group:first-child{border-top:0;}
.ledger-group-name{font-weight:600;color:var(--ink);}
.ledger-group-meta{margin-left:auto;color:var(--muted);font-size:12px;}
/* The app icon: the set as tiles, each its picture over its name. */
.icon-pick{margin-top:18px;}
.icon-pick-head{display:flex;flex-wrap:wrap;align-items:baseline;justify-content:space-between;gap:4px 12px;margin-bottom:8px;}
.icon-pick-title{font-weight:600;font-size:14px;}
.icon-pick-sub{font-size:12px;color:var(--muted);}
.icon-grid{display:grid;grid-template-columns:repeat(auto-fill,minmax(88px,1fr));gap:8px;}
.icon-opt{display:flex;flex-direction:column;align-items:center;gap:4px;padding:10px 6px 9px;border:1px solid var(--line);
  border-radius:10px;background:var(--card);color:var(--ink);font:inherit;cursor:pointer;text-align:center;}
.icon-opt:hover{border-color:var(--line-hi);}
.icon-opt.on{border-color:var(--jade);box-shadow:inset 0 0 0 1px var(--jade);}
.mtr .icon-pick .icon-opt svg.app-icon{width:48px;height:48px;flex:none;stroke:none;fill:none;}
.mtr .icon-pick .icon-four{display:grid;grid-template-columns:22px 22px;gap:4px;width:48px;height:48px;align-content:center;justify-content:center;}
.mtr .icon-pick .icon-four svg.app-icon{width:22px;height:22px;}
.icon-name{font-weight:600;font-size:13px;}
.icon-note{font-size:11px;color:var(--muted);line-height:1.2;}
/* Companies & paydays: one row per client, its editor opening under it. */
.company-row + .company-row{margin-top:16px;padding-top:16px;border-top:1px solid var(--line-2);}
.company-head{display:flex;justify-content:space-between;align-items:baseline;gap:12px;}
.company-name{font-size:14.5px;color:var(--ink);}
.company-meta{font-size:12.5px;color:var(--muted);line-height:1.55;margin-top:3px;}
.company-edit{margin-top:14px;}
/* Currency: the favourites list, one row per code with its move and remove buttons. */
.fav-row{display:flex;align-items:center;gap:8px;padding:7px 0;border-bottom:1px solid var(--line-2);}
.fav-row:last-of-type{border-bottom:0;}
.fav-code{flex:1;font-size:14px;color:var(--ink);}
.fav-name{color:var(--muted);font-size:12.5px;margin-left:8px;}
.fav-add{display:flex;gap:9px;margin-top:12px;align-items:center;}
.fav-add .inp{flex:1;min-width:0;}
.fx-switch{display:flex;align-items:center;gap:9px;font-size:14px;color:var(--ink);cursor:pointer;}
.fx-status{font-size:13px;color:var(--ink-2);margin:10px 0 0;line-height:1.55;}
.fx-status.err{color:var(--amber);}
/* The ▾ beside a total, and its menu. The menu opens leftwards from the button
   and is capped to the screen, so at 375px it never runs off either edge. */
.fx-head{display:inline-flex;align-items:center;gap:8px;}
.fx-switch-wrap{position:relative;display:inline-block;}
.grand{position:relative;}
.grand > .fx-switch-wrap.grand-switch{position:absolute;top:-2px;right:0;}
.fx-btn{background:var(--card);border:1px solid var(--line);color:var(--muted);border-radius:8px;
  width:28px;height:26px;font-size:13px;line-height:1;cursor:pointer;font-family:inherit;padding:0;}
.fx-btn:hover,.fx-btn[aria-expanded="true"]{color:var(--jade);border-color:var(--jade);}
.fx-pop{position:absolute;z-index:30;right:0;top:calc(100% + 6px);width:max-content;
  min-width:220px;max-width:min(300px,calc(100vw - 32px));background:var(--card);
  border:1px solid var(--line);border-radius:12px;padding:6px;
  box-shadow:0 8px 28px rgba(0,0,0,.18);text-align:left;text-transform:none;letter-spacing:0;
  font-family:inherit;font-weight:400;}
.fx-item{display:flex;justify-content:space-between;gap:12px;width:100%;background:none;border:0;
  border-radius:8px;padding:8px 10px;font:inherit;font-size:13.5px;color:var(--ink);cursor:pointer;
  text-align:left;}
.fx-item:hover:not(:disabled),.fx-item:focus-visible{background:var(--raise);outline:none;}
.fx-item:disabled{color:var(--faint);cursor:default;}
.fx-item[aria-checked="true"]{color:var(--jade);font-weight:600;}
.fx-tick{font-size:12px;color:var(--muted);white-space:nowrap;}
.fx-why{border-top:1px solid var(--line-2);margin-top:4px;padding:8px 10px 4px;font-size:12.5px;
  color:var(--ink-2);line-height:1.5;}
.fx-date{display:block;font-family:inherit;font-size:11.5px;color:var(--muted);margin-top:2px;}
.fx-note{margin:10px 0 0;font-size:12px;color:var(--muted);line-height:1.55;}
.settings-title{margin:0 0 12px;font-size:10.5px;font-weight:600;text-transform:uppercase;
  letter-spacing:.1em;color:var(--muted);}
/* Restoring a backup: the ledger here set beside the one in the file, so what
   "replace" will cost is in front of the reader before they agree to it. */
.restore p{margin:10px 0 0;font-size:13.5px;line-height:1.6;color:var(--ink-2);}
.restore-sides{display:grid;grid-template-columns:auto 1fr;gap:6px 14px;margin:14px 0 0;
  font-size:13px;line-height:1.5;}
.restore-sides dt{font-weight:600;color:var(--muted);}
.restore-sides dd{margin:0;color:var(--ink);}
.linkish{background:none;border:0;padding:0;font:inherit;color:var(--jade);
  cursor:pointer;text-decoration:underline;text-underline-offset:2px;}
.linkish:hover{color:var(--jade-hi);}
/* A link offering to fill something in, rather than naming what is there. */
.linkish.faintish{color:var(--muted);text-decoration-style:dashed;}
.linkish.faintish:hover{color:var(--jade);}
.trow.clickable{cursor:pointer;}
.trow.clickable:hover .trow-label{color:var(--jade);}
.trow.on .trow-label{color:var(--jade);}

/* The tasks behind one payday, opened from its row. Indented and in the mono
   face so it reads as the working underneath a figure rather than as more
   rows of the same kind. */
.paylist{margin:-4px 0 10px;padding:8px 0 2px 18px;border-left:2px solid var(--line-2);
  margin-left:2px;}
.payline{display:flex;justify-content:space-between;gap:12px;align-items:baseline;
  font-family:var(--mono);font-size:12px;color:var(--ink-2);padding:3px 0;}
/* The name sits in a flex row beside the amount, so on a phone it has to be
   allowed to shrink and break, or a long task label pushes the amount off. */
.payline > span:first-child,.payline-name{min-width:0;overflow-wrap:anywhere;}
/* A line picked to be marked or moved on its own. The box leads, and the name
   takes the room between it and the amount. */
.payline-name{flex:1;}
.payline .row-check{width:16px;height:16px;align-self:center;margin:0;}
.payline-kind{color:var(--ink);}
.payline-of{color:var(--muted);}
/* What can be said about a payment as a whole. Wraps, so on a phone the
   buttons and the date box stack rather than push the page wide. */
.payact{display:flex;flex-wrap:wrap;gap:8px;align-items:center;margin-top:10px;
  font-family:var(--sans);}
.payact .inp{width:auto;min-width:0;flex:1 1 150px;}
.payact .btn{padding-top:8px;padding-bottom:8px;}
/* What came for the lines picked: a figure, so only as wide as one; its
   note takes a line of its own under the buttons. */
.payact .inp.payline-got{flex:0 1 120px;}
/* Its buttons keep their words on one line, so on a phone they move under
   the figure rather than squeeze beside it. */
.payact[aria-label="Selected lines"] .btn{white-space:nowrap;flex:1 0 auto;}
.payact .hint{flex-basis:100%;grid-column:1/-1;margin:0;}
/* On a phone four answers in one row squeeze "Cancelled" until it is cut
   off, so they go two by two, as the other styles have them. */
@media (max-width:480px){
  .payact:not([aria-label="Selected lines"]){display:grid;grid-template-columns:1fr 1fr;}
  .payact:not([aria-label="Selected lines"]) .btn{width:100%;}
  .payact:not([aria-label="Selected lines"]) .inp{grid-column:1/-1;}
}
.payform{display:flex;flex-direction:column;gap:10px;margin-top:10px;font-family:var(--sans);}
.payform .field{margin:0;}
.banner .payform{margin-top:12px;}
.trow-sub.late{color:var(--amber);}
.payline-amt{font-variant-numeric:tabular-nums;white-space:nowrap;}

.task-chip{display:inline-flex;align-items:center;gap:6px;font-family:var(--mono);
  font-size:11.5px;color:var(--muted);background:var(--line-2);border-radius:999px;
  padding:3px 10px;margin-top:9px;}
.face.idle .task-chip{background:var(--amber-soft);color:var(--amber);}

/* per-task breakdown */
.trow{display:grid;grid-template-columns:1fr auto auto;gap:14px;align-items:baseline;
  padding:13px 0;border-bottom:1px solid var(--line-2);}
.trow:first-child{padding-top:0;}
.trow:last-child{border-bottom:0;padding-bottom:0;}

/* A payday and its breakdown are one band, so the divider belongs to the pair
   rather than to the header line - otherwise an open row is ruled off from its
   own tasks. These must sit AFTER the .trow rules they correct: each .trow is
   now an only child of its wrapper, so :first-child and :last-child match every
   one of them and would otherwise strip the padding from all. */
.payrow{border-bottom:1px solid var(--line-2);}
.payday-head{display:flex;justify-content:space-between;gap:12px;align-items:baseline;font-size:11.5px;
  font-weight:600;color:var(--muted);text-transform:uppercase;letter-spacing:.06em;padding:14px 0 0;}
.payday:first-child .payday-head{padding-top:0;}
.payday-head.late,.payday-head.owed{color:var(--amber);}
.payday-total{font-family:var(--mono);text-transform:none;letter-spacing:0;text-align:right;}
.payrow > .trow{border-bottom:0;padding:13px 0;}
.payrow:first-child > .trow{padding-top:0;}
.trow-label{font-weight:600;font-size:14.5px;}
.trow-when{margin-left:8px;font-size:11px;font-weight:400;color:var(--muted);
  font-family:var(--mono);}
.trow-sub{font-size:11.5px;color:var(--muted);margin-top:4px;font-family:var(--mono);}
.trow-sub.idle{color:var(--amber);}
/* Not mono, unlike the figures around it: this is prose the user wrote. */
.trow-note{font-size:12px;color:var(--ink-2);margin-top:5px;line-height:1.45;
  overflow-wrap:anywhere;white-space:pre-wrap;}
.trow-time{font-family:var(--mono);font-size:13px;color:var(--muted);
  font-variant-numeric:tabular-nums;text-align:right;white-space:nowrap;}
.trow-amt{font-family:var(--mono);font-size:15px;color:var(--ink);
  font-variant-numeric:tabular-nums;text-align:right;white-space:nowrap;}
.trow.none .trow-label{color:var(--muted);font-weight:500;}
.trow-pending{display:block;font-size:11px;color:var(--amber);margin-top:3px;}

/* the Today tab */
/* Named apart from ".pick", which is a ledger row carrying a checkbox.
   This file is one template literal: a backtick in here ends the stylesheet. */
.agains{display:flex;flex-wrap:wrap;gap:9px;}
.again{display:flex;flex-direction:column;align-items:flex-start;gap:3px;
  background:var(--raise);border:1px solid var(--line);border-radius:11px;
  padding:10px 14px;cursor:pointer;font:inherit;text-align:left;
  transition:border-color .12s ease,background .12s ease;}
.again:hover{border-color:var(--jade);background:var(--jade-soft);}
.again-name{font-weight:600;font-size:14px;color:var(--ink);}
.again-task{font-family:var(--mono);font-size:11.5px;color:var(--muted);}
.again:hover .again-task{color:var(--jade);}
.day + .day{margin-top:18px;}
.day-head{display:flex;align-items:baseline;justify-content:space-between;gap:12px;
  margin-bottom:9px;flex-wrap:wrap;}
.day-name{font-weight:600;font-size:14px;}
.day-sum{font-family:var(--mono);font-size:11.5px;color:var(--muted);
  font-variant-numeric:tabular-nums;}
.row.clickable,.trow.clickable{cursor:pointer;}
.row.clickable:hover .row-when{color:var(--jade);}
.trow.pick{grid-template-columns:auto 1fr auto auto;}
.trow.sel{background:var(--jade-soft);}
/* Work done and not yet credited. Amber rather than red: nothing is wrong
   with it, it is simply money that has not been claimed yet. */
.trow-sub.unclaimed{color:var(--amber);}
.trow-sub.owed{color:var(--amber);}
.trow-sub.earned{color:var(--jade);}

/* collapsible sections */
.toggle{display:flex;align-items:center;gap:7px;background:none;border:0;padding:6px 4px;
  cursor:pointer;color:var(--muted);font-family:inherit;font-weight:600;font-size:13px;
  border-radius:6px;}
.toggle:hover{color:var(--jade);}
.chev{display:inline-block;transition:transform .18s ease;font-size:10px;}
.chev.open{transform:rotate(90deg);}
.tag{display:inline-block;font-size:10px;font-weight:600;text-transform:uppercase;
  letter-spacing:.08em;padding:2px 7px;border-radius:999px;background:var(--amber-soft);
  color:var(--amber);margin-left:8px;vertical-align:1px;}
/* A task's place in its life. Submitted keeps the amber of the plain tag,
   because amber already reads as waiting and that is what submitted is: the
   work is in, the answer is not. Accepted and rejected are the two answers,
   and they get the colours the rest of the app already uses for yes and no. */
.tag.state-accepted{background:var(--jade-soft);color:var(--jade);}
.tag.state-cancelled{background:var(--flag-soft);color:var(--flag);}
/* Paid in full: the accepted colour, drawn as an outline so it reads as a second fact beside the state. */
.tag.state-paid{background:none;color:var(--jade);box-shadow:inset 0 0 0 1px var(--jade);margin-left:4px;}
/* Unpaid work: muted and outlined, a fact about the money rather than a stage. */
.tag.state-unpaid{background:none;color:var(--muted);box-shadow:inset 0 0 0 1px var(--line);margin-left:4px;}
/* The task editor's unpaid switch: a box and its reason, top-aligned. */
.unpaid-check{display:flex;align-items:flex-start;gap:9px;margin-bottom:14px;font-size:13px;cursor:pointer;}
.unpaid-check input{width:16px;height:16px;margin-top:2px;flex:none;accent-color:var(--jade);cursor:pointer;}
.unpaid-check .hint{display:inline;margin:0;}

.money{display:flex;align-items:baseline;gap:2px;color:var(--ink);line-height:.92;}
.money-head{font-family:var(--mono);font-weight:500;font-size:clamp(38px,11vw,62px);
  font-variant-numeric:tabular-nums;letter-spacing:-.035em;}
.money-tail{font-family:var(--mono);font-weight:400;font-size:clamp(19px,5vw,28px);
  color:var(--muted);font-variant-numeric:tabular-nums;}
.clock{margin-top:14px;display:flex;align-items:baseline;gap:12px;flex-wrap:wrap;}
.clock-main{font-family:var(--mono);font-size:22px;font-variant-numeric:tabular-nums;color:var(--ink-2);}
.clock-note{font-size:12px;color:var(--muted);}

/* signature: the minute rail — one mark per minute of the current billable hour */
.rail{display:flex;gap:2px;margin-top:24px;height:20px;align-items:flex-end;}
.tick{flex:1;background:var(--line);border-radius:2px;height:6px;transition:height .25s,background .25s;}
.tick.filled{background:var(--jade-soft);height:11px;}
.tick.head{background:var(--jade);height:20px;animation:breathe 2s ease-in-out infinite;}
.tick.q{height:13px;}
@keyframes breathe{0%,100%{opacity:1}50%{opacity:.35}}
.rail-legend{display:flex;justify-content:space-between;margin-top:9px;}

.controls{display:flex;gap:9px;margin-top:22px;flex-wrap:wrap;}
.btn{font-family:inherit;font-weight:600;font-size:14px;padding:12px 20px;border-radius:9px;
  border:1px solid var(--line);background:var(--card);color:var(--ink);
  cursor:pointer;flex:1;min-width:112px;transition:background .15s,border-color .15s,color .15s;}
.btn:hover{background:var(--raise);border-color:var(--line-hi);}
.btn.primary{background:var(--jade);color:var(--on-jade);border-color:var(--jade);}
.btn.primary:hover{background:var(--jade-hi);border-color:var(--jade-hi);}
.btn.ghost{background:var(--card);}
.btn.danger{color:var(--flag);border-color:var(--flag-line);background:var(--card);}
.btn.danger:hover{background:var(--flag-soft);border-color:var(--flag);}
.btn:disabled{opacity:.4;cursor:not-allowed;}

/* generic panels */
.panel{background:var(--card);border:1px solid var(--line);border-radius:14px;
  padding:20px;box-shadow:var(--shadow);}
.stack{display:flex;flex-direction:column;gap:10px;}
.sec{margin-top:30px;}
.sec-head{display:flex;justify-content:space-between;align-items:center;
  padding-bottom:10px;margin-bottom:12px;}

/* goals */
.goal + .goal{margin-top:20px;}
.goal-top{display:flex;justify-content:space-between;align-items:baseline;margin-bottom:8px;gap:10px;}
.goal-val{font-family:var(--mono);font-size:13px;color:var(--ink-2);}
.bar{height:7px;background:var(--line-2);border-radius:999px;overflow:hidden;position:relative;}
.bar-fill{height:100%;background:var(--jade);border-radius:999px;transition:width .5s ease;}
.bar-fill.done{background:var(--jade-hi);}
/* where the finished days say the fill should have reached */
.bar-mark{position:absolute;top:-1px;bottom:-1px;width:2px;transform:translateX(-50%);
  background:var(--ink);opacity:.4;border-radius:2px;}
.goal-pace{margin-top:9px;font-family:var(--mono);font-size:11.5px;color:var(--muted);}
.goal-pace + .goal-pace{margin-top:5px;}
.goal-pace .whole{display:inline-block;}
.goal-pace.behind{color:var(--amber);}
.goal-pace.missed{color:var(--flag);}
.goal-pace.ahead,.goal-pace.met{color:var(--jade);}

/* targets on the overview */
.trg + .trg{margin-top:22px;padding-top:22px;border-top:1px solid var(--line-2);}
.trg-top{display:flex;align-items:baseline;gap:8px;margin-bottom:8px;}
.trg-name{font-weight:600;font-size:14.5px;color:var(--ink);text-decoration:none;}
.trg-name:hover{color:var(--jade);text-decoration:underline;}
.trg-of{font-size:11px;color:var(--muted);}
.trg-top .goal-val{margin-left:auto;}

/* ledger */
.row{display:grid;grid-template-columns:1fr auto auto;gap:12px;align-items:center;
  padding:13px 0;border-bottom:1px solid var(--line-2);}
.row:first-child{padding-top:0;}
.row:last-child{border-bottom:0;padding-bottom:0;}
.row-when{font-size:14px;font-weight:500;}
.row-meta{font-size:11.5px;color:var(--muted);margin-top:3px;font-family:var(--mono);}
.row-amt{font-family:var(--mono);font-size:15px;color:var(--ink);
  font-variant-numeric:tabular-nums;}
.x{background:none;border:0;color:var(--faint);cursor:pointer;font-size:18px;
  line-height:1;padding:6px 5px;border-radius:6px;}
.x:hover{color:var(--flag);background:var(--flag-soft);}

/* project cards */
.card{display:flex;justify-content:space-between;align-items:center;gap:14px;width:100%;
  text-align:left;background:var(--card);border:1px solid var(--line);border-radius:14px;
  padding:18px 20px;cursor:pointer;color:inherit;font:inherit;
  box-shadow:var(--shadow);transition:border-color .15s,transform .15s;}
.card:hover{border-color:var(--line-hi);transform:translateY(-1px);}
.card > span{display:block;min-width:0;}
.card-name{display:block;font-weight:700;font-size:17px;letter-spacing:-.015em;}
.card-meta{display:block;font-family:var(--mono);font-size:11.5px;color:var(--muted);margin-top:5px;}
.card-amt{display:block;font-family:var(--mono);font-size:17px;color:var(--ink);
  font-variant-numeric:tabular-nums;text-align:right;white-space:nowrap;}
.card-dur{display:block;font-family:var(--mono);font-size:11.5px;color:var(--muted);margin-top:5px;text-align:right;}
/* The card's parts (ProjectCard.jsx): a head with the Start/Stop button, the
   money (earned on the left, owed on the right), task chips, and a footer
   with the last fourteen days and when it was last worked. Each style lays
   these out its own way in its css. */
.card.pcard{display:grid;grid-template-columns:minmax(0,1fr);align-items:stretch;gap:14px;
  padding:18px 20px 14px;}
.pc-head{display:flex;justify-content:space-between;align-items:flex-start;gap:12px;min-width:0;}
.pc-id{min-width:0;}
.pc-go{display:inline-flex;align-items:center;gap:6px;flex:none;font:600 12.5px var(--sans);
  padding:6px 13px 6px 11px;border-radius:999px;border:1px solid var(--jade);background:var(--card);
  color:var(--jade);cursor:pointer;transition:background .15s,color .15s;}
.pc-go:hover{background:var(--jade);color:var(--on-jade);}
.pc-go-icon{font-size:9px;line-height:1;}
.pc-go.pc-stop{border-color:var(--flag);color:var(--flag);}
.pc-go.pc-stop:hover{background:var(--flag);color:var(--paper);}
.pc-go.pc-switch{border-color:var(--line-hi);color:var(--ink-2);}
.pc-go.pc-switch:hover{background:var(--ink-2);color:var(--card);}
.pc-body{display:flex;justify-content:space-between;align-items:flex-end;gap:10px 18px;flex-wrap:wrap;}
.pcard .card-amt{text-align:left;font-size:24px;letter-spacing:-.02em;}
.pcard .card-dur{text-align:left;}
.pc-owed{text-align:right;min-width:0;}
.pc-owed-amt{display:block;font-family:var(--mono);font-size:15px;color:var(--jade);
  font-variant-numeric:tabular-nums;white-space:nowrap;}
.pc-owed-note{display:block;font-family:var(--mono);font-size:11.5px;color:var(--muted);margin-top:5px;}
.pc-late{color:var(--flag);font-weight:600;}
.pc-tasks{display:flex;flex-wrap:wrap;gap:6px;}
.pc-chip{display:inline-block;font-size:11px;font-weight:600;line-height:1.2;padding:4px 9px;
  border-radius:999px;background:var(--raise);color:var(--ink-2);border:1px solid var(--line);}
.pc-chip.pc-review{background:var(--amber-soft);color:var(--amber);border-color:var(--amber-line);}
.pc-chip.pc-done{background:var(--jade-soft);color:var(--jade);border-color:transparent;}
.pc-chip.pc-rejected{background:var(--flag-soft);color:var(--flag);border-color:var(--flag-line);}
.pc-label{display:block;font-size:10px;font-weight:600;letter-spacing:.12em;text-transform:uppercase;
  color:var(--muted);margin-bottom:6px;}
.pc-owed.late .pc-label, .pc-owed.late .pc-owed-amt{color:var(--flag);}
.pc-act{display:flex;align-items:center;justify-content:space-between;gap:12px;
  border-top:1px solid var(--line-2);padding-top:11px;min-width:0;}
.pc-fortnight{display:flex;align-items:center;gap:8px;flex:none;}
.pc-fortnight-word{font-family:var(--mono);font-size:10.5px;color:var(--faint);white-space:nowrap;}
.pc-spark{display:flex;align-items:flex-end;gap:2px;height:18px;width:84px;flex:none;}
.pc-spark i{flex:1;height:2px;border-radius:1px;background:var(--line);}
.pc-spark i.on{background:var(--jade);opacity:.6;}
.pc-spark i.today.on{opacity:1;}
.pc-last{font-family:var(--mono);font-size:11px;color:var(--muted);min-width:0;
  white-space:nowrap;overflow:hidden;text-overflow:ellipsis;}
.card.pcard.live{border-color:var(--jade);box-shadow:var(--shadow),0 0 0 3px var(--jade-soft);}
.pcard.live .pc-last{color:var(--jade);}
/* Too narrow for the two side by side: what is owed goes under what was
   earned, and lines up with it. */
@media (max-width: 560px) {
  .pc-owed{text-align:left;flex-basis:100%;}
}
.card.off .pc-spark i.on{background:var(--muted);}
.dot{display:inline-block;width:7px;height:7px;border-radius:50%;background:var(--jade);
  margin-right:8px;vertical-align:middle;animation:breathe 2s ease-in-out infinite;}

/* forms */
.field{display:block;margin-bottom:14px;}
.field > span{display:block;margin-bottom:7px;}
.inp{width:100%;background:var(--raise);border:1px solid var(--line);border-radius:9px;
  padding:11px 13px;color:var(--ink);font-family:var(--mono);font-size:14px;}
.inp:focus{border-color:var(--jade);background:var(--card);outline:none;}
.pair{display:flex;gap:10px;}
.pair > *{flex:1;}
/* A date-and-time box will not shrink below its full reading, and two of them
   are wider than a phone. Side by side, the second ran off the screen and took
   the page with it. On a phone they go one under the other. */
@media (max-width:420px){
  .pair:has(input[type="datetime-local"]){flex-direction:column;gap:0;}
}
.hint{font-size:12.5px;color:var(--muted);line-height:1.55;margin-top:-4px;margin-bottom:14px;}

.empty{text-align:center;padding:34px 16px;color:var(--muted);font-size:13.5px;line-height:1.6;}

/* banners + toast */
.banner{border:1px solid var(--warn-line);background:var(--warn-bg);border-radius:14px;
  padding:18px;margin-bottom:20px;}
.banner p{margin:9px 0 0;font-size:13.5px;line-height:1.6;color:var(--ink-2);}
.banner .controls{margin-top:15px;}
.toast{position:fixed;left:50%;transform:translateX(-50%);bottom:24px;z-index:50;
  background:var(--inverse);color:var(--on-inverse);border-radius:11px;
  padding:13px 16px;display:flex;align-items:center;gap:16px;font-size:13.5px;
  box-shadow:0 12px 32px rgba(16,22,19,.22);max-width:calc(100% - 32px);}
.toast .linkbtn{color:var(--jade-on-inverse);}
.toast .linkbtn:hover{color:var(--on-jade);}
.grand{margin-bottom:28px;}
.grand-amt{font-family:var(--mono);font-size:clamp(32px,8.5vw,46px);color:var(--ink);
  font-variant-numeric:tabular-nums;line-height:1.05;margin-top:8px;letter-spacing:-.035em;}
.err{color:var(--flag);font-size:12.5px;margin-top:8px;}

/* ── tabs + reporting ─────────────────────────────────────────────────── */
.tabs{display:flex;gap:4px;background:var(--line-2);padding:3px;border-radius:10px;}
/* The tab bar is the widest thing in the top bar, and at a fixed 15px a side
   it stuck out 39px on a 320px screen, which made every main screen scroll
   sideways. The side padding narrows with the screen instead: 15px from 390px
   up, exactly as before, and never under 5px, which it reaches at 330px. */
.tab{font-family:inherit;font-weight:600;font-size:13px;border:0;
  padding:8px clamp(5px,calc((100vw - 300px) / 6),15px);
  border-radius:8px;background:none;color:var(--muted);cursor:pointer;
  transition:background .15s,color .15s;}
.tab:hover{color:var(--ink-2);}
.tab.on{background:var(--card);color:var(--ink);box-shadow:0 1px 2px rgba(16,22,19,.07);}
/* Six tabs, not five. The measured bar of five fitted 320px with 5px sides, so
   the sixth word ("Payments", about 58px at 13px) has to come out of the type
   and the padding on a phone: 12px type and 5px sides make the bar about 336px
   against the 351px a 375px screen leaves (12px page padding each side), and
   11px type at 350px and under keeps 320px fitting. Wider than 420px is exactly
   as before. Seven since Tasks (1.10): still inside 320px, measured. */
@media (max-width:420px){
  .tabs{gap:2px;}
  .tab{font-size:12px;padding:8px clamp(3px,calc((100vw - 300px) / 15),6px);}
}
@media (max-width:350px){
  .tab{font-size:11px;}
}

.dash-head{display:flex;align-items:center;justify-content:space-between;gap:12px;
  margin-bottom:24px;flex-wrap:wrap;}
.segmented{display:flex;gap:3px;background:var(--line-2);padding:3px;border-radius:9px;
  align-items:center;}
.seg{font-family:inherit;font-weight:600;font-size:12.5px;padding:6px 13px;border:0;
  line-height:1.35;
  border-radius:7px;background:none;color:var(--muted);cursor:pointer;}
.seg:hover{color:var(--ink-2);}
.seg.on{background:var(--pill);color:var(--ink);box-shadow:0 1px 2px rgba(16,22,19,.07);}
.classic-taskpick{margin-bottom:12px;flex-wrap:wrap;}
.stepper{display:flex;gap:4px;}
.step{font-family:inherit;font-size:17px;line-height:1;width:34px;height:34px;
  border:1px solid var(--line);background:var(--card);color:var(--ink-2);
  border-radius:8px;cursor:pointer;}
.step:hover:not(:disabled){border-color:var(--line-hi);color:var(--jade);}
.step:disabled{opacity:.35;cursor:not-allowed;}

.grand-alt{font-family:var(--mono);font-size:19px;color:var(--muted);
  font-variant-numeric:tabular-nums;margin-top:5px;letter-spacing:-.02em;}
.dash-sub{margin-top:11px;font-size:12.5px;color:var(--muted);display:flex;
  align-items:center;gap:7px;flex-wrap:wrap;}

/* Deltas read as text, not as a coloured chip — the figure is the point. */
.delta{font-family:var(--mono);font-size:12.5px;font-weight:500;
  font-variant-numeric:tabular-nums;white-space:nowrap;}
.delta.up{color:var(--jade);}
.delta.down{color:var(--flag);}
.delta.flat,.delta.none{color:var(--muted);}
.delta-vs{color:var(--muted);font-weight:400;}

.tiles{display:grid;grid-template-columns:repeat(auto-fit,minmax(138px,1fr));gap:10px;}
.tile{background:var(--card);border:1px solid var(--line);border-radius:13px;padding:16px 17px;}
/* Proportional figures: tabular-nums makes a display-size number look loose. */
.tile-val{font-size:25px;font-weight:600;letter-spacing:-.03em;margin-top:9px;
  line-height:1.1;color:var(--ink);}
.tile-sub{margin-top:7px;font-size:12px;color:var(--muted);}
/* A tile is a quarter of the row, and "vs this point last year" is longer
   than one. Kept on one line, as the headline keeps it, it ran out past the
   tile's edge; here it wraps under the figure instead. */
.tile-sub .delta{white-space:normal;}

/* ── trend columns ───────────────────────────────────────────────────── */
.trend-top{display:flex;justify-content:space-between;align-items:baseline;gap:12px;
  margin-bottom:16px;}
/* Height covers the plot only; the axis band sits below it in normal flow, so
   the labels can never be clipped by a fixed container height. */
.trend-plot{display:flex;align-items:flex-end;gap:2px;height:132px;
  border-bottom:1px solid var(--line);}
.tcol{flex:1 1 0;min-width:0;height:100%;display:flex;align-items:flex-end;
  justify-content:center;position:relative;cursor:default;}
.tbar{width:100%;max-width:24px;display:flex;flex-direction:column;
  justify-content:flex-end;height:100%;}
.tseg{border-radius:0;}
.tseg.billed{background:var(--jade);border-radius:4px 4px 0 0;min-height:2px;}
/* When idle stacks on top, the rounded data-end belongs to the idle segment and
   the 2px surface gap separates the two fills. */
.tseg.billed.under{border-radius:0;}
.tseg.idle{background:var(--amber);border-radius:4px 4px 0 0;min-height:2px;}
.tseg.idle.stacked{margin-bottom:2px;}
.tcol:hover .tbar,.tcol:focus-visible .tbar{filter:brightness(1.08);}

.trend-axis{display:flex;gap:2px;margin-top:8px;}
.tlab{flex:1 1 0;min-width:0;text-align:center;font-family:var(--mono);
  font-size:10px;color:var(--muted);white-space:nowrap;}

.ttip{position:absolute;bottom:calc(100% + 8px);left:50%;transform:translateX(-50%);
  background:var(--inverse);color:var(--on-inverse);border-radius:9px;padding:9px 11px;
  font-size:11.5px;line-height:1.55;white-space:nowrap;z-index:20;
  display:none;flex-direction:column;box-shadow:0 8px 22px rgba(16,22,19,.22);}
.ttip strong{font-weight:600;font-size:11px;letter-spacing:.02em;}
.ttip-idle{color:var(--amber-on-inverse);}
.tcol:hover .ttip,.tcol:focus-within .ttip{display:flex;}
/* The first and last tooltips would otherwise spill off the panel. */
.tcol:first-child .ttip{left:0;transform:none;}
.tcol:last-child .ttip{left:auto;right:0;transform:none;}

.legend{display:flex;gap:16px;margin-top:14px;flex-wrap:wrap;}
.util-note{margin-top:9px;font-size:12px;color:var(--muted);}

/* ── per-project rows ────────────────────────────────────────────────── */
.prow{display:block;width:100%;text-align:left;background:none;border:0;
  font-family:inherit;color:inherit;cursor:pointer;padding:15px 0;
  border-bottom:1px solid var(--line-2);}
.prow:first-child{padding-top:0;}
.prow:last-child{border-bottom:0;padding-bottom:0;}
.prow-top{display:flex;justify-content:space-between;align-items:baseline;gap:12px;}
.prow-name{font-weight:600;font-size:14.5px;}
.prow:hover .prow-name{color:var(--jade);}
.prow-amt{font-family:var(--mono);font-size:14px;font-variant-numeric:tabular-nums;}
.prow-bar{display:flex;gap:2px;height:6px;margin-top:10px;border-radius:999px;
  background:var(--line-2);overflow:hidden;}
.prow-billed{background:var(--jade);border-radius:999px;}
.prow-idle{background:var(--amber);border-radius:999px;}
.prow-meta{display:block;margin-top:8px;font-family:var(--mono);font-size:11.5px;
  color:var(--muted);}

@media (max-width:420px){
  .tiles{grid-template-columns:repeat(2,1fr);}
  .delta-vs{display:none;}
  /* A project name and its figure will not share a line this narrow without
     one of them breaking mid-word. Give the figure its own. */
  .trg-top{flex-wrap:wrap;row-gap:2px;}
  .trg-top .goal-val{margin-left:0;flex-basis:100%;}
}

.segmented.small{padding:3px;}
.segmented.small .seg{padding:4px 10px;font-size:11.5px;}

/* money the clock never measured */
.grand-pending{margin-top:6px;font-family:var(--mono);font-size:13px;color:var(--amber);}
.ern{display:flex;justify-content:space-between;align-items:center;gap:12px;
  padding:13px 0;border-bottom:1px solid var(--line-2);}
.ern:first-child{padding-top:0;}
.ern:last-of-type{border-bottom:0;}
.ern-main{display:flex;flex-direction:column;gap:4px;min-width:0;}
.ern-amt{font-family:var(--mono);font-size:15px;font-variant-numeric:tabular-nums;font-weight:600;}
.ern-meta{font-family:var(--mono);font-size:11.5px;color:var(--muted);}
.ern-actions{display:flex;align-items:center;gap:8px;flex:0 0 auto;}
.inp.mini{padding:5px 7px;font-size:11.5px;width:auto;}
.note-box{resize:vertical;min-height:52px;line-height:1.5;font-family:var(--mono);
  font-size:12.5px;}
/* Cancelled work still happened; it is dimmed, never hidden. */
.ern.cancelled .ern-amt{text-decoration:line-through;color:var(--muted);}
.ern-form{padding-top:16px;border-top:1px solid var(--line-2);}
.ern + .ern-form,.ern + .obj-add{margin-top:4px;}

/* by company */
.crow{display:block;padding:16px 0;border-bottom:1px solid var(--line-2);}
.crow:first-child{padding-top:0;}
.crow:last-child{border-bottom:0;padding-bottom:0;}
.crow-top{display:flex;justify-content:space-between;align-items:baseline;gap:12px;}
.crow-name{font-weight:600;font-size:14.5px;}
.crow-amt{font-family:var(--mono);font-size:14px;font-variant-numeric:tabular-nums;}
.crow-bar{display:block;height:6px;margin-top:10px;border-radius:999px;
  background:var(--line-2);overflow:hidden;}
.crow-fill{display:block;height:100%;background:var(--jade);border-radius:999px;}
.crow-meta{display:block;margin-top:8px;font-family:var(--mono);font-size:11.5px;
  color:var(--muted);}
/* Unassigned is a gap to fill, not a client to rank. */
.crow.none .crow-name{color:var(--muted);font-weight:500;}
.crow.none .crow-fill{background:var(--muted);}

/* activity calendar */
.hm{--hm-cell:10px;--hm-gap:2px;--hm-pitch:12px;}
.hm-top{display:flex;justify-content:space-between;align-items:baseline;gap:12px;margin-bottom:14px;}
.hm-span{text-transform:none;letter-spacing:0;font-family:var(--mono);font-size:10.5px;}
/* The register toggle and the year stepper share the heading's right side. */
.hm-head{display:flex;align-items:center;gap:10px;}
/* 53 columns will not fit a phone. Scrolling keeps the cells legible instead
   of shrinking them to a size nothing can be aimed at. */
.hm-scroll{overflow-x:auto;padding-bottom:4px;scrollbar-width:thin;
  scrollbar-color:var(--line-hi) transparent;}
.hm-scroll::-webkit-scrollbar{height:9px;}
.hm-scroll::-webkit-scrollbar-track{background:transparent;}
.hm-scroll::-webkit-scrollbar-thumb{background:var(--line-hi);border-radius:999px;}
.hm-scroll::-webkit-scrollbar-thumb:hover{background:var(--muted);}
.hm-months,.hm-body{min-width:calc(var(--hm-pitch) * 53);}
.hm-months{display:flex;gap:6px;margin-bottom:5px;height:12px;}
.hm-gutter{position:sticky;left:0;flex:0 0 28px;background:var(--card);z-index:2;}
.hm-months .hm-month:first-of-type{margin-left:0;}
.hm-month{flex:0 0 var(--hm-cell);min-width:0;font-family:var(--mono);font-size:10px;
  color:var(--muted);white-space:nowrap;overflow:visible;
  margin-right:calc(var(--hm-gap) - 6px);}
.hm-body{display:flex;gap:6px;}
/* Pinned, so the rows stay named when the calendar is scrolled sideways. */
.hm-days{display:flex;flex-direction:column;gap:var(--hm-gap);width:28px;flex:0 0 28px;
  position:sticky;left:0;background:var(--card);z-index:2;}
.hm-day{height:var(--hm-cell);line-height:var(--hm-cell);font-family:var(--mono);
  font-size:9.5px;color:var(--muted);}
.hm-grid{display:flex;gap:var(--hm-gap);}
.hm-col{display:flex;flex-direction:column;gap:var(--hm-gap);}
.hm-cell{width:var(--hm-cell);height:var(--hm-cell);border-radius:2px;display:block;}
.hm-cell.future{background:transparent;}
.hm-cell:not(.future):hover{outline:1.5px solid var(--ink);outline-offset:1px;}
.hm-read{text-align:right;text-transform:none;letter-spacing:0;font-family:var(--mono);
  font-size:11px;line-height:1.5;}
.hm-read.on{color:var(--ink-2);}
.hm-legend{margin-top:16px;gap:14px;}
.hm-legend .legend-item{font-family:var(--mono);font-size:11px;}
.hm-none{margin-top:14px;font-size:12.5px;color:var(--muted);}

/* paused and done */
.plate-for{font-size:12.5px;color:var(--muted);margin-top:2px;}
.plate-name .tag{vertical-align:3px;}
.card.stopped{opacity:.72;}
.card.stopped:hover{opacity:1;}
.done-head{display:flex;align-items:center;gap:8px;background:none;border:0;padding:10px 0;
  cursor:pointer;font:inherit;color:var(--muted);width:100%;text-align:left;}
.done-head:hover{color:var(--ink-2);}
.tiles.closing{margin-top:0;}

/* Off the clock: a third, deliberately quiet register. Slate rather than a
   fourth accent — this time is context, not a series competing with the two
   that carry money. */
.prow-off{background:var(--muted);border-radius:999px;}
.prow.off .prow-amt{font-family:var(--mono);color:var(--ink-2);}
.card.off{background:var(--raise);}
.card.off .card-amt{color:var(--ink-2);}
.card.off .card-meta{font-style:normal;}
.card.off .dot{background:var(--muted);}

/* ── objectives ──────────────────────────────────────────────────────── */
.obj{display:grid;grid-template-columns:1fr auto;gap:6px 14px;align-items:baseline;
  padding:14px 0;border-bottom:1px solid var(--line-2);}
.obj:first-child{padding-top:0;}
.obj:last-of-type{border-bottom:0;}
.obj-check{display:flex;align-items:flex-start;gap:11px;cursor:pointer;margin:0;min-width:0;}
.obj-check input{width:17px;height:17px;flex:none;margin:1px 0 0;accent-color:var(--jade);
  cursor:pointer;}
.obj-text{font-size:14.5px;font-weight:500;line-height:1.45;}
/* Struck through and faded, so finished work stays visible as a record of the
   day without competing with what is still outstanding. */
.obj.done .obj-text{text-decoration:line-through;color:var(--muted);font-weight:400;}
.obj-meta{grid-column:1;display:flex;gap:12px;flex-wrap:wrap;margin-left:28px;
  font-family:var(--mono);font-size:11.5px;color:var(--muted);}
.obj-untimed{opacity:.75;}
.obj-verdict.over{color:var(--flag);}
.obj-verdict.under,.obj-verdict.on{color:var(--jade);}
.obj-actions{grid-row:1;grid-column:2;display:flex;align-items:center;gap:10px;}
.obj-actions .linkish{font-size:11.5px;}
.obj-actions .linkish[aria-pressed="true"]{color:var(--jade);font-weight:700;}
.obj-form{padding-top:16px;border-top:1px solid var(--line-2);margin-top:4px;}
.obj-add{margin-top:14px;font-size:13px;}
/* to-dos: objective rows, with a fold for what is done */
.obj-add.first{margin-top:0;}
.todos > .obj-form:first-child{border-top:0;padding-top:0;margin-top:0;}
.todo-go{font-weight:600;}
.todo-clear{font-size:13px;color:var(--muted);padding-bottom:4px;}
.todo-done{margin-top:16px;padding-top:12px;border-top:1px solid var(--line-2);}
.todo-done-head{display:flex;justify-content:space-between;align-items:center;font-size:12.5px;}
.todo-done .obj:first-of-type{padding-top:12px;}

/* A clash is a warning, not an error — it states what would be double-counted
   and lets you decide, rather than refusing and leaving you stuck. */
.clash{border:1px solid var(--warn-line);background:var(--warn-bg);border-radius:12px;
  padding:15px;margin-top:14px;}
.clash p{margin:8px 0 0;font-size:13px;line-height:1.55;color:var(--ink-2);}
.clash ul{margin:10px 0 0;padding-left:18px;font-family:var(--mono);font-size:11.5px;
  color:var(--muted);line-height:1.8;}
.clash-ok{display:flex;align-items:center;gap:9px;margin-top:12px;font-size:13px;
  font-weight:600;cursor:pointer;}
.clash-ok input{width:16px;height:16px;accent-color:var(--flag);cursor:pointer;}

/* Meter Sync (Settings > Sync & backup). Its own classes are prefixed rl-. */
.rl-h{margin:0 0 12px;font-size:17px;font-weight:600;letter-spacing:-.01em;color:var(--ink);}
.rl-h:focus{outline:none;}
.rl-h:focus-visible{outline:2px solid var(--jade);outline-offset:3px;border-radius:4px;}
.rl-h2{margin:34px 0 8px;font-size:15px;font-weight:600;color:var(--ink);}
.rl-sub{display:block;margin:20px 0 8px;}
.rl-mono{font-family:var(--mono);font-size:13px;letter-spacing:.02em;}
textarea.inp{resize:vertical;line-height:1.5;}
.rl-hint{display:block;margin-top:6px;font-size:12px;color:var(--muted);line-height:1.5;min-height:0;}
.rl-hint:empty{display:none;}
.rl-problem{margin:12px 0 0;font-size:13px;line-height:1.5;color:var(--flag);}
.rl-warn{color:var(--flag);}
.rl-notice{border:1px solid var(--line);background:var(--raise);border-radius:12px;padding:14px 16px;margin:0 0 18px;}
.rl-notice-title{margin:0 0 8px;font-size:13px;font-weight:600;color:var(--ink);}
.rl-notice ul{margin:0;padding-left:18px;font-size:13px;line-height:1.55;color:var(--ink-2);}
.rl-notice li + li{margin-top:7px;}
.rl-notice-by{margin:10px 0 0;font-size:12.5px;color:var(--muted);}
.rl-choices{display:flex;gap:9px;flex-wrap:wrap;margin:6px 0 12px;}
.rl-choices .btn{flex:1 1 180px;}
.rl-own{margin-top:16px;border-top:1px solid var(--line-2);padding-top:14px;}
.rl-own summary{cursor:pointer;font-size:13px;color:var(--jade);}
.rl-own summary:hover{color:var(--jade-hi);}
.rl-own form{margin-top:12px;}
.rl-steps{margin:0 0 16px;padding-left:20px;font-size:13px;line-height:1.6;color:var(--ink-2);}
.rl-steps li + li{margin-top:4px;}
/* A QR code is black on white in BOTH themes: an inverted one will not scan on
   many phones. Never narrower than 220 px, never wider than the screen. */
.rl-qr{background:var(--qr-paper);border-radius:12px;width:min(100%,320px);min-width:220px;margin:0 auto 16px;
  border:1px solid var(--line);overflow:hidden;}
.rl-qr svg{display:block;width:100%;height:auto;}
.rl-codebox{display:block;font-family:var(--mono);font-size:12.5px;line-height:1.6;word-break:break-all;
  background:var(--raise);border:1px solid var(--line);border-radius:9px;padding:11px 12px;user-select:all;color:var(--ink);}
.rl-copyrow{margin-top:12px;align-items:center;}
.rl-copyrow .btn{flex:0 0 auto;}
.rl-copied{font-size:12.5px;color:var(--muted);}
.rl-digits{margin:14px 0;font-family:var(--mono);font-size:clamp(34px,11vw,46px);letter-spacing:.14em;
  text-align:center;color:var(--ink);font-variant-numeric:tabular-nums;}
.rl-groups{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:8px;margin:0 0 4px;}
@media (min-width:520px){.rl-groups{grid-template-columns:repeat(4,minmax(0,1fr));}}
.rl-group{display:block;font-family:var(--mono);font-size:14px;letter-spacing:.06em;color:var(--ink);
  background:var(--raise);border:1px solid var(--line);border-radius:9px;padding:9px 10px;user-select:all;}
.rl-ix{display:inline-block;width:2.2em;font-size:10.5px;color:var(--muted);letter-spacing:0;}
.rl-status{margin:0 0 4px;}
.rl-status.tone-bad .sync-read strong{color:var(--flag);}
.rl-status.tone-warn .sync-read strong{color:var(--amber);}
.rl-presence{list-style:none;margin:10px 0 0;padding:0;font-size:13px;color:var(--ink-2);}
.rl-presence li::before{content:"";display:inline-block;width:7px;height:7px;border-radius:50%;
  background:var(--jade);margin-right:8px;vertical-align:middle;}
.rl-name{margin-top:18px;}
.rl-inline{display:flex;gap:9px;align-items:stretch;}
.rl-inline .inp{flex:1;min-width:0;}
.rl-inline .btn{flex:0 0 auto;min-width:0;}
.rl-devices{list-style:none;margin:0;padding:0;}
.rl-device{display:flex;align-items:center;justify-content:space-between;gap:12px;padding:11px 0;
  border-bottom:1px solid var(--line-2);}
.rl-device:last-child{border-bottom:0;}
.rl-device-main{display:flex;flex-wrap:wrap;align-items:baseline;gap:4px 9px;min-width:0;}
.rl-device-name{font-size:14.5px;color:var(--ink);overflow-wrap:anywhere;}
.rl-tag{font-size:11px;font-weight:600;color:var(--jade);background:var(--jade-soft);border-radius:999px;padding:2px 8px;}
.rl-device-meta{flex-basis:100%;font-size:12px;color:var(--muted);}
.rl-remove{flex:0 0 auto;min-width:0;padding:7px 12px;font-size:12.5px;}
.rl-confirm{margin-top:22px;border:1px solid var(--flag-line);background:var(--card);border-radius:12px;padding:16px;}
/* The recovery code saved before no longer restores: said once, plainly, with the way to the new one. */
.rl-renew{margin:14px 0 4px;padding:12px 14px;border:1px solid var(--amber);border-radius:10px;background:var(--card);}
.rl-renew .controls{margin-top:10px;}
.rl-code-in{min-height:96px;}
.rl-more{flex-wrap:wrap;}

@media (prefers-reduced-motion: reduce){
  .mtr *{animation:none !important;transition:none !important;}
}
@media (max-width:420px){
  .btn{min-width:0;padding:12px 13px;font-size:13px;}
  .mtr{
    padding:20px 12px 90px;
    padding-top:calc(20px + env(safe-area-inset-top));
    padding-right:calc(12px + env(safe-area-inset-right));
    padding-bottom:calc(90px + env(safe-area-inset-bottom));
    padding-left:calc(12px + env(safe-area-inset-left));
  }
}
/* ── payments: history and statements ─────────────────────────────────── */
.stmt-period{display:flex;flex-direction:column;gap:10px;margin:12px 0 4px;}
.stmt-period .segmented{flex-wrap:wrap;}
.stmt-dates{display:flex;gap:8px;flex-wrap:wrap;}
.stmt-dates .inp{width:auto;min-width:0;flex:1 1 140px;}
.stmt-actions{display:flex;gap:8px;flex-wrap:wrap;margin:14px 0;}
.stmt-actions .btn{padding-top:8px;padding-bottom:8px;font-size:13px;}
.stmt-pick{display:flex;gap:8px;flex-wrap:wrap;align-items:center;margin:14px 0;}
.stmt-pick .inp{width:auto;min-width:0;flex:1 1 180px;margin:0;}
.stmt-pick .stmt-actions{margin:0;}
.stmt-totals{display:grid;grid-template-columns:repeat(auto-fit,minmax(210px,1fr));gap:10px;margin:0 0 6px;}
.stmt-card{background:var(--card);border:1px solid var(--line);border-radius:12px;padding:14px;}
.stmt-card dl{margin:8px 0 0;}
.stmt-fig{display:flex;justify-content:space-between;gap:10px;align-items:baseline;padding:3px 0;
  font-size:12.5px;}
.stmt-fig dt{color:var(--muted);}
.stmt-fig dd{margin:0;font-family:var(--mono);font-variant-numeric:tabular-nums;text-align:right;
  overflow-wrap:anywhere;}
.stmt-sub{font-size:11.5px;color:var(--muted);text-align:right;padding:0 0 3px;
  font-family:var(--mono);overflow-wrap:anywhere;}
.stmt-card > .stmt-waiting{padding-top:6px;border-top:1px solid var(--line-2);margin-top:4px;}
.stmt-approx-head{display:flex;justify-content:space-between;align-items:center;gap:8px;}
.hist-month{margin-top:22px;}
.hist-month-total{text-align:right;text-transform:none;letter-spacing:0;font-family:var(--mono);}
.hist-coming{margin-top:22px;}
.hist-date,.coming-date{font-size:11.5px;font-weight:600;color:var(--muted);text-transform:uppercase;
  letter-spacing:.06em;padding:12px 0 2px;}
.hist-day:first-child .hist-date,.coming-day:first-child .coming-date{padding-top:0;}
.hist-row{border-bottom:1px solid var(--line-2);}
.hist-row > .trow{border-bottom:0;padding:9px 0;}
.hist-co{margin-right:8px;}
.stat{display:inline-block;font-size:10.5px;font-weight:600;border-radius:999px;padding:2px 8px;
  background:var(--line-2);color:var(--muted);vertical-align:1px;white-space:nowrap;}
.stat-paid,.stat-lines-paid{background:var(--jade-soft);color:var(--jade);}
.stat-partial{background:var(--amber-soft);color:var(--amber);}
.stat-cancelled{background:var(--flag-soft);color:var(--flag);}
.stat-coming{background:var(--raise);color:var(--ink-2);box-shadow:inset 0 0 0 1px var(--line-hi);}
/* A "?" that opens a short explanation in place. Round, and big enough to hit
   with a thumb; the panel is inline, not a hover tip, since a phone has no hover. */
.sec-title{display:flex;align-items:center;gap:8px;min-width:0;}
.help-btn{flex:none;width:26px;height:26px;border-radius:50%;border:1px solid var(--line-hi);
  background:var(--card);color:var(--muted);font:600 13px/1 var(--sans);cursor:pointer;padding:0;}
.help-btn:hover,.help-btn[aria-expanded="true"]{color:var(--ink);border-color:var(--ink-2);}
.help-panel{background:var(--raise);border:1px solid var(--line);border-radius:12px;
  padding:12px 16px;margin:0 0 12px;font-size:12.5px;color:var(--ink-2);line-height:1.55;}
.help-panel ul{margin:0;padding-left:18px;}
.help-panel li + li{margin-top:5px;}
.payline-tag{font-size:10.5px;color:var(--jade);white-space:nowrap;}
/* History, Companies: a card a company, with a thin received / owed / short bar. */
.cos{display:flex;flex-direction:column;gap:10px;margin-top:14px;}
.cos-card{background:var(--card);border:1px solid var(--line);border-radius:12px;padding:14px;}
.cos-all{background:var(--raise);}
.cos-head{cursor:pointer;display:flex;flex-direction:column;gap:10px;}
.cos-top{display:flex;justify-content:space-between;align-items:flex-start;gap:10px;}
.cos-name{font-weight:600;color:var(--ink);overflow-wrap:anywhere;}
.cos-sub{font-size:12px;color:var(--muted);}
.cos-tag{flex:none;font-size:11px;}
.cos-cur{display:flex;flex-direction:column;gap:5px;}
.cos-total{display:flex;flex-wrap:wrap;align-items:baseline;gap:4px 8px;}
.cos-total-amt{font-family:var(--mono);font-variant-numeric:tabular-nums;font-size:20px;font-weight:600;color:var(--ink);}
.cos-bar{display:flex;height:6px;border-radius:999px;overflow:hidden;background:var(--line-2);gap:1px;}
.cos-seg{display:block;min-width:2px;}
.cos-got{background:var(--jade);}
.cos-owed{background:var(--boost);}
.cos-short{background:var(--flag);}
.cos-diff{font-size:12.5px;color:var(--ink-2);}
.cos-more{margin-top:12px;padding-top:10px;border-top:1px solid var(--line-2);}
.cos-actions{display:flex;gap:8px;margin-top:10px;}
.chk{display:flex;flex-direction:column;gap:12px;margin-top:12px;min-width:0;}
.chk-summary{font-size:12.5px;color:var(--ink-2);overflow-wrap:anywhere;}
.chk-tag{display:inline-block;font-size:11px;font-weight:600;padding:2px 8px;border-radius:999px;white-space:nowrap;}
.chk-ok{background:var(--jade-soft);color:var(--jade);}
.chk-short{background:var(--flag-soft);color:var(--flag);}
.chk-over{background:var(--amber-soft);color:var(--amber);}
.chk-none{background:var(--line-2);color:var(--muted);}
.chk-form{display:flex;flex-direction:column;gap:12px;background:var(--raise);border:1px solid var(--line);border-radius:12px;padding:12px;min-width:0;}
.chk-form .segmented{flex-wrap:nowrap;}
.chk-form .segmented .seg{flex:1 1 0;min-width:0;white-space:normal;}
.chk-paydays{display:flex;flex-wrap:wrap;gap:6px;}
.chk-chip{font-family:inherit;font-size:12.5px;font-weight:600;padding:7px 11px;border-radius:999px;cursor:pointer;
  background:var(--card);color:var(--ink-2);border:1px solid var(--line);max-width:100%;overflow-wrap:anywhere;text-align:left;}
.chk-chip.on{background:var(--jade-soft);border-color:var(--jade);color:var(--jade);}
.chk-result{display:flex;flex-direction:column;gap:8px;}
.chk-verdict{font-weight:600;padding:6px 10px;border-radius:9px;overflow-wrap:anywhere;}
.chk-figs{display:grid;grid-template-columns:repeat(auto-fit,minmax(130px,1fr));gap:8px;}
.chk-figs > div{display:flex;flex-direction:column;gap:2px;min-width:0;}
.chk-figs b{font-family:var(--mono);font-variant-numeric:tabular-nums;color:var(--ink);overflow-wrap:anywhere;}
.chk-split,.chk-why{display:flex;flex-direction:column;gap:4px;}
.chk-why ul{margin:0;padding-left:18px;font-size:13px;color:var(--ink-2);}
.chk-gap{display:flex;flex-wrap:wrap;gap:8px;}
.chk-gap .btn{flex:1 1 200px;text-align:left;white-space:normal;}
.chk-hist{display:flex;flex-direction:column;gap:8px;}
.chk-item{display:grid;grid-template-columns:minmax(0,1fr) auto;gap:2px 10px;padding:10px 0;border-top:1px solid var(--line-2);}
.chk-line{grid-column:1 / -1;display:flex;justify-content:space-between;align-items:baseline;gap:8px;flex-wrap:wrap;}
.chk-when{font-weight:600;color:var(--ink);overflow-wrap:anywhere;min-width:0;}
.chk-fig{grid-column:1;font-size:12.5px;color:var(--ink-2);overflow-wrap:anywhere;}
.chk-sub{grid-column:1;font-size:12px;color:var(--muted);}
.chk-note{grid-column:1;font-size:12.5px;color:var(--ink-2);overflow-wrap:anywhere;}
.chk-del{grid-column:2;grid-row:2 / span 3;align-self:end;padding:5px 10px;font-size:12px;}
.chk-more{align-self:flex-start;}
.cos-figs{margin:8px 0 0;}
.payproj{margin-bottom:6px;}
.payproj-head{display:flex;justify-content:space-between;gap:12px;align-items:baseline;
  font-size:11.5px;font-weight:600;color:var(--muted);padding:6px 0 2px;}
.payproj-name{min-width:0;overflow-wrap:anywhere;}
.payproj-sum{font-family:var(--mono);font-variant-numeric:tabular-nums;white-space:nowrap;}
.print-sheet{display:none;}

/* Insights: bonuses by week (dashboard/BonusWeeks.jsx), stacked bars. */
.bw{margin-bottom:22px;}
.bw-chart{display:grid;grid-template-columns:repeat(8,minmax(0,1fr));gap:8px;align-items:end;height:170px;}
.bw-col{display:flex;flex-direction:column;align-items:center;justify-content:flex-end;gap:4px;height:100%;min-width:0;}
.bw-well{flex:1;width:100%;display:flex;align-items:flex-end;justify-content:center;min-height:0;}
.bw-bar{width:min(100%,34px);display:flex;flex-direction:column-reverse;border-radius:6px 6px 2px 2px;overflow:hidden;}
.bw-part{min-height:2px;}
.bw-total{font-family:var(--mono);font-size:10.5px;color:var(--ink-2);white-space:nowrap;}
.bw-week{font-size:10.5px;color:var(--muted);white-space:nowrap;}
.bw-boost{background:var(--boost);}
.bw-task{background:var(--jade);}
.bw-target{background:var(--ink-2);}
.bw-key{list-style:none;display:flex;flex-wrap:wrap;gap:4px 14px;margin:12px 0 0;padding:0;font-size:12px;color:var(--ink-2);}
.bw-key li{display:flex;align-items:center;gap:6px;}
.bw-dot{width:9px;height:9px;border-radius:3px;}
@media (max-width:420px){.bw-chart{gap:4px;}.bw-total{font-size:9.5px;}}
/* the Bonuses tab (CampaignsView.jsx) */
.cmp-list{display:grid;gap:12px;}
.cmp-count{font-family:var(--mono);font-size:11.5px;color:var(--muted);}
.cmp-card{display:grid;gap:8px;min-width:0;}
.cmp-card.is-ended{opacity:.78;}
.cmp-head{display:flex;justify-content:space-between;align-items:flex-start;gap:10px 14px;flex-wrap:wrap;}
.cmp-id{min-width:0;flex:1 1 200px;}
.cmp-name{display:flex;align-items:center;flex-wrap:wrap;gap:8px;font-weight:700;font-size:16.5px;letter-spacing:-.01em;overflow-wrap:anywhere;}
.cmp-ico{width:20px;height:20px;flex:none;color:var(--jade);}
.cmp-cover{margin-top:3px;font-size:12.5px;color:var(--muted);overflow-wrap:anywhere;}
.cmp-terms{font-weight:600;font-size:14.5px;overflow-wrap:anywhere;}
.check-line{display:flex;align-items:center;gap:8px;margin:8px 0 16px;font-size:13px;color:var(--ink-2);cursor:pointer;}
.check-line input{width:16px;height:16px;accent-color:var(--jade);margin:0;}
/* A target: a ring filling up, a tick where a steady pace would be by now. */
.cmp-target{display:flex;align-items:center;gap:14px;margin:4px 0;}
/* Pocket and Console size every svg as an icon; the ring is a figure. */
.mtr .cmp-target svg.cmp-ring.cmp-ring{width:72px;height:72px;flex:none;stroke:none;}
.cmp-ring-track,.cmp-ring-fill{fill:none;stroke-width:8;}
.cmp-ring-track{stroke:var(--line);}
.cmp-ring-fill{stroke:var(--jade);stroke-linecap:round;}
.cmp-target.is-reached .cmp-ring-fill{stroke:var(--boost);}
.cmp-ring-pace{stroke:var(--flag);stroke-width:2.5;stroke-linecap:round;}
.cmp-ring-pct{font:700 13px var(--sans);fill:var(--ink);stroke:none;}
.cmp-target-text{display:grid;gap:2px;min-width:0;font-size:13px;}
.cmp-target-done{font-weight:700;font-size:15px;color:var(--ink);font-variant-numeric:tabular-nums;}
.cmp-target-pace{color:var(--muted);font-weight:600;}
.cmp-target-pace.is-ahead{color:var(--jade);}
.cmp-target-pace.is-behind{color:var(--flag);}
/* The same, small, on the Now screen: one row per target running. */
.cmp-now-list{display:grid;gap:0;padding-top:6px;padding-bottom:6px;}
.cmp-target.is-small{gap:12px;padding:8px 0;margin:0;}
.cmp-target.is-small + .cmp-target.is-small{border-top:1px solid var(--line-2);}
.mtr .cmp-target.is-small svg.cmp-ring.cmp-ring{width:48px;height:48px;}
.cmp-target.is-small .cmp-ring-pct{font-size:15px;}
.cmp-target-title{font-weight:700;font-size:14px;color:var(--ink);overflow-wrap:anywhere;}
.cmp-target.is-small .cmp-target-done{font-size:13px;font-weight:600;color:var(--ink-2);}
.cmp-now .sec-head{display:flex;justify-content:space-between;align-items:baseline;gap:10px;}
/* The week: each rate boost a band over the hours it runs, a line at now. */
.cmp-week{margin-bottom:6px;}
.cmp-week-head{display:flex;align-items:center;gap:10px;margin-bottom:8px;}
.cmp-week-step{width:28px;height:28px;border-radius:50%;border:1px solid var(--line-hi);background:var(--card);color:var(--ink-2);
  font:600 16px/1 var(--sans);cursor:pointer;padding:0;}
.cmp-week-step:hover{color:var(--ink);border-color:var(--ink-2);}
.cmp-week-days{display:grid;grid-template-columns:repeat(7,1fr);font-size:11.5px;font-weight:600;color:var(--muted);text-align:center;}
.cmp-week-days .is-today{color:var(--ink);}
.cmp-week-lanes{position:relative;display:grid;gap:4px;margin-top:6px;padding:6px 0;border-radius:10px;
  background:repeating-linear-gradient(to right,var(--line-2) 0 1px,transparent 1px calc(100% / 7)),var(--raise);}
.cmp-week-lane{position:relative;height:16px;}
.cmp-week-band{position:absolute;top:0;bottom:0;border-radius:6px;min-width:4px;}
.cmp-week-none{font-size:12px;color:var(--muted);text-align:center;padding:2px 0;}
.lane-0{background:var(--boost);}
.lane-1{background:var(--jade);}
.lane-2{background:var(--flag);}
.cmp-week-now{position:absolute;top:0;bottom:0;width:2px;margin-left:-1px;background:var(--ink);border-radius:2px;}
.cmp-week-key{list-style:none;margin:8px 0 0;padding:0;display:grid;gap:4px;font-size:12.5px;}
.cmp-week-key li{display:flex;align-items:baseline;gap:8px;flex-wrap:wrap;min-width:0;}
.cmp-week-dot{width:9px;height:9px;border-radius:50%;flex:none;align-self:center;}
.cmp-week-name{font-weight:600;color:var(--ink);overflow-wrap:anywhere;}
.cmp-week-when{color:var(--muted);font-family:var(--mono);font-size:11.5px;}
.cmp-meta{display:flex;flex-wrap:wrap;gap:2px 12px;font-family:var(--mono);font-size:11.5px;color:var(--muted);}
.cmp-left{color:var(--jade);font-weight:600;}
.cmp-earned{font-family:var(--mono);font-size:13px;color:var(--ink);font-variant-numeric:tabular-nums;overflow-wrap:anywhere;}
.cmp-quiet{font-size:12px;color:var(--muted);}
.cmp-empty{display:grid;gap:8px;justify-items:start;}
.cmp-empty p{margin:0;color:var(--ink-2);}
.cmp-empty-title{font-weight:700;font-size:16px;color:var(--ink) !important;}
.cmp-manage{margin-top:6px;padding-top:14px;border-top:1px solid var(--line-2);display:grid;gap:16px;min-width:0;}
.cmp-actions{display:flex;flex-wrap:wrap;gap:8px;}
.cmp-block{display:grid;min-width:0;}
.cmp-row{display:flex;flex-wrap:wrap;align-items:center;gap:4px 12px;padding:10px 0;border-bottom:1px solid var(--line-2);min-width:0;}
.cmp-row:last-child{border-bottom:0;}
.cmp-row.is-off .cmp-check-label{color:var(--muted);}
.cmp-check{display:flex;align-items:center;gap:10px;flex:1 1 170px;min-width:0;cursor:pointer;}
.cmp-check input{width:18px;height:18px;flex:none;accent-color:var(--jade);}
.cmp-check-text{display:grid;min-width:0;}
.cmp-check-label{font-size:14px;font-weight:500;overflow-wrap:anywhere;}
.cmp-sub{font-size:12px;color:var(--muted);font-family:var(--mono);margin:2px 0 0;}
.cmp-note{font-size:11.5px;color:var(--amber);font-weight:600;}
.cmp-amt{font-family:var(--mono);font-size:13.5px;font-variant-numeric:tabular-nums;margin-left:auto;text-align:right;}
.cmp-foot{margin:0;font-size:12px;color:var(--muted);line-height:1.5;}
.cmp-edit{display:grid;gap:12px;}
.cmp-field{display:grid;gap:5px;font-size:12px;font-weight:600;color:var(--ink-2);}
.cmp-field input,.cmp-field select{font:inherit;font-weight:400;padding:9px 11px;border-radius:10px;border:1px solid var(--line-hi);
  background:var(--card);color:var(--ink);min-width:0;width:100%;box-sizing:border-box;}
.cmp-line{margin-top:14px;font-size:13px;color:var(--ink-2);display:flex;flex-wrap:wrap;gap:4px 8px;align-items:baseline;}
.cmp-line strong{font-family:var(--mono);font-weight:600;color:var(--jade);}

/* Printing: only the statement, black on white whatever the theme. The screen
   part of the Payments tab, the tabs, the footer, the notices and the running
   bar are hidden, and each payday is kept on one page. */
@media print{
  @page{margin:16mm;}
  /* Paper has one palette whatever the screen's theme, kept as tokens like
     every other colour here. */
  .mtr{--print-paper:#fff;--print-ink:#000;--print-rule:#888;}
  html,body{background:white !important;}
  .mtr{background:var(--print-paper) !important;padding:0 !important;min-height:0 !important;}
  .mtr, .mtr *{color:var(--print-ink) !important;background:transparent !important;
    box-shadow:none !important;border-color:var(--print-rule) !important;}
  .print-hide,.topbar,.foot,.toast,.runbar,.banner{display:none !important;}
  .print-sheet{display:block;font-size:11pt;line-height:1.4;font-family:var(--sans);}
  .print-sheet h1{font-size:17pt;margin:0 0 4pt;}
  .print-sheet p{margin:0 0 6pt;}
  .print-sheet table{width:100%;border-collapse:collapse;margin:6pt 0;}
  .print-sheet th,.print-sheet td{text-align:left;padding:2pt 6pt 2pt 0;vertical-align:top;
    font-size:10pt;}
  .print-sheet td:last-child,.sheet-totals td:not(:first-child){text-align:right;}
  .sheet-day{break-inside:avoid;page-break-inside:avoid;border-top:1px solid var(--print-rule);
    padding-top:6pt;margin-top:8pt;}
  .sheet-day h3{font-size:11pt;margin:0 0 2pt;break-after:avoid;page-break-after:avoid;}
}
`;
