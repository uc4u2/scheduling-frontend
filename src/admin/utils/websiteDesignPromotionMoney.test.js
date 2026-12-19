import { formatMinorUnitsForInput, parseCurrencyInputToMinor, parseMaximumRedemptions } from "./websiteDesignPromotionMoney";

describe("Website Design promotion money helpers", () => {
  it.each([[20000, "200.00"], [1999, "19.99"], [50, "0.50"]])("hydrates %s minor units as %s", (minor, expected) => {
    expect(formatMinorUnitsForInput(minor)).toBe(expected);
  });

  it.each([["200.00", 20000], ["19.99", 1999], ["0.50", 50]])("converts %s to the exact minor unit amount", (input, expected) => {
    expect(parseCurrencyInputToMinor(input)).toEqual({ value: expected, error: "" });
  });

  it.each(["", "-1", "19.999", "one hundred"])('rejects invalid amount "%s"', (input) => {
    expect(parseCurrencyInputToMinor(input).value).toBeNull();
  });

  it("treats only a blank redemption limit as unlimited", () => {
    expect(parseMaximumRedemptions("")).toEqual({ value: null, error: "" });
    expect(parseMaximumRedemptions("25")).toEqual({ value: 25, error: "" });
    expect(parseMaximumRedemptions("0").value).toBeNull();
  });
});
