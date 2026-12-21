// SAMPLE DATA: invented trips (real places, fictional trips) shaped like Much Better Adventures'
// catalog. Not real MBA inventory, names, IDs, prices or availability. Never present it as such.
import type { MbaLevel } from "@/lib/jev";

export type MbaRegion =
  | "Europe"
  | "UK & Ireland"
  | "Asia"
  | "Africa"
  | "North America"
  | "South America"
  | "Central America"
  | "Oceania";

export type MbaActivity =
  | "Hiking"
  | "Kayaking"
  | "Multi Activity"
  | "Cycling"
  | "Snowshoeing"
  | "Wildlife Watching"
  | "Rafting"
  | "Canyoning";

export interface DepartureDate {
  startDate: string; // ISO e.g. "2027-07-15"
  endDate: string;
  priceGbp: number;
}

export interface MbaTrip {
  id: number; // Our own sample ID, not an MBA product ID
  slug: string;
  title: string;
  region: MbaRegion;
  country: string;
  activities: MbaActivity[];
  level: MbaLevel; // MBA's 1–7 difficulty scale
  levelLabel: string;
  nights: number;
  fromPriceGbp: number; // cheapest departure
  maxGroupSize: number;
  accommodationSummary: string;
  highlights: string[];
  safetyNotes: {
    hasHighExposure: boolean;
    remoteMedicalAccess: boolean; // true = medical help is far away
    dietarySupported: string[];
  };
  departures: DepartureDate[];
}

export const LEVEL_LABELS: Record<MbaLevel, string> = {
  1: "Easy",
  2: "Easy-Moderate",
  3: "Moderate",
  4: "Moderate-Challenging",
  5: "Challenging",
  6: "Challenging-Tough",
  7: "Tough",
};

type TripInput = Omit<MbaTrip, "levelLabel" | "fromPriceGbp" | "departures"> & {
  departures: [startDate: string, priceGbp: number][];
};

function addDays(iso: string, days: number) {
  const date = new Date(`${iso}T00:00:00Z`);
  date.setUTCDate(date.getUTCDate() + days);
  return date.toISOString().slice(0, 10);
}

// Derives level label, end dates and the "from" price so they can't drift from the inputs.
const trip = ({ departures, ...rest }: TripInput): MbaTrip => ({
  ...rest,
  levelLabel: LEVEL_LABELS[rest.level],
  fromPriceGbp: Math.min(...departures.map(([, priceGbp]) => priceGbp)),
  departures: departures.map(([startDate, priceGbp]) => ({
    startDate,
    endDate: addDays(startDate, rest.nights),
    priceGbp,
  })),
});

const veg = ["vegetarian", "vegan"];

export const trips: MbaTrip[] = [
  // Relaxed Europe kayaking, low exposure (starter chip 1 matches)
  trip({
    id: 1,
    slug: "lofoten-coast-sea-kayaking-sample",
    title: "Sea kayaking the Lofoten coast (sample)",
    region: "Europe",
    country: "Norway",
    activities: ["Kayaking"],
    level: 3,
    nights: 7,
    maxGroupSize: 10,
    accommodationSummary: "Fishermen's cabins and a guesthouse",
    highlights: ["Paddle sheltered fjords", "Sleep in harbour-side cabins", "Short, flexible paddling days"],
    safetyNotes: { hasHighExposure: false, remoteMedicalAccess: true, dietarySupported: veg },
    departures: [["2027-06-05", 1450], ["2027-07-17", 1520], ["2027-08-14", 1490]],
  }),
  trip({
    id: 2,
    slug: "croatian-islands-kayaking-sample",
    title: "Island-hopping kayaking in Croatia (sample)",
    region: "Europe",
    country: "Croatia",
    activities: ["Kayaking"],
    level: 2,
    nights: 6,
    maxGroupSize: 12,
    accommodationSummary: "Small seafront hotels",
    highlights: ["Calm Adriatic water", "Swim and snorkel stops", "Easy half-day paddles"],
    safetyNotes: { hasHighExposure: false, remoteMedicalAccess: false, dietarySupported: [...veg, "gluten-free"] },
    departures: [["2027-07-12", 1190], ["2027-08-21", 1250], ["2027-09-05", 1160]],
  }),
  // High-exposure kayaking: the safety guardrail must exclude this one
  trip({
    id: 3,
    slug: "algarve-sea-stacks-kayaking-sample",
    title: "Sea-cave and sea-stack kayaking in the Algarve (sample)",
    region: "Europe",
    country: "Portugal",
    activities: ["Kayaking"],
    level: 3,
    nights: 5,
    maxGroupSize: 8,
    accommodationSummary: "Clifftop guesthouse",
    highlights: ["Paddle through sea caves", "Cliff jumping optional", "Open-water crossings"],
    safetyNotes: { hasHighExposure: true, remoteMedicalAccess: false, dietarySupported: veg },
    departures: [["2027-05-22", 1090], ["2027-09-18", 1120]],
  }),
  // Every departure clashes with the busy blocks (calendar near-miss) and region is UK & Ireland
  trip({
    id: 4,
    slug: "hebrides-sea-kayaking-sample",
    title: "Hebridean sea kayaking (sample)",
    region: "UK & Ireland",
    country: "Scotland",
    activities: ["Kayaking", "Wildlife Watching"],
    level: 3,
    nights: 5,
    maxGroupSize: 8,
    accommodationSummary: "Bunkhouse and wild camping",
    highlights: ["Seal and otter spotting", "Empty white-sand beaches", "Tidal island hopping"],
    safetyNotes: { hasHighExposure: false, remoteMedicalAccess: true, dietarySupported: ["vegetarian"] },
    departures: [["2027-07-11", 980], ["2027-07-14", 1010]],
  }),
  // Challenging Europe hiking (starter chip 2 matches)
  trip({
    id: 5,
    slug: "dolomites-high-traverse-sample",
    title: "High-level traverse of the Dolomites (sample)",
    region: "Europe",
    country: "Italy",
    activities: ["Hiking"],
    level: 5,
    nights: 5,
    maxGroupSize: 10,
    accommodationSummary: "Mountain huts (dorms and rooms)",
    highlights: ["Via ferrata sections", "Long ridge days", "Summit sunrise"],
    safetyNotes: { hasHighExposure: true, remoteMedicalAccess: true, dietarySupported: veg },
    departures: [["2027-06-26", 1380], ["2027-08-28", 1450]],
  }),
  trip({
    id: 6,
    slug: "pyrenees-summit-week-sample",
    title: "Pyrenees summit week (sample)",
    region: "Europe",
    country: "Spain",
    activities: ["Hiking"],
    level: 5,
    nights: 6,
    maxGroupSize: 10,
    accommodationSummary: "Refuges and mountain inns",
    highlights: ["Three 3,000 m summits", "Glacial lakes", "Strong-fitness days of 8–9 hours"],
    safetyNotes: { hasHighExposure: false, remoteMedicalAccess: true, dietarySupported: ["vegetarian", "gluten-free"] },
    departures: [["2027-07-03", 1320], ["2027-08-07", 1390], ["2027-09-25", 1280]],
  }),
  trip({
    id: 7,
    slug: "alpine-hut-to-hut-sample",
    title: "Alpine hut-to-hut circuit (sample)",
    region: "Europe",
    country: "Switzerland",
    activities: ["Hiking"],
    level: 4,
    nights: 6,
    maxGroupSize: 12,
    accommodationSummary: "Alpine huts",
    highlights: ["Glacier views", "Cheese-making hut stop", "Cable-car shortcut on day 4"],
    safetyNotes: { hasHighExposure: false, remoteMedicalAccess: false, dietarySupported: veg },
    departures: [["2027-07-24", 1650], ["2027-09-12", 1590]],
  }),
  trip({
    id: 8,
    slug: "lake-district-fell-walking-sample",
    title: "Lake District fell walking weekend (sample)",
    region: "UK & Ireland",
    country: "England",
    activities: ["Hiking"],
    level: 2,
    nights: 3,
    maxGroupSize: 14,
    accommodationSummary: "Village inn",
    highlights: ["Gentle ridge walks", "Pub dinners", "Lakeside swim"],
    safetyNotes: { hasHighExposure: false, remoteMedicalAccess: false, dietarySupported: [...veg, "gluten-free"] },
    departures: [["2027-05-14", 420], ["2027-06-18", 440], ["2027-10-01", 410]],
  }),
  // Beginner winter (starter chip 4 matches)
  trip({
    id: 9,
    slug: "julian-alps-snowshoe-sample",
    title: "Snowshoeing in the Julian Alps (sample)",
    region: "Europe",
    country: "Slovenia",
    activities: ["Snowshoeing"],
    level: 2,
    nights: 4,
    maxGroupSize: 10,
    accommodationSummary: "Mountain lodge with sauna",
    highlights: ["Guided snowshoe days", "Frozen waterfalls", "No experience needed"],
    safetyNotes: { hasHighExposure: false, remoteMedicalAccess: false, dietarySupported: veg },
    departures: [["2027-01-16", 890], ["2027-02-13", 940], ["2027-03-06", 860]],
  }),
  trip({
    id: 10,
    slug: "lapland-snowshoe-wildlife-sample",
    title: "Lapland snowshoe and wildlife break (sample)",
    region: "Europe",
    country: "Finland",
    activities: ["Snowshoeing", "Wildlife Watching"],
    level: 1,
    nights: 4,
    maxGroupSize: 8,
    accommodationSummary: "Wilderness cabins",
    highlights: ["Short snowshoe loops", "Northern lights evenings", "Reindeer farm visit"],
    safetyNotes: { hasHighExposure: false, remoteMedicalAccess: true, dietarySupported: ["vegetarian"] },
    departures: [["2027-02-06", 1240], ["2027-03-13", 1190], ["2027-12-04", 1310]],
  }),
  // Variety for the low-confidence "clarify" branch and region coverage
  trip({
    id: 11,
    slug: "tuscany-gravel-cycling-sample",
    title: "Gravel cycling through Tuscany (sample)",
    region: "Europe",
    country: "Italy",
    activities: ["Cycling"],
    level: 3,
    nights: 6,
    maxGroupSize: 12,
    accommodationSummary: "Farmhouse stays",
    highlights: ["White-road gravel", "Vineyard lunches", "Support van every day"],
    safetyNotes: { hasHighExposure: false, remoteMedicalAccess: false, dietarySupported: [...veg, "gluten-free"] },
    departures: [["2027-05-08", 1480], ["2027-09-18", 1520]],
  }),
  trip({
    id: 12,
    slug: "slovenia-hike-raft-canyon-sample",
    title: "Hike, raft and canyon in Slovenia (sample)",
    region: "Europe",
    country: "Slovenia",
    activities: ["Multi Activity", "Hiking", "Rafting", "Canyoning"],
    level: 3,
    nights: 6,
    maxGroupSize: 12,
    accommodationSummary: "Riverside lodge",
    highlights: ["Emerald-river rafting", "Guided canyon descent", "Day hike above the Soča"],
    safetyNotes: { hasHighExposure: true, remoteMedicalAccess: false, dietarySupported: veg },
    departures: [["2027-06-12", 1340], ["2027-08-14", 1410]],
  }),
  trip({
    id: 13,
    slug: "zambezi-rafting-sample",
    title: "White-water rafting on the Zambezi (sample)",
    region: "Africa",
    country: "Zambia",
    activities: ["Rafting"],
    level: 4,
    nights: 5,
    maxGroupSize: 10,
    accommodationSummary: "Riverside camp",
    highlights: ["Grade 4–5 rapids", "Sunset boat cruise", "Safety kayakers on every run"],
    safetyNotes: { hasHighExposure: false, remoteMedicalAccess: true, dietarySupported: ["vegetarian"] },
    departures: [["2027-08-21", 1790], ["2027-09-04", 1760]],
  }),
  trip({
    id: 14,
    slug: "annapurna-foothills-trek-sample",
    title: "Trekking the Annapurna foothills (sample)",
    region: "Asia",
    country: "Nepal",
    activities: ["Hiking"],
    level: 4,
    nights: 9,
    maxGroupSize: 12,
    accommodationSummary: "Teahouses",
    highlights: ["Rhododendron forests", "Sunrise over the range", "Village homestay night"],
    safetyNotes: { hasHighExposure: true, remoteMedicalAccess: true, dietarySupported: veg },
    departures: [["2027-03-27", 1980], ["2027-10-09", 2050]],
  }),
  trip({
    id: 15,
    slug: "pantanal-wildlife-sample",
    title: "Wildlife safari in the Pantanal (sample)",
    region: "South America",
    country: "Brazil",
    activities: ["Wildlife Watching"],
    level: 1,
    nights: 7,
    maxGroupSize: 8,
    accommodationSummary: "Wildlife lodge",
    highlights: ["Boat safaris for jaguars", "Birdwatching walks", "Gentle days, few transfers"],
    safetyNotes: { hasHighExposure: false, remoteMedicalAccess: true, dietarySupported: [...veg, "gluten-free"] },
    departures: [["2027-07-31", 2890], ["2027-09-25", 2940]],
  }),
];
