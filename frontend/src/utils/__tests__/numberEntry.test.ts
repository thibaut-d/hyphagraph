import { expect, it } from "vitest";

import { readNumber, showNumber, writeNumber } from "../numberEntry";

it.each([
  ["2,5", "fr", 2.5], ["2.5", "fr", 2.5], ["2,5", "en", 2.5], ["0,125", "en", 0.125], ["1,234", "fr", 1.234],
  [" −0,32 ", "fr", -0.32], [",5", "fr", 0.5], ["12", "en", 12], ["", "fr", null],
])("reads %s in %s", (text, language, value) => {
  expect(readNumber(text, language)).toEqual({ value });
});

it.each([
  ["2,5,1", {}, "unreadable"], ["12 5", {}, "unreadable"], ["1e3", {}, "unreadable"], ["4 (1)", {}, "unreadable"],
  ["1,234", {}, "ambiguous"], ["12.5", { whole: true }, "whole"], ["-1", { min: 0 }, "range"], ["0", { min: 1 }, "range"],
])("refuses %s rather than guessing", (text, limits, problem) => {
  expect(readNumber(text, "en", limits)).toEqual({ value: null, problem });
});

it("writes back what it reads", () => {
  for (const value of [2.5, -0.32, 1234.5, 0, 1e-7]) {
    for (const language of ["fr", "en"]) expect(readNumber(writeNumber(value, language), language).value).toBe(value);
  }
});

it("never shows a negative zero", () => {
  expect([showNumber(-0.001, "fr"), showNumber(-0.324, "fr")]).toEqual(["0,00", "\u22120,32"]);
});
