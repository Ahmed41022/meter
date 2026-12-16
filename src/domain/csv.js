/**
 * The ledger as a spreadsheet.
 *
 * The JSON backup exists so the app can read itself back. This exists so
 * something else can read it: a tax return, a spreadsheet, an accountant. Those
 * readers want one row per thing you were paid for, not a nested document.
 *
 * Money that no clock measured sits in the same table as timed work, because
 * on this ledger it is more than half the income and a file that quietly
 * omitted it would understate a year by half. The `Kind` column is what tells
 * them apart, and a piece-rate row simply has no hours.
 *
 * Nothing here reads the clock — `now` is passed in, so an open session exports
 * as what it has run so far rather than as an error.
 */
import { elapsedMs } from "./time.js";
import { taskLabel } from "./tasks.js";
import { formatShortDuration } from "./money.js";
import { isBilled, overLimitMs, sessionCents } from "./sessions.js";
import { pricer } from "./terms.js";
import { liveCampaigns } from "./campaigns.js";
import { isCancelled, payStateOf, tasksOf } from "./earnings.js";
import { companyOf, isOffClock } from "./projects.js";

const HOUR = 3_600_000;

export const CSV_COLUMNS = [
  "Date", "Project", "Company", "Task", "Kind", "Status",
  "Started", "Ended", "Hours", "Rate", "Currency", "Amount", "Recorded by", "Note",
];

const pad = (n) => String(n).padStart(2, "0");

/** The LOCAL calendar date. Formatting via UTC would move every row east of
 *  Greenwich back a day, and a tax year is decided by the date in the column. */
const isoDate = (t) => {
  const d = new Date(t);
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
};
const isoTime = (t) => {
  const d = new Date(t);
  return `${pad(d.getHours())}:${pad(d.getMinutes())}`;
};

/**
 * Every field is quoted, always.
 *
 * Project names here contain commas, quotes and non-breaking spaces, and a
 * reader that guesses wrong shifts every later column by one. Quoting
 * unconditionally costs a few bytes and removes the guess. A quote inside a
 * field is doubled, which is what the format says and what every spreadsheet
 * expects.
 */
const cell = (v) => `"${String(v ?? "").replace(/"/g, '""')}"`;

/**
 * Text a spreadsheet would run as a formula, made inert.
 *
 * Quoting does not stop it. Excel, Sheets and LibreOffice read a cell that
 * starts with =, +, - or @ as a formula, and a leading tab or carriage return
 * is a known way to slip one past a check: a task named
 * =HYPERLINK("http://example.com","click") became a live link, and one named
 * "-pair-review" showed #NAME?. A leading apostrophe is what all of them read
 * as "this is text".
 *
 * Never in Hours, Rate or Amount. Those hold numbers, and a number can rightly
 * start with a minus — a clawback is "-25.00" — which an apostrophe would turn
 * into text in the one column everybody sums.
 */
const FORMULA = /^[=+\-@\t\r]/;
const NUMERIC = new Set(["Hours", "Rate", "Amount"].map((name) => CSV_COLUMNS.indexOf(name)));
const inert = (v) => {
  const text = String(v ?? "");
  return FORMULA.test(text) ? `'${text}` : text;
};
/**
 * One encoded line. `numeric` is the set of column positions that hold numbers
 * and so skip the formula guard. Exported so every CSV the app makes shares
 * this quoting and this guard rather than growing its own.
 */
export const csvRow = (values, numeric = new Set()) =>
  values.map((v, i) => cell(numeric.has(i) ? v : inert(v))).join(",");
const row = (values) => csvRow(values, NUMERIC);

/** Hours to three places: a six-minute task is 0.100, and rounding it to two
 *  would make a column of short tasks add up visibly wrong. */
const hours = (ms) => (ms / HOUR).toFixed(3);
const amount = (cents) => (cents / 100).toFixed(2);

/**
 * One row per session and one per earning, newest last, so the file reads as a
 * history rather than a leaderboard.
 *
 * Deleted records are left out: they were removed on purpose, and a backup
 * already holds them if they are ever wanted back.
 */
/** The task column for an earning: the one it names, the number it covers, or
 *  blank where it is money no single task can be pointed at. */
const taskColumn = (project, earning) => {
  const tasks = tasksOf(earning);
  if (!project || tasks.length === 0) return "";
  return tasks.length === 1 ? taskLabel(project, tasks[0]) : `${tasks.length} tasks`;
};

export const toCsv = (state, now) => {
  const projects = state?.projects ?? [];
  const byId = Object.fromEntries(projects.map((p) => [p.id, p]));
  const rows = [];
  const price = pricer(projects, (state?.sessions ?? []).filter((s) => !s.deletedAt), liveCampaigns(state));

  for (const s of state?.sessions ?? []) {
    if (s.deletedAt) continue;
    const project = byId[s.projectId];
    const ms = elapsedMs(s, now);
    const rate = price(s);
    // Time over a task's limit is paid at a share of the rate, so this row's
    // amount is less than its hours times its rate, and the note says why.
    const over = overLimitMs(s, -Infinity, Infinity, now, price);
    const share = over > 0 ? price.limit(s).factor : null;
    const segments = s.segments ?? [];
    const startedAt = segments.length ? segments[0].startedAt : s.createdAt;
    const endedAt = s.closedAt ?? (segments.length ? segments[segments.length - 1].endedAt : null);
    const off = isOffClock(project);
    rows.push({
      at: startedAt,
      values: [
        isoDate(startedAt),
        project?.name ?? "",
        companyOf(project) ?? "",
        project ? taskLabel(project, s.taskId) : "",
        off ? "Off the clock" : isBilled(s) ? "Billed" : "Idle",
        payStateOf(s),
        isoTime(startedAt),
        endedAt === null ? "" : isoTime(endedAt),
        hours(ms),
        rate ?? "",
        s.currency ?? "",
        // Idle time is not income, nor is time off the clock, nor work that
        // was rejected. All three carry their hours so the file still
        // accounts for the day, and a zero in the money column so no total
        // built from it can ever include money that was never billable or
        // never arrived. Off the clock zeroes even when the sessions carry a
        // rate, as they do on a project that was moved off the clock after
        // it had one: no screen counts that money, so neither may this file.
        // The Kind column says which of the first two a row is; the Status
        // column marks the third.
        !off && isBilled(s) && !isCancelled(s)
          ? amount(sessionCents(s, -Infinity, Infinity, now, price))
          : "0.00",
        s.manual ? "typed in" : "timed",
        over > 0 ? `${formatShortDuration(over)} over the task's limit, at ${Math.round(share * 100)}%` : "",
      ],
    });
  }

  for (const e of state?.earnings ?? []) {
    if (e.deletedAt) continue;
    const project = byId[e.projectId];
    // Money filed on a project that has since moved off the clock. Every
    // screen leaves it out, because off the clock cannot earn, so here it
    // keeps its row and loses its amount, exactly as that project's time does.
    const off = isOffClock(project);
    rows.push({
      at: e.at,
      values: [
        isoDate(e.at),
        project?.name ?? "",
        companyOf(project) ?? "",
        // One reward can cover a whole batch, and naming fifty tasks in a
        // spreadsheet cell helps nobody — the count is the fact a reader of
        // this file can act on.
        taskColumn(project, e),
        off ? "Off the clock"
          : e.kind === "bonus" ? "Bonus" : e.kind === "adjust" ? "Adjustment" : "Per item",
        payStateOf(e),
        "", "",
        // No hours, and deliberately blank rather than 0.000: this money took
        // time that was never recorded against it, and a zero would invite an
        // hourly rate to be computed from it.
        "",
        // Units, where the money covers a countable number of accepted items —
        // "6 x $500" is the fact and "$3,000" only its consequence.
        e.units ? amount(Math.round(e.cents / e.units)) : "",
        e.currency ?? "",
        off ? "0.00" : amount(e.cents),
        "typed in",
        e.units ? `${e.units} items${e.note ? ` · ${e.note}` : ""}` : (e.note ?? ""),
      ],
    });
  }

  rows.sort((a, b) => a.at - b.at);
  return [row(CSV_COLUMNS), ...rows.map((r) => row(r.values))].join("\n") + "\n";
};
