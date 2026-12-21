# Architecture & Implementation Plan: Adventure Discovery

Build a lean, working Next.js (App Router) + TypeScript prototype using **TypeSafe's Jev (`typesafe/jev-1.16`)** via OpenRouter.

## Core Design Principles
- **Right tool for each layer:** Use **Jev** strictly for fast, confidence-scored intent classification and safety/constraint gating (`choice`, `score`, `noul`). Use **deterministic TypeScript** for catalog filtering, safety exclusions, calendar overlap checks, and near-miss fallbacks. Do NOT use a generative LLM at runtime so trip prices, durations, and itineraries are never hallucinated.
- **MBA-shaped domain modeling:** Model the trip catalog (`MbaTrip`) on Much Better Adventures' product structure—including multi-tag `activities`, their **1–7 difficulty `level` scale**, `nights`, `departures`, and our own `safetyNotes` (`hasHighExposure`, `remoteMedicalAccess`, `dietarySupported`). The schema mirrors MBA's, but the trips are **sample data**, not real MBA inventory.
- **Decoupled intent taxonomy:** Keep Jev's internal `choice` keys stable and translate them to MBA catalog tags through a typed adapter layer (`src/lib/jev-mapper.ts`) so coarse user intents map cleanly to granular trip tags.
- **Customer-first UX:** Keep the UI focused purely on real traveler value—eliminating blank-canvas friction, explaining *why* a trip fits via deterministic trust badges, and turning low confidence or zero-match states into helpful product paths rather than dead ends.
- **Security hygiene:** Never expose `OPENROUTER_API_KEY` on the client; keep it in `.env.local` and verify `.env.local` and `.claude/settings.local.json` are excluded in `.gitignore` (currently only `.idea` and `.claude` are listed, so add `.env.local`, `node_modules` and `.next`).

> These principles are enforced via `CLAUDE.md` (see Step 0). Update both together.

---

## Step 0: Project Guardrails (`CLAUDE.md`)
Create `CLAUDE.md` at the repo root **first, before any code**, so every session loads the design principles automatically. It must contain:

- **Architecture rules (non-negotiable)**
  - Jev is used only for classification and gating (`choice`, `score`, `noul`). Never use a generative LLM at runtime. Prices, durations and itineraries come only from `src/data/trips.ts`.
  - All filtering, safety exclusion, calendar overlap and near-miss logic is deterministic TypeScript in `src/lib/matcher.ts`.
  - Jev `choice` keys are immutable. Translate them to MBA tags only via `src/lib/jev-mapper.ts`; never use raw Jev keys in the UI or catalog.
  - `MbaTrip` follows the MBA structure: multi-tag `activities`, 1–7 `level`, `nights`, `departures`, `safetyNotes`.
  - `src/data/trips.ts` is sample data. Never present it as real MBA inventory, and don't copy real MBA names, IDs, prices, reviews, descriptions or images into the repo without MBA's permission.
- **Thresholds (named constants; change only with a plan update)**
  - Activity confidence `< 0.65` → `mode: "clarify"` with the top 2 candidates.
  - Region confidence `< 0.60` → ignore region.
  - `has_hard_constraint.noul >= 0.70` → exclude `hasHighExposure` trips.
  - Level match is `|trip.level - mappedLevel| <= 1`, with the Jev score mapped as `Math.round(score) + 1`.
- **UX rules**
  - No dead ends: low confidence leads to one-click clarification; zero matches lead to labelled near-misses.
  - Every result card shows deterministic "why this matches" pills.
  - Specialist lead capture shows only when `specialistRecommended` is true, or as an optional footer CTA.
- **Security**
  - `OPENROUTER_API_KEY` is server-only (`/api/match` and `src/lib/jev.ts`), never `NEXT_PUBLIC_*`.
  - `.env.local` and `.claude/settings.local.json` must stay in `.gitignore`.
- **Code style**
  - Concise code, no speculative abstractions.
  - Prefer editing existing files over creating new ones.
  - Colocated Jest + RTL tests.
  - Transform API shapes before they reach UI components.
- **Package manager (supply chain):** always use `pnpm`, never `npm`/`yarn`/`npx` for installs or lockfiles. Commit `pnpm-lock.yaml` only. Set `minimumReleaseAge` to 7 days in `pnpm-workspace.yaml` so brand-new package versions aren't installed. Don't add brand-new dependencies without checking them first.
- **Commits:** all commits use Conventional Commits (`feat:`, `fix:`, `docs:`, `chore:`, `refactor:`, `test:`) with a short, clear description of that commit's work.
- **Change control:** if a task conflicts with a principle, stop and update `PLAN.md` and `CLAUDE.md` first.

---

## Step 1: Project Setup
- Use **pnpm** for everything: scaffold with `pnpm dlx create-next-app@latest` (not `npx`), install with pnpm, and commit `pnpm-lock.yaml` only.
- Initialize Next.js (App Router) + TypeScript + Tailwind CSS (clean, mobile-first layout). **Pin Next.js to the established 15.5.x line** (exact version, currently `15.5.29`), not Next 16, with no experimental flags. Use `@tailwindcss/postcss` for Tailwind v4 and ESLint 9.
- Create `pnpm-workspace.yaml` with `minimumReleaseAge: 10080` (7 days, in minutes) and an override `"next>postcss": 8.5.35`, since Next 15 pins a vulnerable PostCSS (8.4.31). `pnpm audit` must report no known vulnerabilities.
- Update `.gitignore` to include `.env.local`, `node_modules` and `.next` alongside `.idea` and `.claude`.

## Step 2: Jev API Client (`src/lib/jev.ts`)
- Build a server-side client calling OpenRouter's Decisions API via `fetch`:
  - **Config (server-only env vars, documented in `.env.example`, values in `.env.local`):** `OPENROUTER_API_KEY`, `JEV_API_URL` (`https://openrouter.ai/api/v1/decisions`, the Decisions API, not the OpenAI-compatible chat endpoint) and `JEV_MODEL` (`typesafe/jev-1.16`). A missing variable throws a `JevError` naming it.
  - **Endpoint:** `POST ${process.env.JEV_API_URL}`
  - **Headers:** `Authorization: Bearer ${process.env.OPENROUTER_API_KEY}`, `Content-Type: application/json`
  - **Model:** `process.env.JEV_MODEL`
  - **Payload structure:**
    ```json
    {
      "model": "typesafe/jev-1.16",
      "state": {
        "customer_query": "<user input>"
      },
      "questions": {
        "activity": {
          "type": "choice",
          "instructions": "Which adventure category best fits the customer's request?",
          "criteria": {
            "hiking": "Trekking, walking, or mountain trails.",
            "water_sports": "Sea kayaking, canoeing, rafting, or water-based trips.",
            "cycling": "Road cycling, gravel biking, or mountain biking.",
            "winter_snow": "Skiing, snowshoeing, dog sledding, or arctic winter trips.",
            "multi_activity": "A mix of two or more different adventure activities.",
            "wildlife": "Wildlife watching, safaris, or nature-focused trips with little physical activity."
          }
        },
        "region": {
          "type": "choice",
          "instructions": "Which geographic region is the customer asking for?",
          "criteria": {
            "uk_ireland": "England, Scotland, Wales, Northern Ireland, or Republic of Ireland.",
            "europe": "Continental Europe, Mediterranean, Scandinavia, or European islands.",
            "worldwide": "Outside Europe (Asia, Americas, Africa, Oceania).",
            "unspecified": "No destination or region is mentioned or implied."
          }
        },
        "difficulty": {
          "type": "score",
          "instructions": "Rate the implied physical difficulty aligned to Much Better Adventures' 1–7 level scale (from gentle beginner to extreme expedition).",
          "criteria": [
            "Level 1 (Easy) — gentle, accessible to anyone with basic mobility.",
            "Level 2 (Easy-Moderate) — light active days suited to beginners.",
            "Level 3 (Moderate) — steady active days for moderately fit travelers.",
            "Level 4 (Moderate-Challenging) — sustained effort requiring good baseline fitness.",
            "Level 5 (Challenging) — strenuous multi-day effort requiring strong fitness.",
            "Level 6 (Tough) — demanding terrain or altitude requiring serious preparation.",
            "Level 7 (Extreme) — expedition-grade endurance or technical terrain."
          ]
        },
        "has_hard_constraint": {
          "type": "noul",
          "instructions": "Does the user mention a specific phobia (e.g. fear of heights), injury, medical condition, or strict dietary/safety restriction?",
          "criteria": {
            "true": "States a phobia, physical limitation, medical need, or strict restriction.",
            "false": "Only states general preferences like activity, region, duration, or fitness."
          }
        }
      }
    }
    ```
- **Response handling notes:**
  - `score` returns a `0`-indexed weighted average (`0` to `6`), so map `Math.round(score) + 1` to align with MBA's `1`–`7` `level` field.
  - `noul` returns `noul` (`0.0` to `1.0` probability; values near `0.5` are uncertain, `>= 0.7` indicates a strong constraint trigger). The optional `confidence` field is ignored.
  - `choice` returns the winning `choice` key, optional `probabilities` and optional `confidence`. The client exposes `confidence` (falling back to the winning key's probability) and the top 2 candidates by probability for the clarify branch. Verified against the real API: `confidence` can sit below the winning probability (0.57 vs 0.64 on the vague starter chip), and the gate uses `confidence`.
  - Any question can come back as `{ "type": "refusal" }`, or be missing or an unknown key. The client returns `null` for that field so the matcher treats it as "not answered" (e.g. `activity: null` → clarify).
  - `classifyQuery()` returns a clean `JevClassification` (`activity`, `region`, `level`, `hardConstraint`), so raw API shapes never reach the matcher or UI. Errors throw `JevError` (with the HTTP status when there is one).

## Step 3: Sample MBA-Shaped Trip Catalog (`src/data/trips.ts`) & Mock Calendar (`src/data/calendar.ts`)
- Create `src/data/trips.ts` with 12–15 invented sample trips (real places, fictional trips; no real MBA names, IDs, URLs, prices or reviews) using MBA's domain structure. Coverage is designed to exercise the starter chips, the safety guardrail, the clarify branch and the calendar near-miss:
  ```typescript
  export type MbaRegion = 'Europe' | 'UK & Ireland' | 'Asia' | 'Africa' | 'North America' | 'South America' | 'Central America' | 'Oceania';
  export type MbaActivity = 'Hiking' | 'Kayaking' | 'Multi Activity' | 'Cycling' | 'Snowshoeing' | 'Wildlife Watching' | 'Rafting' | 'Canyoning';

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
    level: 1 | 2 | 3 | 4 | 5 | 6 | 7; // Real MBA 1–7 difficulty scale
    levelLabel: string;
    nights: number;
    fromPriceGbp: number; // cheapest departure
    maxGroupSize: number;
    accommodationSummary: string;
    highlights: string[];
    safetyNotes: {
      hasHighExposure: boolean;
      remoteMedicalAccess: boolean;
      dietarySupported: string[];
    };
    departures: DepartureDate[];
  }
  ```
- Create `src/data/calendar.ts` with 2–3 hardcoded "User Busy Blocks" (e.g., `2027-07-10` to `2027-07-18`: *"Family Summer Break"*, `2027-09-04` to `2027-09-11`: *"Work Offsite"*).

## Step 4: Adapter, Deterministic Matching & Guardrail Engine (`src/lib/jev-mapper.ts`, `src/lib/matcher.ts`)
- **Taxonomy Adapter (`src/lib/jev-mapper.ts`):** Typed `Record`s (so a new Jev key without a mapping fails `tsc`) map Jev's immutable keys to MBA tags: `hiking`→`Hiking`, `water_sports`→`Kayaking`/`Rafting`, `cycling`→`Cycling`, `winter_snow`→`Snowshoeing`, `multi_activity`→`Multi Activity`, `wildlife`→`Wildlife Watching`; and regions: `europe`→`Europe`, `uk_ireland`→`UK & Ireland`, `worldwide`→every non-European region, `unspecified`→no filter. A test proves every catalog trip is reachable through some Jev key.
- **Pure matcher (`matchTrips`):** `matchTrips({ classification, filterByCalendar, activity? }, data?)` has no network, env or LLM. Thresholds are exported named constants: `ACTIVITY_CONFIDENCE_MIN = 0.65`, `REGION_CONFIDENCE_MIN = 0.6`, `HARD_CONSTRAINT_MIN = 0.7`, `LEVEL_TOLERANCE = 1`, `MAX_NEAR_MISSES = 3`.
- **Confidence Gate:** If Jev gave no activity or its confidence is `< 0.65`, return `mode: "clarify"` with Jev's top 2 candidates (all activities if Jev gave none). The result carries the classification, so Step 5 can re-match on the user's one-click pick (`activity`) without calling Jev again. The pick skips the gate.
- **Safety / Constraint Guardrail (`hardConstraint >= 0.70`):** Deterministically exclude `hasHighExposure` trips, add the notice `✓ Filtered out steep/exposed routes` and a `✓ Low exposure (height-friendly)` pill per trip. `specialistRecommended` is `true` only when the guardrail is active and `0` matches remain.
- **Deterministic Filtering:** Activity tags overlap; region matches (skipped when `unspecified`, missing, or `confidence < 0.60`); `Math.abs(trip.level - level) <= 1` (skipped when level is unknown).
- **Deterministic Calendar Check:** If `filterByCalendar`, keep only trips with at least one departure that doesn't overlap a busy block. Overlap is inclusive of both end dates.
- **"Why This Matches You" Pills:** Every card explains why it fits, in this order: the matched activity tag(s) (`✓ Hiking`; only tags that matched the search, one pill each), the region when a region filter was applied (`✓ Europe`; omitted when unspecified, low confidence, or relaxed on a near-miss), `✓ Level 3 Moderate match` (or `(one level harder/easier)`), `✓ Low exposure (height-friendly)`, `✓ Fits your free dates (5–12 Jun)`.
- **Near-Miss Recovery:** With `0` strict matches, relax exactly one rule at a time in the order **calendar → level (±2) → region**, keeping everything else strict. Never relax activity or the safety guardrail. A trip appears once, under the first rule that admits it, capped at `3`, each labelled with what differs (e.g. `Departs outside your free dates`).
- **Tests:** Colocated Jest tests cover each starter chip, the guardrail and specialist path, near-misses, calendar edges and every threshold boundary.

## Step 5: `/api/match` Route & Guided Hybrid UI (`src/app/api/match/route.ts`, `src/components/discovery/`)
- **API contract (`POST /api/match`):** Both request shapes carry `filterByCalendar: boolean`. A fresh search sends `{ query }` (calls Jev, then `matchTrips`). A re-match sends `{ classification, activity? }` (no Jev call), used for the one-click clarify pick and for toggling the calendar after a search. The response is `{ classification, result }`; the client keeps `classification` for re-matches.
- **Validated input, rebuilt output (`src/lib/match-request.ts`):** `parseMatchRequest` checks types and ranges, requires keys that exist in the mapper, caps `query` at `MAX_QUERY_LENGTH = 300` and the body at `MAX_BODY_LENGTH`, and returns a freshly built object so unknown fields never pass through. Invalid input gets `400 { error: "Invalid request" }`.
- **Failure is an error, not a degraded browse:** If Jev fails, the route logs the detail server-side and returns `502` (`500` for anything else) with a generic message. The UI shows a retry message plus the specialist prompt. There is deliberately no "browse without Jev" fallback, because it would skip the exposure guardrail for users who said they fear heights.
- **Client data (`useMatch`):** A React Query `useMutation` wrapped in a custom hook, with `QueryClientProvider` in `src/app/providers.tsx`. The last classification and the user's clarify pick are kept in `Discovery`, so toggling the calendar re-matches without asking again.
- **Guided Free-Text + Quick-Start Chips:** A labelled search input plus **4 starter chips**, which fill the input and run the search:
  1. *"Relaxed coastal kayaking in Europe, scared of heights"* → trips 1 and 2, exposed routes filtered out, trust pills.
  2. *"Challenging 5-day mountain trek in Europe, high fitness"* → Level 5 hiking, trips 5, 6, 7.
  3. *"Not sure yet — something active for a long weekend"* → low activity confidence, so the one-click clarify branch.
  4. *"Beginner-friendly winter snow adventure"* → Level 1–2 snowshoeing, trips 9 and 10.
  
  Verified against the real Jev API on 2026-12-21; all four behave as listed.
- **Hybrid Deterministic Toggle:** A `"Filter by my free calendar dates"` checkbox listing the mocked busy windows (`busyBlocks` + `formatRange`).
- **Results:** Trip cards with the "why this matches" pills, a `Sample trip` badge, price, level and highlights; a guardrail notice banner; a "Close matches" section for near-misses showing what differs; and a helpful zero state.
- **Progressive Lead-Capture Fallback:** A `SpecialistPrompt` at the bottom of results and on errors, emphasised when `specialistRecommended`. It is simulated: the form posts nowhere and stores nothing, and says so.
- **Sample-data notice:** The footer reads *"Sample trips for demonstration. Not real MBA availability or prices."*
- **Tests:** Route and validator tests run in Node. Component tests run in jsdom with `fetch` mocked by `jest.fn`, and assert the exact request bodies (a clarify pick and a calendar toggle send `classification` and no `query`).
- **Known limits:** `/api/match` is unauthenticated and spends the OpenRouter key's credits. The length caps help, but there is no rate limiting. Add rate limiting or auth before any public deploy.
