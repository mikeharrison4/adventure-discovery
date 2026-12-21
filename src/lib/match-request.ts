import type { JevActivity, JevClassification, JevRegion, MbaLevel } from "@/lib/jev";
import { ACTIVITY_TAGS, REGION_TAGS } from "@/lib/jev-mapper";

export const MAX_QUERY_LENGTH = 300;
export const MAX_BODY_LENGTH = 20_000;

export type MatchRequest =
  | { kind: "search"; query: string; filterByCalendar: boolean }
  | { kind: "rematch"; classification: JevClassification; filterByCalendar: boolean; activity?: JevActivity };

const ACTIVITY_KEYS = Object.keys(ACTIVITY_TAGS) as JevActivity[];
const REGION_KEYS = Object.keys(REGION_TAGS) as JevRegion[];

class InvalidRequest extends Error {}

function assert(condition: boolean): asserts condition {
  if (!condition) throw new InvalidRequest();
}

const isRecord = (value: unknown): value is Record<string, unknown> =>
  typeof value === "object" && value !== null && !Array.isArray(value);

const isUnit = (value: unknown): value is number => typeof value === "number" && value >= 0 && value <= 1;

const isLevel = (value: unknown): value is MbaLevel =>
  typeof value === "number" && Number.isInteger(value) && value >= 1 && value <= 7;

const isKey =
  <K extends string>(keys: readonly K[]) =>
  (value: unknown): value is K =>
    typeof value === "string" && (keys as readonly string[]).includes(value);

function parseChoice<K extends string>(value: unknown, keys: readonly K[]) {
  if (value === null) return null;

  assert(isRecord(value) && isKey(keys)(value.key) && isUnit(value.confidence));
  assert(Array.isArray(value.candidates) && value.candidates.length <= keys.length);

  const candidates = value.candidates.map((candidate: unknown) => {
    assert(isRecord(candidate) && isKey(keys)(candidate.key) && isUnit(candidate.probability));
    return { key: candidate.key, probability: candidate.probability };
  });
  return { key: value.key, confidence: value.confidence, candidates };
}

function parseClassification(value: unknown): JevClassification {
  assert(isRecord(value));
  assert(value.level === null || isLevel(value.level));
  assert(value.hardConstraint === null || isUnit(value.hardConstraint));

  return {
    activity: parseChoice(value.activity, ACTIVITY_KEYS),
    region: parseChoice(value.region, REGION_KEYS),
    level: value.level,
    hardConstraint: value.hardConstraint,
  };
}

/**
 * Validates untrusted JSON and rebuilds it, so unknown fields never pass through.
 * `{ query }` is a fresh search; `{ classification, activity? }` re-matches without calling Jev.
 */
export function parseMatchRequest(body: unknown): MatchRequest | null {
  try {
    assert(isRecord(body) && typeof body.filterByCalendar === "boolean");
    const { filterByCalendar } = body;

    if ("query" in body) {
      assert(typeof body.query === "string");
      const query = body.query.trim();
      assert(query.length > 0 && query.length <= MAX_QUERY_LENGTH);
      return { kind: "search", query, filterByCalendar };
    }

    let activity: JevActivity | undefined;
    if (body.activity !== undefined) {
      assert(isKey(ACTIVITY_KEYS)(body.activity));
      activity = body.activity;
    }
    return { kind: "rematch", classification: parseClassification(body.classification), filterByCalendar, activity };
  } catch (error) {
    if (error instanceof InvalidRequest) return null;
    throw error;
  }
}
