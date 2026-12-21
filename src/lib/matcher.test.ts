import { busyBlocks } from "@/data/calendar";
import { trips, type MbaTrip } from "@/data/trips";
import type { JevClassification } from "@/lib/jev";
import {
  ACTIVITY_CONFIDENCE_MIN,
  HARD_CONSTRAINT_MIN,
  matchTrips,
  REGION_CONFIDENCE_MIN,
  type MatchInput,
} from "@/lib/matcher";

type Activity = NonNullable<JevClassification["activity"]>;
type Region = NonNullable<JevClassification["region"]>;

const activity = (key: Activity["key"], confidence = 0.9): Activity => ({
  key,
  confidence,
  candidates: [{ key, probability: confidence }],
});
const region = (key: Region["key"], confidence = 0.9): Region => ({
  key,
  confidence,
  candidates: [{ key, probability: confidence }],
});

const classify = (overrides: Partial<JevClassification> = {}): JevClassification => ({
  activity: activity("water_sports"),
  region: region("europe"),
  level: 2,
  hardConstraint: null,
  ...overrides,
});

const run = (overrides: Partial<JevClassification> = {}, rest: Partial<MatchInput> = {}) =>
  matchTrips({ classification: classify(overrides), filterByCalendar: false, ...rest });

function results(result: ReturnType<typeof matchTrips>) {
  if (result.mode !== "results") throw new Error("expected results, got clarify");
  return result;
}

const ids = (items: { trip: { id: number } }[]) => items.map((item) => item.trip.id);

describe("starter chip scenarios", () => {
  it("chip 1: relaxed Europe kayaking with a fear of heights excludes exposed trips", () => {
    const result = results(run({ hardConstraint: 0.9 }));

    expect(ids(result.matches)).toEqual([1, 2]);
    expect(result.notices).toEqual(["✓ Filtered out steep/exposed routes"]);
    expect(result.specialistRecommended).toBe(false);
    expect(result.nearMisses).toEqual([]);
    for (const match of result.matches) expect(match.pills).toContain("✓ Low exposure (height-friendly)");
    expect(result.matches[0].pills).toContain("✓ Level 3 Moderate (one level harder)");
    expect(result.matches[1].pills).toContain("✓ Level 2 Easy-Moderate match");
  });

  it("chip 2: challenging Europe hiking returns levels 4 to 6", () => {
    const result = results(run({ activity: activity("hiking"), level: 5 }));
    expect(ids(result.matches)).toEqual([5, 6, 7]);
    expect(result.notices).toEqual([]);
  });

  it("chip 3: low activity confidence asks the user to pick, then re-matches on the pick", () => {
    const vague = classify({
      activity: {
        key: "hiking",
        confidence: 0.4,
        candidates: [
          { key: "hiking", probability: 0.4 },
          { key: "cycling", probability: 0.35 },
        ],
      },
    });

    const clarify = matchTrips({ classification: vague, filterByCalendar: false });
    expect(clarify).toMatchObject({ mode: "clarify", candidates: ["hiking", "cycling"] });

    const picked = results(matchTrips({ classification: vague, filterByCalendar: false, activity: "cycling" }));
    expect(ids(picked.matches)).toEqual([11]);
  });

  it("chip 4: beginner winter returns the snowshoeing trips", () => {
    const result = results(run({ activity: activity("winter_snow"), level: 1 }));
    expect(ids(result.matches)).toEqual([9, 10]);
  });
});

describe("guardrail and recovery", () => {
  it("recommends a specialist when the guardrail leaves no safe trips, and still offers near-misses", () => {
    const result = results(
      run({ activity: activity("hiking"), region: region("worldwide"), level: 4, hardConstraint: 0.9 }),
    );

    expect(result.matches).toEqual([]);
    expect(result.specialistRecommended).toBe(true);
    expect(ids(result.nearMisses)).toEqual([6, 7]);
    expect(result.nearMisses[0].differs).toBe("In Europe, outside the region you asked for");
    expect(result.nearMisses.every((miss) => !miss.trip.safetyNotes.hasHighExposure)).toBe(true);
  });

  it("does not recommend a specialist for zero matches without a hard constraint", () => {
    const result = results(run({ activity: activity("cycling"), region: region("worldwide") }));
    expect(result.matches).toEqual([]);
    expect(result.specialistRecommended).toBe(false);
  });

  it("returns the first near-miss with a calendar label when every departure clashes", () => {
    const uk = { activity: activity("water_sports"), region: region("uk_ireland"), level: 3 as const };

    expect(ids(results(run(uk)).matches)).toEqual([4]);

    const result = results(run(uk, { filterByCalendar: true }));
    expect(result.matches).toEqual([]);
    expect(result.nearMisses[0]).toMatchObject({ differs: "Departs outside your free dates" });
    expect(result.nearMisses[0].trip.id).toBe(4);
    expect(result.nearMisses).toHaveLength(3);
    expect(result.nearMisses[1].differs).toBe("In Europe rather than UK & Ireland");
  });

  it("labels a level near-miss and never relaxes activity", () => {
    const result = results(run({ activity: activity("cycling"), region: region("europe"), level: 5 }));
    expect(ids(result.nearMisses)).toEqual([11]);
    expect(result.nearMisses[0].differs).toBe("Level 3 is two levels easier than you described");
  });
});

describe("activity and region pills", () => {
  it("names the matched activity and region ahead of the level pill", () => {
    const result = results(run());

    expect(result.matches[0].pills).toEqual(["✓ Kayaking", "✓ Europe", "✓ Level 3 Moderate (one level harder)"]);
    expect(results(run({ region: region("uk_ireland"), level: 3 })).matches[0].pills).toEqual([
      "✓ Kayaking",
      "✓ UK & Ireland",
      "✓ Level 3 Moderate match",
    ]);
  });

  it("shows one pill per matched tag and none for tags that weren't searched", () => {
    const pills = results(run({ region: region("europe"), level: 3 })).matches.find((m) => m.trip.id === 12)?.pills;

    expect(pills).toContain("✓ Rafting");
    expect(pills).not.toContain("✓ Canyoning");
    expect(pills).not.toContain("✓ Hiking");

    const hiking = results(run({ activity: activity("hiking"), level: 3 })).matches.find((m) => m.trip.id === 12);
    expect(hiking?.pills).toContain("✓ Hiking");
    expect(hiking?.pills).not.toContain("✓ Rafting");
  });

  it("leaves out the region pill when no region filter was applied", () => {
    const unspecified = results(run({ region: region("unspecified") }));
    const lowConfidence = results(run({ region: region("europe", 0.59) }));

    for (const { pills } of [...unspecified.matches, ...lowConfidence.matches]) {
      expect(pills.some((pill) => /Europe|UK & Ireland|Asia|Africa|America|Oceania/.test(pill))).toBe(false);
      expect(pills[0]).toMatch(/^✓ (Kayaking|Rafting)$/);
    }
  });

  it("keeps the activity pill but drops the region pill on a region near-miss", () => {
    const result = results(
      run({ activity: activity("hiking"), region: region("worldwide"), level: 4, hardConstraint: 0.9 }),
    );

    expect(ids(result.nearMisses)).toEqual([6, 7]);
    for (const miss of result.nearMisses) {
      expect(miss.pills).toContain("✓ Hiking");
      expect(miss.pills).not.toContain("✓ Europe");
    }
  });
});

describe("calendar", () => {
  it("shows the first free departure in the pills", () => {
    const result = results(run({}, { filterByCalendar: true }));
    expect(ids(result.matches)).toEqual([1, 2, 3, 12]);
    expect(result.matches[0].pills).toContain("✓ Fits your free dates (5–12 Jun)");
    expect(result.matches[1].pills).toContain("✓ Fits your free dates (21–27 Aug)");
  });

  it("treats a departure ending on a busy block's start date as a clash, and the day before as free", () => {
    const base = trips[0];
    const withDeparture = (startDate: string, endDate: string): MbaTrip => ({
      ...base,
      departures: [{ startDate, endDate, priceGbp: 1 }],
    });
    const check = (trip: MbaTrip) =>
      results(matchTrips({ classification: classify(), filterByCalendar: true }, { trips: [trip], busyBlocks }));

    expect(check(withDeparture("2027-07-05", "2027-07-10")).matches).toEqual([]);
    expect(ids(check(withDeparture("2027-07-04", "2027-07-09")).matches)).toEqual([1]);
    expect(ids(check(withDeparture("2027-07-18", "2027-07-25")).nearMisses)).toEqual([1]);
  });

  it("formats a range that crosses months", () => {
    const trip: MbaTrip = { ...trips[0], departures: [{ startDate: "2027-08-28", endDate: "2027-09-02", priceGbp: 1 }] };
    const result = results(
      matchTrips({ classification: classify(), filterByCalendar: true }, { trips: [trip], busyBlocks: [] }),
    );
    expect(result.matches[0].pills).toContain("✓ Fits your free dates (28 Aug – 2 Sep)");
  });
});

describe("thresholds", () => {
  it("passes activity confidence at the threshold and clarifies just below", () => {
    expect(run({ activity: activity("hiking", ACTIVITY_CONFIDENCE_MIN) }).mode).toBe("results");
    expect(run({ activity: activity("hiking", 0.64) }).mode).toBe("clarify");
  });

  it("offers every activity when Jev gave no usable candidates", () => {
    const result = run({ activity: null });
    expect(result).toMatchObject({ mode: "clarify" });
    expect(result.mode === "clarify" && result.candidates).toHaveLength(6);
  });

  it("applies the safety guardrail at 0.70 but not at 0.69", () => {
    expect(results(run({ hardConstraint: HARD_CONSTRAINT_MIN })).notices).toHaveLength(1);

    const below = results(run({ hardConstraint: 0.69 }));
    expect(below.notices).toEqual([]);
    expect(ids(below.matches)).toEqual([1, 2, 3, 12]);
  });

  it("applies the region at confidence 0.60 and ignores it at 0.59", () => {
    const uk = (confidence: number) =>
      results(run({ activity: activity("hiking"), region: region("uk_ireland", confidence), level: null }));

    expect(ids(uk(REGION_CONFIDENCE_MIN).matches)).toEqual([8]);
    expect(ids(uk(0.59).matches)).toEqual([5, 6, 7, 8, 12, 14]);
  });

  it("skips the level filter when level is null and the region filter when unspecified", () => {
    const result = results(run({ activity: activity("hiking"), region: region("unspecified"), level: null }));
    expect(ids(result.matches)).toEqual([5, 6, 7, 8, 12, 14]);
  });
});
