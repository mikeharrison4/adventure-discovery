# Adventure Discovery — Project Guardrails

Next.js (App Router) + TypeScript prototype using TypeSafe's Jev (`typesafe/jev-1.16`) via OpenRouter. Full architecture lives in `PLAN.md`; these rules are the enforced copy of its design principles. Update both together.

## Architecture rules (non-negotiable)
- Jev is used only for classification and gating (`choice`, `score`, `noul`). Never use a generative LLM at runtime. Prices, durations and itineraries come only from `src/data/trips.ts`.
- All filtering, safety exclusion, calendar overlap and near-miss logic is deterministic TypeScript in `src/lib/matcher.ts`.
- Jev `choice` keys are immutable. Translate them to MBA tags only via `src/lib/jev-mapper.ts`; never use raw Jev keys in the UI or catalog.
- `MbaTrip` follows the real Much Better Adventures structure: multi-tag `activities`, 1–7 `level`, `nights`, `departures`, `safetyNotes`.

## Thresholds (named constants; change only with a plan update)
- Activity confidence `< 0.65` → `mode: "clarify"` with the top 2 candidates.
- Region confidence `< 0.60` → ignore region.
- `has_hard_constraint.noul >= 0.70` → exclude `hasHighExposure` trips.
- Level match: `|trip.level - mappedLevel| <= 1`, with the Jev score mapped as `Math.round(score) + 1`.

## UX rules
- No dead ends: low confidence leads to one-click clarification; zero matches lead to labelled near-misses.
- Every result card shows deterministic "why this matches" pills.
- Specialist lead capture shows only when `specialistRecommended` is true, or as an optional footer CTA.

## Security
- `OPENROUTER_API_KEY` is server-only (`/api/match` and `src/lib/jev.ts`), never `NEXT_PUBLIC_*`.
- `.env.local` and `.claude/settings.local.json` must stay in `.gitignore`.

## Code style
- Concise code, no speculative abstractions.
- Prefer editing existing files over creating new ones.
- Colocated Jest + React Testing Library tests.
- Transform API shapes before they reach UI components.

## Commits
- All commits use Conventional Commits (`feat:`, `fix:`, `docs:`, `chore:`, `refactor:`, `test:`), e.g. `feat: add jev client`.
- Keep the description short and clear, saying what that commit's work does.

## Change control
If a task conflicts with a principle above, stop and update `PLAN.md` and `CLAUDE.md` first.
