import { formatRange } from "@/lib/dates";

describe("formatRange", () => {
  it("collapses a range within one month", () => {
    expect(formatRange("2027-06-05", "2027-06-12")).toBe("5–12 Jun");
  });

  it("shows both months when the range crosses a month", () => {
    expect(formatRange("2027-08-28", "2027-09-02")).toBe("28 Aug – 2 Sep");
  });

  it("handles a range that crosses the new year", () => {
    expect(formatRange("2027-12-28", "2028-01-03")).toBe("28 Dec – 3 Jan");
  });
});
