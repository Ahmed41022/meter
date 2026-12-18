import { formatMoney } from "../../domain/money.js";
import { STATUS_WORD } from "../../domain/paymentsCsv.js";

export { STATUS_WORD };

/** How much more or less than expected came, in words: "$1.00 more",
 *  "$2.00 less". Nothing for a payment that is not closed, which has no
 *  difference yet, and "as expected" for a closed one that matched. */
export const differenceWords = (cents, currency) => {
  if (cents === null || cents === undefined) return "";
  if (cents === 0) return "as expected";
  return `${formatMoney(Math.abs(cents), currency)} ${cents > 0 ? "more" : "less"}`;
};

/** What a row's big figure is: the amount still to come for a payday that has
 *  not happened, otherwise what came. A partly paid payment whose money is on
 *  the days it came is, on its own row, only the rest still owed. */
export const shownCents = (row) => (row.status === "coming"
  || (row.status === "partial" && row.earlierCents > 0 && row.receivedCents === 0)
  ? row.expectedCents : row.receivedCents + row.paidLinesCents);

/** "$50.00 came on Wed 11 November", for a payment whose earlier money is on
 *  rows of its own; nothing for one without. `day` prints a date. */
export const earlierWords = (row, day) => (row.earlierCents > 0
  ? `${formatMoney(row.earlierCents, row.currency)} came on ${row.earlierOn.map(day).join(", ")}` : "");

/** "November 2026" from a "2026-11" month key, with no time zone to shift it. */
export const monthName = (month) =>
  new Date(`${month}-01T00:00:00Z`).toLocaleDateString(undefined, {
    month: "long", year: "numeric", timeZone: "UTC",
  });

/** A row's figures as the history shows them: lines paid one by one came as
 *  listed, so they are in both the expected and the received, as in the totals. */
export const figuresOf = (row) => ({
  expected: row.expectedCents + row.paidLinesCents,
  received: row.receivedCents + row.paidLinesCents,
});
