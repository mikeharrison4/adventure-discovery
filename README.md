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

Standard dropdown filters don't capture that well. Being able to describe your fitness, preferences, and hard blockers in plain English and immediately see trips that fit both your comfort zone and your free dates gives a much nicer experience.

I also spotted pretty quickly that a blank free-text box can leave users unsure what to type, so I paired the input with clickable starter chips and a deterministic calendar toggle rather than making everything free text.

I only noticed after building this that MBA already has a live "Help me find your trip" assistant. It takes preferences and an "Anything else we should know?" note and appears to generate tailored trip blurbs. I missed it when I first looked at the website, so the overlap wasn't intentional. What I built is a different take on the same problem: Jev classifies the user's plain-English preferences and phobias into options with confidence scores, and deterministic code does the filtering, so the app never makes up trips or prices.

### Is Jev the right tool for this?
For the deterministic parts of the application - I think Jev is a good choice as it responds with evaluations that can make it easier not to guess what trips to respond with. However, with Jev needing predefined set of options or criteria to evaluate against, it makes it hard to the app to scale.

Where it falls short:
- As mentioned above - predefining the criteria for Jev ties the users prompt schema tightly to MBAs trip types (activity, difficulty, region etc.) So updating these options would require updates to both our Typescript code and the Jev schema. This isn't scalable.
- Peoples fears and restrictions don't fit in a predefined list. Jev can tell me that a restriction has been mentioned through the **has_hard_constraint** but the deterministic code can't write a condition for every possible fear, it's not manageable. My app only acts on one fear, which is heights, if a user says they fear water, jev will flag it but my code won't know what to do with it unless I specify an explicit condition
- Can implement a constraint type in Jev to help cover more scenarios of these fears, but it's still a fixed list which then goes back to the first point I made

### Where I was tempted to reach for an LLM and didn't
I thought about using an LLM to rank trips and write personalised descriptions once they've been matched. It can work well when it's using real catalog data, and the live feature thats on the MBA website already looks like it
does similar. For this prototype I chose the option for nothing to potentially be wrong and kept the data fixed to its source of truth, this also helps display the results a lot quicker. 

- Nothing is ever invented at runtime when not using an LLM. The prices, durations, levels, descriptions are all straight from the records. So you can be sure what you're seeing is 100% correct.
- Filtering in TypeScript is very fast alongside the Jev round trip, and safety rules (like stripping out exposed routes when a height phobia is flagged) are plain `if/else` logic rather than prompt instructions. This makes it feel instant, which is the biggest difference to using an LLM.
- Checking whether departure dates clash with busy blocks in a linked calendar is just date-range math, so 100% deterministic code.

### What happens when Jev's confidence comes back low
- If Jev isn't sure what activity the user wants, I don't guess and risk showing irrelevant trips. The UI will show a one click prompt with jevs top two guesses so the user can further refine the search. The feedback also recommends you to refine your search input also.
- Jev can be confident about the region, but not the activity. In this scenario, all matching trips for that region will show alongside the same quick-picker to refine which activity you are interested in. My aim was to try and never show an empty page.
- When it has low confidence on the users preferred region, it will just treat the region as unspecified and return the trips that were the closest match to the activities.
- If combining strict filters with free calendar dates leaves zero exact matches, the matcher relaxes one constraint at a time to show clearly labelled near-misses.

### What I deliberately chose not to build
- **A live scraper or database:** Used a small set of invented sample trips (real places, fictional trips) shaped like Much Better Adventures' catalog (`MbaTrip`, multi-tag activities, 1–7 level scale, departure windows, and exposure/dietary flags) so the prototype stays self-contained.
- **Live Google Calendar OAuth:** Mocked busy date blocks behind a local toggle so anyone reviewing the repo can test date filtering immediately without setting up OAuth credentials.
- **Conversational chat** Kept the interaction to a single guided prompt plus deterministic controls.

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
- Activities, regions, difficulty levels etc. are currently hardcoded in both the jev schema and code. I could derive these values from the trips catalog and build the schema dynamically from them, so adding new values (like a new activity) would require no code change. New kinds of filters would still need rules though. 
- Handle more than heights. Jev flags any hard constraint, but my code only acts on height exposure, so a fear of water gets flagged and then ignored. A better approach is to add a `constraint_type` question (height exposure, open water, confined spaces etc.) that maps to safety tags on each trip, so the exclusion stays deterministic. It's still a fixed list, so anything outside it would go to a specialist instead of being guessed at. This would need MBA's real trip data with host-supplied safety tags.
- Real calendar OAuth integration instead of fixed constants
- I know it wasn't required but it silently kills me that the app is so AI centric in terms of how it looks. I'd love to update that.
- Bulk out the test data a bit more with different variants or trips
