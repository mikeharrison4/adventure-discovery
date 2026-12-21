import type { MbaActivity, MbaRegion } from "@/data/trips";
import type { JevActivity, JevRegion } from "@/lib/jev";

// Jev's keys are immutable. This is the only place they are translated to catalog tags.
// Typed as Records so adding a Jev key without a mapping fails `tsc`.

export const ACTIVITY_TAGS: Record<JevActivity, MbaActivity[]> = {
  hiking: ["Hiking"],
  water_sports: ["Kayaking", "Rafting"],
  cycling: ["Cycling"],
  winter_snow: ["Snowshoeing"],
  multi_activity: ["Multi Activity"],
  wildlife: ["Wildlife Watching"],
};

/** `null` means "no region filter". */
export const REGION_TAGS: Record<JevRegion, MbaRegion[] | null> = {
  europe: ["Europe"],
  uk_ireland: ["UK & Ireland"],
  worldwide: ["Asia", "Africa", "North America", "South America", "Central America", "Oceania"],
  unspecified: null,
};

/** Button text for the one-click clarify step. */
export const ACTIVITY_LABELS: Record<JevActivity, string> = {
  hiking: "Hiking",
  water_sports: "Water sports",
  cycling: "Cycling",
  winter_snow: "Winter & snow",
  multi_activity: "Multi-activity",
  wildlife: "Wildlife",
};
