import { describe, it, expect } from "vitest";
import { gapWords, latestTag, summaryLine } from "../src/ui/payments/checkWords.js";

const check = (their, meter, at, id = "c") => ({ id, theirCents: their, meterCents: meter, at, currency: "USD", paydays: ["2026-11-04"], kind: "arrived" });

describe("check words", () => {
  it("tags a company by its latest check", () => {
    expect(latestTag([])).toEqual({ text: "Never checked", cls: "chk-none" });
    expect(latestTag([check(100, 100, 1), check(55_00, 100_00, 2)])).toEqual({ text: "$45.00 short", cls: "chk-short" });
    expect(latestTag([check(120_00, 100_00, 2)])).toEqual({ text: "$20.00 over", cls: "chk-over" });
    expect(latestTag([check(5, 5, 2)])).toEqual({ text: "Matched", cls: "chk-ok" });
  });
  it("summarises in one line, or says nothing", () => {
    expect(summaryLine([])).toBeNull();
    const line = summaryLine([check(5, 5, Date.UTC(2026, 11, 16, 12), "a"), check(1, 5, 1, "b")]);
    expect(line).toMatch(/^Last check .* · matched · 2 checks, 1 matched$/);
  });
  it("words a gap", () => {
    expect(gapWords(0, "USD").text).toBe("Matched");
    expect(gapWords(-1000, "USD")).toEqual({ text: "$10.00 short", cls: "chk-short" });
  });
});
