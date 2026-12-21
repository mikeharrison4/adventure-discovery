# Adventure Discovery

A small prototype exploring how TypeSafe's Jev can power trip discovery for Much Better Adventures, paired with deterministic TypeScript guardrails and a simple hybrid UI.

## Live link:

https://adventure-discovery.vercel.app/

## Running locally

```bash
pnpm install
```

Create a `.env.local` file in the root and add your OpenRouter key and jev api config:

```bash
OPENROUTER_API_KEY=your_key_here
JEV_API_URL=https://openrouter.ai/api/v1/decisions
JEV_MODEL=typesafe/jev-1.16
```

Start the app or run the tests:

```bash
pnpm dev
pnpm test
```

Open `http://localhost:3000` and either type a trip idea, click one of the starter chips, or toggle the calendar availability filter.

---

## Notes on the build

### Why I picked this problem
I wanted to pick a problem I would genuinely run into myself. When I browse for adventure trips, I know what I like and dislike and I'm confident in the kind of physical activities I can take on but I also have phobias (like a fear of heights) that can instantly put me off a trip if it isn't clear what the terrain actually involves.

Standard dropdown filters don't capture that well. Being able to describe your fitness, preferences, and hard blockers in plain English and immediately see trips that fit both your comfort zone and your free dates removes a lot of browse friction.

I also noticed Much Better Adventures already has a live *"Help me find your trip"* conversational assistant that takes preferences and an *"Anything else we should know?"* note and generates tailored trip blurbs. Rather than trying to replicate a multi-turn generative chat, I wanted to explore how TypeSafe's Jev could power the fast, non-generative classification layer behind that exact problem—turning plain-English preferences and phobias into calibrated confidence scores and deterministic filtering rules with zero hallucination risk.

I also spotted pretty quickly that a blank free-text box can leave users unsure what to type, so I paired the input with clickable starter chips and a deterministic calendar toggle rather than making everything free text.

### Is Jev the right tool for this?
Yes, as a fast classifier and safety gate, it however has clear limits.

Jev works well here because it evaluates activity, region, difficulty (mapped to MBA's 1–7 level scale), and hard constraints in parallel and gives back calibrated confidence scores. That makes it easy to know when not to guess.

Where it falls short in a real production setup:
- **Schema coupling:** Hardcoding catalog options into Jev's `choice` criteria ties your prompt schema tightly to MBA's trip type. Even with a TypeScript adapter mapping (like `water_sports`) to multiple MBA tags (`Kayaking`, `Rafting`), adding a new adventure category  still requires updating and deploying the Jev schema. Renaming an existing option is even trickier as it breaks historical logs unless aliased and shifts Jev's probability distribution, meaning confidence thresholds like `0.65` need re-testing. At scale, I'd keep Jev's keys immutable for stable routing/safety signals and leave open-ended catalog search to the database or vector search.
- **Constraint detection:** Using a single boolean (`noul`) for `has_hard_constraint` is great for flagging that a user has a restriction, but too blunt to auto-filter everything. For example, `"terrified of heights"` maps cleanly to excluding `hasHighExposure` trips, whereas `"terrified of water"` flags a constraint without telling the code *which* activity to exclude. In production, a typed `constraint_type` `choice` question (or routing nuanced restrictions to a specialist) would handle this much better.
- **No entity extraction:** Jev classifies into fixed buckets rather than extracting exact budgets, dates, or trip lengths, which belong in deterministic UI controls.

### Where I was tempted to reach for an LLM and didn't
I considered a generative layer to rank trips and write tailored descriptions. That can work well when it is grounded in real catalog data, and MBA's own assistant appears to do exactly that. I chose a non-generative approach for this prototype, and the cost is that results show fixed descriptions and match labels instead of personalised, written explanations, and there's no conversation:
- **No invented content by construction:** Prices, durations, levels, and URLs come straight from TypeScript records, so there is no chance of a made-up departure or price, with nothing to verify at runtime.
- **Speed and predictable rules:** Filtering in TypeScript is negligible next to the Jev round trip, and safety rules (like stripping out exposed ridge routes when a height phobia is flagged) are plain `if/else` logic rather than prompt instructions.
- **Calendar checks:** Checking whether departure dates clash with busy blocks is just date-range math. 100% deterministic code.

### What happens when Jev's confidence comes back low
- **Ambiguous activity (`< 0.65`):** Instead of guessing and showing irrelevant trips, the UI switches to a one-click clarification prompt using Jev's top two candidate categories.
- **Partial confidence (e.g. `"something in Europe"`):** If Jev isn't sure about the activity (`< 0.65`) but is confident on the region (`>= 0.80`), it still shows matching European trips alongside the activity quick-picks rather than returning an empty page.
- **Low region confidence (`< 0.60`):** Treats the region as unspecified instead of over-filtering down to zero results.
- **Hard constraints (`noul >= 0.70`):** Excludes high-exposure trips and adds clear reassurance badges (`✓ Low exposure`) on the cards. If zero safe trips remain—or for nuanced medical/family questions—it surfaces a simple Adventure Specialist check prompt.
- **Zero-results fallback:** If combining strict filters with free calendar dates leaves zero exact matches, the matcher relaxes one constraint at a time to show clearly labelled near-misses.

### What I deliberately chose not to build
- **A live scraper or database:** Used a small set of invented sample trips (real places, fictional trips) shaped like Much Better Adventures' catalog (`MbaTrip`, multi-tag activities, 1–7 level scale, departure windows, and exposure/dietary flags) so the prototype stays self-contained.
- **Live Google Calendar OAuth:** Mocked busy date blocks behind a local toggle so anyone reviewing the repo can test date filtering immediately without setting up OAuth credentials.
- **Multi-turn chat or exact budget/date parsing:** Kept the interaction to a single guided prompt plus deterministic controls.

---

## How I worked with AI
- **Runtime (`typesafe/jev-1.16` via OpenRouter):** Used inside `/api/match` purely for fast, structured intent classification and confidence gating.
- **Planning (Gemini):** Used upfront as a sounding board to pressure-test the idea, spot UX gaps (like blank-box friction), and write `PLAN.md` before spending OpenRouter tokens. While that initial plan gave me a strong starting structure, it evolved quite a bit mid-development once real Jev responses, edge cases, and testing dependencies surfaced, which is why switching into deeper plan mode inside Claude Code for Steps 4 and 5 worked much better than treating `PLAN.md` as static.
- **Implementation (Claude Code — `claude-sonnet-5-5` & `claude-haiku-latest`):**
  - Fed `PLAN.md` in small chunks using Sonnet 5.5 for the Jev client, matcher logic, and tests, and switching to Haiku for lighter scaffolding.
  - **Where AI helped:** Quickly scaffolding the Next.js App Router setup, TypeScript types, date-overlap helpers, near-miss fallbacks, and user-centric React Testing Library tests.
  - **Where it led me astray**
    1. Early planning drafts included live Google Calendar OAuth, which I cut to keep scope tight and customer-focused.
    2.  Handing over too much of the plan in one go made changes harder to review, so I split the plan steps into smaller, isolated tasks (`jev.ts`, `trips.ts`, `matcher.ts`, UI, tests) to verify each layer properly.
    3. Testing uncovered that region-only prompts like `"something in Europe"` hit the `activity.confidence < 0.65` gate before filtering by region, which I fixed so regional results still show while clarifying the activity.

## If I had more time
- Handle more than heights. Currently any hard constraint is treated as a fear of heights, and pre-defining a Jev `choice` for every possible phobia (heights, water, claustrophobia, etc.) doesn't scale. A better design is to keep Jev's `noul` as the trigger, add a `constraint_type` classification that maps to structured safety tags on trips (height exposure, open water, confined spaces), and keep the exclusion deterministic. This is still a fixed list, but it's bounded by the safety tags MBA can act on, not by every possible phobia. Anything outside it would be classified as `other` and routed to a specialist instead of guessed at. This would need MBA's real trip data with host-supplied safety tags. Semantic search would suit open-ended preferences, but I wouldn't rely on it for the safety gate, because a missed match there has real consequences.
- Real calendar OAuth integration instead of fixed constants
- I know it wasn't required but it silently kills me that the app is so AI centric in terms of how it looks. I'd love to update that.
- Bulk out the test data a bit more with different variants or trips