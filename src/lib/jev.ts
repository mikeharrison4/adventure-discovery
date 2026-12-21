// Server-only: reads OPENROUTER_API_KEY, JEV_API_URL and JEV_MODEL from the environment.
// Only import from route handlers, never from client components.

const TIMEOUT_MS = 10_000;

const QUESTIONS = {
  activity: {
    type: "choice",
    instructions: "Which adventure category best fits the customer's request?",
    criteria: {
      hiking: "Trekking, walking, or mountain trails.",
      water_sports: "Sea kayaking, canoeing, rafting, or water-based trips.",
      cycling: "Road cycling, gravel biking, or mountain biking.",
      winter_snow: "Skiing, snowshoeing, dog sledding, or arctic winter trips.",
      multi_activity: "A mix of two or more different adventure activities.",
      wildlife: "Wildlife watching, safaris, or nature-focused trips with little physical activity.",
    },
  },
  region: {
    type: "choice",
    instructions: "Which geographic region is the customer asking for?",
    criteria: {
      uk_ireland: "England, Scotland, Wales, Northern Ireland, or Republic of Ireland.",
      europe: "Continental Europe, Mediterranean, Scandinavia, or European islands.",
      worldwide: "Outside Europe (Asia, Americas, Africa, Oceania).",
      unspecified: "No destination or region is mentioned or implied.",
    },
  },
  difficulty: {
    type: "score",
    instructions:
      "Rate the implied physical difficulty aligned to Much Better Adventures' 1–7 level scale (from gentle beginner to extreme expedition).",
    criteria: [
      "Level 1 (Easy) — gentle, accessible to anyone with basic mobility.",
      "Level 2 (Easy-Moderate) — light active days suited to beginners.",
      "Level 3 (Moderate) — steady active days for moderately fit travelers.",
      "Level 4 (Moderate-Challenging) — sustained effort requiring good baseline fitness.",
      "Level 5 (Challenging) — strenuous multi-day effort requiring strong fitness.",
      "Level 6 (Challenging-Tough) — demanding terrain or altitude requiring serious preparation.",
      "Level 7 (Tough) — expedition-grade endurance or technical terrain.",
    ],
  },
  has_hard_constraint: {
    type: "noul",
    instructions:
      "Does the user mention a specific phobia (e.g. fear of heights), injury, medical condition, or strict dietary/safety restriction?",
    criteria: {
      true: "States a phobia, physical limitation, medical need, or strict restriction.",
      false: "Only states general preferences like activity, region, duration, or fitness.",
    },
  },
} as const;

export type JevActivity = keyof typeof QUESTIONS.activity.criteria;
export type JevRegion = keyof typeof QUESTIONS.region.criteria;
export type MbaLevel = 1 | 2 | 3 | 4 | 5 | 6 | 7;

interface Candidate<K> {
  key: K;
  probability: number;
}

interface ChoiceResult<K> {
  key: K;
  /** Jev's `confidence` when present, otherwise the winning key's probability. */
  confidence: number;
  /** Top 2 keys by probability, for one-click clarification. */
  candidates: Candidate<K>[];
}

/** Each field is `null` when Jev refused or didn't answer that question. */
export interface JevClassification {
  activity: ChoiceResult<JevActivity> | null;
  region: ChoiceResult<JevRegion> | null;
  /** MBA 1–7 level. */
  level: MbaLevel | null;
  /** Probability (0–1) that the user stated a hard constraint. */
  hardConstraint: number | null;
}

type RawAnswer =
  | { type: "choice"; choice: string; probabilities?: Record<string, number>; confidence?: number }
  | { type: "score"; score: number }
  | { type: "noul"; noul: number }
  | { type: "refusal" };

interface RawResponse {
  answers?: Record<string, RawAnswer | undefined>;
}

export class JevError extends Error {
  constructor(
    message: string,
    readonly status?: number,
  ) {
    super(message);
    this.name = "JevError";
  }
}

function toChoice<K extends string>(
  answer: RawAnswer | undefined,
  validKeys: readonly K[],
): ChoiceResult<K> | null {
  if (answer?.type !== "choice" || !validKeys.includes(answer.choice as K)) return null;

  const key = answer.choice as K;
  const probabilities = answer.probabilities ?? {};
  const candidates = validKeys
    .filter((k) => k in probabilities)
    .map((k) => ({ key: k, probability: probabilities[k] }))
    .sort((a, b) => b.probability - a.probability)
    .slice(0, 2);

  return { key, confidence: answer.confidence ?? probabilities[key] ?? 0, candidates };
}

// `score` is a 0-indexed expected value (0–6), so +1 aligns it with MBA's 1–7 levels.
function toLevel(answer: RawAnswer | undefined): MbaLevel | null {
  if (answer?.type !== "score") return null;
  return Math.min(7, Math.max(1, Math.round(answer.score) + 1)) as MbaLevel;
}

function getConfig() {
  const env = {
    apiKey: process.env.OPENROUTER_API_KEY,
    url: process.env.JEV_API_URL,
    model: process.env.JEV_MODEL,
  };
  const names = { apiKey: "OPENROUTER_API_KEY", url: "JEV_API_URL", model: "JEV_MODEL" };
  const missing = Object.entries(env)
    .filter(([, value]) => !value)
    .map(([key]) => names[key as keyof typeof names]);
  if (missing.length) throw new JevError(`Missing environment variable(s): ${missing.join(", ")}`);

  return env as { apiKey: string; url: string; model: string };
}

export async function classifyQuery(query: string): Promise<JevClassification> {
  const { apiKey, url, model } = getConfig();

  let res: Response;
  try {
    res = await fetch(url, {
      method: "POST",
      headers: { Authorization: `Bearer ${apiKey}`, "Content-Type": "application/json" },
      body: JSON.stringify({
        model,
        state: { customer_query: query },
        questions: QUESTIONS,
      }),
      cache: "no-store",
      signal: AbortSignal.timeout(TIMEOUT_MS),
    });
  } catch {
    throw new JevError("Could not reach the Jev API");
  }

  if (!res.ok) throw new JevError(`Jev request failed (${res.status})`, res.status);

  const { answers = {} } = (await res.json()) as RawResponse;
  const noul = answers.has_hard_constraint;

  return {
    activity: toChoice(answers.activity, Object.keys(QUESTIONS.activity.criteria) as JevActivity[]),
    region: toChoice(answers.region, Object.keys(QUESTIONS.region.criteria) as JevRegion[]),
    level: toLevel(answers.difficulty),
    hardConstraint: noul?.type === "noul" ? noul.noul : null,
  };
}
