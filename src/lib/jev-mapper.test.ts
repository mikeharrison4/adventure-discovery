import { trips } from "@/data/trips";
import { ACTIVITY_LABELS, ACTIVITY_TAGS, REGION_TAGS } from "@/lib/jev-mapper";

describe("jev-mapper", () => {
  it("maps every Jev activity to at least one tag and a label", () => {
    for (const [key, tags] of Object.entries(ACTIVITY_TAGS)) {
      expect(tags.length).toBeGreaterThan(0);
      expect(ACTIVITY_LABELS[key as keyof typeof ACTIVITY_LABELS]).toBeTruthy();
    }
  });

  it("makes every catalog trip reachable through some Jev activity and region", () => {
    const unreachable = trips.filter((trip) => {
      const byActivity = Object.values(ACTIVITY_TAGS).some((tags) =>
        trip.activities.some((activity) => tags.includes(activity)),
      );
      const byRegion = Object.values(REGION_TAGS).some((regions) => regions?.includes(trip.region));
      return !byActivity || !byRegion;
    });

    expect(unreachable.map((trip) => trip.id)).toEqual([]);
  });

  it("applies no region filter for 'unspecified'", () => {
    expect(REGION_TAGS.unspecified).toBeNull();
  });
});
