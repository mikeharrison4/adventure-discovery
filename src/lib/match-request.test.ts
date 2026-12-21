import type { JevClassification } from "@/lib/jev";
import { MAX_QUERY_LENGTH, parseMatchRequest } from "@/lib/match-request";

const classification: JevClassification = {
  activity: {
    key: "hiking",
    confidence: 0.9,
    candidates: [
      { key: "hiking", probability: 0.9 },
      { key: "cycling", probability: 0.05 },
    ],
  },
  region: null,
  level: 3,
  hardConstraint: 0.2,
};

describe("parseMatchRequest", () => {
  it("accepts a fresh search and trims the query", () => {
    expect(parseMatchRequest({ query: "  kayaking in Europe  ", filterByCalendar: true })).toEqual({
      kind: "search",
      query: "kayaking in Europe",
      filterByCalendar: true,
    });
  });

  it("accepts a re-match with a classification and an activity pick", () => {
    expect(parseMatchRequest({ classification, activity: "cycling", filterByCalendar: false })).toEqual({
      kind: "rematch",
      classification,
      activity: "cycling",
      filterByCalendar: false,
    });
  });

  it("accepts a re-match with no pick and a fully empty classification", () => {
    const empty = { activity: null, region: null, level: null, hardConstraint: null };
    expect(parseMatchRequest({ classification: empty, filterByCalendar: false })).toEqual({
      kind: "rematch",
      classification: empty,
      activity: undefined,
      filterByCalendar: false,
    });
  });

  it("strips unknown fields everywhere", () => {
    const parsed = parseMatchRequest({
      classification: {
        ...classification,
        extra: "x",
        activity: { ...classification.activity, extra: "x", candidates: [{ key: "hiking", probability: 1, extra: "x" }] },
      },
      filterByCalendar: false,
      isAdmin: true,
    });

    expect(JSON.stringify(parsed)).not.toContain("extra");
    expect(JSON.stringify(parsed)).not.toContain("isAdmin");
  });

  it.each([
    ["a non-object body", "hello"],
    ["an array body", []],
    ["null", null],
    ["a missing calendar flag", { query: "x" }],
    ["a non-boolean calendar flag", { query: "x", filterByCalendar: "yes" }],
    ["a non-string query", { query: 5, filterByCalendar: false }],
    ["an empty query", { query: "   ", filterByCalendar: false }],
    ["an over-long query", { query: "a".repeat(MAX_QUERY_LENGTH + 1), filterByCalendar: false }],
    ["a missing classification", { filterByCalendar: false }],
    ["an unknown activity pick", { classification, activity: "skydiving", filterByCalendar: false }],
    ["an inherited-property activity pick", { classification, activity: "constructor", filterByCalendar: false }],
    ["an unknown activity key", { classification: { ...classification, activity: { ...classification.activity, key: "mars" } }, filterByCalendar: false }],
    ["a confidence above 1", { classification: { ...classification, activity: { ...classification.activity, confidence: 1.5 } }, filterByCalendar: false }],
    ["a NaN probability", { classification: { ...classification, activity: { ...classification.activity, candidates: [{ key: "hiking", probability: NaN }] } }, filterByCalendar: false }],
    ["too many candidates", { classification: { ...classification, activity: { ...classification.activity, candidates: Array(7).fill({ key: "hiking", probability: 0.1 }) } }, filterByCalendar: false }],
    ["a region key from the activity list", { classification: { ...classification, region: { key: "hiking", confidence: 0.9, candidates: [] } }, filterByCalendar: false }],
    ["a level of 8", { classification: { ...classification, level: 8 }, filterByCalendar: false }],
    ["a fractional level", { classification: { ...classification, level: 2.5 }, filterByCalendar: false }],
    ["a missing level", { classification: { activity: null, region: null, hardConstraint: null }, filterByCalendar: false }],
    ["a hard constraint above 1", { classification: { ...classification, hardConstraint: 2 }, filterByCalendar: false }],
  ])("rejects %s", (_name, body) => {
    expect(parseMatchRequest(body)).toBeNull();
  });
});
