# Adventure Discovery — Project Guardrails

Next.js (App Router) + TypeScript prototype using TypeSafe's Jev (`typesafe/jev-1.16`) via OpenRouter. Full architecture lives in `PLAN.md`; these rules are the enforced copy of its design principles. Update both together.
## Architecture rules (non-negotiable)
- Jev is used only for classification and gating (`choice`, `score`, `noul`). Never use a generative LLM at runtime. Prices, durations and itineraries come only from `src/data/trips.ts`.
- All filtering, safety exclusion, calendar overlap and near-miss logic is deterministic TypeScript in `src/lib/matcher.ts`.
- Jev `choice` keys are immutable. Translate them to MBA tags only via `src/lib/jev-mapper.ts`; never use raw Jev keys in the UI or catalog.
- `MbaTrip` follows the Much Better Adventures structure: multi-tag `activities`, 1–7 `level`, `nights`, `departures`, `safetyNotes`.
- `src/data/trips.ts` is sample data. Never present it as real MBA inventory, and don't copy real MBA names, IDs, prices, reviews, descriptions or images into the repo without MBA's permission.

## Thresholds (named constants; change only with a plan update)
- Activity confidence `< 0.65` → `mode: "clarify"` with the top 2 candidates.
- Region confidence `< 0.60` → ignore region.
- `has_hard_constraint.noul >= 0.70` → exclude `hasHighExposure` trips.
- Level match: `|trip.level - mappedLevel| <= 1`, with the Jev score mapped as `Math.round(score) + 1`.
- Near-misses: at most `MAX_NEAR_MISSES = 3`, relaxing one rule at a time in the order calendar → level (±2) → region. Never relax activity or the safety guardrail.
- These live as exported named constants in `src/lib/matcher.ts`. Tests pin the boundaries, so changing one means updating the tests and this file.

## UX rules
- No dead ends: low confidence leads to one-click clarification; zero matches lead to labelled near-misses.
- Every result card shows deterministic "why this matches" pills: the matched activity, the region when one was applied, then level, exposure and free dates. Only claim what was actually matched (a relaxed rule never gets a pill).
- Specialist lead capture shows only when `specialistRecommended` is true, or as an optional footer CTA.

## API and UI rules
- `/api/match` validates every request with `parseMatchRequest` (query capped at `MAX_QUERY_LENGTH = 300`, body at `MAX_BODY_LENGTH`) and rebuilds the object. Never pass client input to the matcher unvalidated.
- The route never returns raw Jev output, env names or upstream error detail: log server-side, return a generic message. If Jev fails, show an error. Never fall back to browsing without Jev, because that skips the exposure guardrail.
- Client code may only `import type` from `src/lib/jev.ts` and `src/lib/matcher.ts`, which are server-side. Don't import them at runtime from components.
- Trip cards have no per-card sample badge and titles have no "(sample)" suffix (both removed by the user's choice). The page footer note ("Sample trips for demonstration…") and the sample-data comment at the top of `src/data/trips.ts` are what mark the data as invented. Keep both.
- The specialist lead-capture form is simulated. It must not send or store anything.
- Server state goes through React Query hooks (`useMatch`). Component tests mock `fetch` with `jest.fn`, use role-based queries, and assert the request body.

## Security
- `OPENROUTER_API_KEY`, `JEV_API_URL` and `JEV_MODEL` are server-only env vars (`/api/match` and `src/lib/jev.ts`), never `NEXT_PUBLIC_*`. Don't hard-code the Jev URL or model. `.env.example` documents them; real values live in `.env.local`.
- `.env.local` and `.claude/settings.local.json` must stay in `.gitignore`.

## Package manager (supply chain)
- Always use `pnpm`. Never run `npm install`, `npm i`, `yarn` or `npx` to add packages, and never commit a `package-lock.json` or `yarn.lock`.
- Use `pnpm-lock.yaml` as the lockfile and install with `pnpm install --frozen-lockfile` in CI and fresh clones.
- Don't add brand-new dependencies lightly. Respect the release-age setting in `pnpm-workspace.yaml` (`minimumReleaseAge`, 7 days) and don't override it without asking.
- Scaffold and run tools with `pnpm dlx` / `pnpm exec`, not `npx`.
- Next.js is pinned to the established 15.5.x line (exact version, no `^`). Don't upgrade to Next 16 or use experimental flags (`cacheComponents`, `partialPrefetching`) without updating `PLAN.md` first. Patch bumps within 15.5.x are fine once they clear the 7-day release age.
- ESLint stays on 9 because `eslint-config-next` doesn't support 10 yet.
- `pnpm-workspace.yaml` overrides `next>postcss` (Next 15 pins a vulnerable 8.4.31) and Jest's `glob`/`minimatch` (Jest 30 ships vulnerable versions) to patched versions. The Jest overrides are scoped to Jest's own packages so ESLint is untouched. Don't remove them; recheck with `pnpm audit` after bumping Next or Jest. Run `pnpm audit` after any dependency change; it must report no known vulnerabilities.

## Code style
- Concise code, no speculative abstractions.
- Prefer editing existing files over creating new ones.
- Colocated Jest tests (`*.test.ts` / `*.test.tsx` next to the file), run with `pnpm test`. Tests run in Node by default; component tests opt into jsdom with a `/** @jest-environment jsdom */` docblock and use React Testing Library (role-based queries) with `@testing-library/user-event`. `jest.setup.ts` registers the jest-dom matchers.
- Transform API shapes before they reach UI components.

## Commits
- All commits use Conventional Commits (`feat:`, `fix:`, `docs:`, `chore:`, `refactor:`, `test:`), e.g. `feat: add jev client`.
- Keep the description short and clear, saying what that commit's work does.

## Change control
If a task conflicts with a principle above, stop and update `PLAN.md` and `CLAUDE.md` first.
