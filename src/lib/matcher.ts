// Pure and deterministic: no network, no env, no LLM. Turns a Jev classification into trips.
import { busyBlocks, type BusyBlock } from "@/data/calendar";
import { LEVEL_LABELS, trips, type DepartureDate, type MbaRegion, type MbaTrip } from "@/data/trips";
import { formatRange } from "@/lib/dates";
import type { JevActivity, JevClassification, MbaLevel } from "@/lib/jev";
import { ACTIVITY_TAGS, REGION_TAGS } from "@/lib/jev-mapper";

export const ACTIVITY_CONFIDENCE_MIN = 0.65;
export const REGION_CONFIDENCE_MIN = 0.6;
export const HARD_CONSTRAINT_MIN = 0.7;
export const LEVEL_TOLERANCE = 1;
export const MAX_NEAR_MISSES = 3;
/** In clarify mode, a region named at least this confidently still shows its trips. */
export const REGION_CLARIFY_MIN = 0.8;

export interface MatchInput {
  classification: JevClassification;
  filterByCalendar: boolean;
  /** The user's one-click pick from the clarify step. Skips the confidence gate. */
  activity?: JevActivity;
}

export interface MatchData {
  trips: MbaTrip[];
  busyBlocks: BusyBlock[];
}

export interface TripMatch {
  trip: MbaTrip;
  pills: string[];
  freeDepartures: DepartureDate[];
}

export interface NearMiss extends TripMatch {
  /** What differs from what the user asked for. */
  differs: string;
}

export type MatchResult =
  | {
      mode: "clarify";
      classification: JevClassification;
      candidates: JevActivity[];
      /** Trips for a confidently named region (and the level/safety/calendar rules), shown while the user narrows down. */
      matches: TripMatch[];
      notices: string[];
    }
  | {
      mode: "results";
      matches: TripMatch[];
      nearMisses: NearMiss[];
      notices: string[];
      specialistRecommended: boolean;
    };

interface Criteria {
  /** `null` means the activity isn't known yet (clarify mode), so there's no activity filter. */
  tags: string[] | null;
  regions: MbaRegion[] | null;
  level: MbaLevel | null;
  avoidExposure: boolean;
  calendar: boolean;
}

type Relaxation = "calendar" | "level" | "region";

const ALL_ACTIVITIES = Object.keys(ACTIVITY_TAGS) as JevActivity[];
const NUMBER_WORDS = ["zero", "one", "two"];

// ISO dates compare correctly as strings. Inclusive on both ends.
const clashes = ({ startDate, endDate }: DepartureDate, blocks: BusyBlock[]) =>
  blocks.some((block) => startDate <= block.endDate && endDate >= block.startDate);

/** Trips passing every rule, except the one named in `relax`, which is loosened. */
function select(data: MatchData, c: Criteria, relax?: Relaxation) {
  return data.trips.flatMap((trip) => {
    if (c.avoidExposure && trip.safetyNotes.hasHighExposure) return [];
    if (c.tags && !trip.activities.some((activity) => c.tags?.includes(activity))) return [];
    if (relax !== "region" && c.regions && !c.regions.includes(trip.region)) return [];

    const tolerance = relax === "level" ? LEVEL_TOLERANCE + 1 : LEVEL_TOLERANCE;
    if (c.level !== null && Math.abs(trip.level - c.level) > tolerance) return [];

    const freeDepartures = trip.departures.filter((d) => !clashes(d, data.busyBlocks));
    if (c.calendar && relax !== "calendar" && freeDepartures.length === 0) return [];

    return [{ trip, freeDepartures }];
  });
}

function buildPills(trip: MbaTrip, freeDepartures: DepartureDate[], c: Criteria, relax?: Relaxation) {
  // The activity is never relaxed, so it always applies. The region only when it was actually used and not relaxed.
  const pills = (c.tags ? trip.activities.filter((activity) => c.tags?.includes(activity)) : []).map(
    (activity) => `✓ ${activity}`,
  );
  if (c.regions && relax !== "region") pills.push(`✓ ${trip.region}`);
  const levelName = `Level ${trip.level} ${LEVEL_LABELS[trip.level]}`;

  if (c.level !== null && Math.abs(trip.level - c.level) <= LEVEL_TOLERANCE) {
    const gap = trip.level - c.level;
    pills.push(
      gap === 0 ? `✓ ${levelName} match` : `✓ ${levelName} (one level ${gap > 0 ? "harder" : "easier"})`,
    );
  }
  if (c.avoidExposure) pills.push("✓ Low exposure (height-friendly)");
  if (c.calendar && relax !== "calendar" && freeDepartures.length > 0) {
    const { startDate, endDate } = freeDepartures[0];
    pills.push(`✓ Fits your free dates (${formatRange(startDate, endDate)})`);
  }
  return pills;
}

function describeDifference(trip: MbaTrip, c: Criteria, relax: Relaxation) {
  if (relax === "calendar") return "Departs outside your free dates";
  if (relax === "level") {
    const gap = trip.level - (c.level as MbaLevel);
    return `Level ${trip.level} is ${NUMBER_WORDS[Math.abs(gap)]} levels ${gap > 0 ? "harder" : "easier"} than you described`;
  }
  const asked = c.regions as MbaRegion[];
  return asked.length === 1
    ? `In ${trip.region} rather than ${asked[0]}`
    : `In ${trip.region}, outside the region you asked for`;
}

// Relax one rule at a time, cheapest first. Activity and the safety guardrail are never relaxed.
function findNearMisses(data: MatchData, c: Criteria): NearMiss[] {
  const relaxations: Relaxation[] = [];
  if (c.calendar) relaxations.push("calendar");
  if (c.level !== null) relaxations.push("level");
  if (c.regions) relaxations.push("region");

  const found = new Map<number, NearMiss>();
  for (const relax of relaxations) {
    for (const { trip, freeDepartures } of select(data, c, relax)) {
      if (found.has(trip.id)) continue;
      found.set(trip.id, {
        trip,
        freeDepartures,
        pills: buildPills(trip, freeDepartures, c, relax),
        differs: describeDifference(trip, c, relax),
      });
    }
  }
  return [...found.values()].slice(0, MAX_NEAR_MISSES);
}

export function matchTrips(
  { classification, filterByCalendar, activity }: MatchInput,
  data: MatchData = { trips, busyBlocks },
): MatchResult {
  const { region, level, hardConstraint } = classification;
  const base: Criteria = {
    tags: null,
    regions: region && region.confidence >= REGION_CONFIDENCE_MIN ? REGION_TAGS[region.key] : null,
    level,
    avoidExposure: hardConstraint !== null && hardConstraint >= HARD_CONSTRAINT_MIN,
    calendar: filterByCalendar,
  };
  const notices = base.avoidExposure ? ["✓ Filtered out steep/exposed routes"] : [];
  const toMatches = (c: Criteria) =>
    select(data, c).map(({ trip, freeDepartures }) => ({
      trip,
      freeDepartures,
      pills: buildPills(trip, freeDepartures, c),
    }));

  let chosen = activity;

  if (!chosen) {
    const detected = classification.activity;
    if (!detected || detected.confidence < ACTIVITY_CONFIDENCE_MIN) {
      const top = detected?.candidates.map((candidate) => candidate.key) ?? [];
      // The activity is unknown, but a confidently named region can still show relevant trips
      // (with the same level, safety and calendar rules) while the user narrows down.
      const regional = region && base.regions && region.confidence >= REGION_CLARIFY_MIN ? toMatches(base) : [];
      return {
        mode: "clarify",
        classification,
        candidates: top.length >= 2 ? top : ALL_ACTIVITIES,
        matches: regional,
        notices: regional.length > 0 ? notices : [],
      };
    }
    chosen = detected.key;
  }

  const criteria: Criteria = { ...base, tags: ACTIVITY_TAGS[chosen] };
  const matches = toMatches(criteria);

  return {
    mode: "results",
    matches,
    nearMisses: matches.length === 0 ? findNearMisses(data, criteria) : [],
    notices,
    specialistRecommended: criteria.avoidExposure && matches.length === 0,
  };
}
