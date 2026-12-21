import type { MatchResult } from "@/lib/matcher";
import { SpecialistPrompt } from "./SpecialistPrompt";
import { TripCard } from "./TripCard";

type ResultsMode = Extract<MatchResult, { mode: "results" }>;
type ClarifyMode = Extract<MatchResult, { mode: "clarify" }>;

function Notices({ notices }: { notices: string[] }) {
  return notices.map((notice) => (
    <p key={notice} className="mb-4 rounded-lg bg-emerald-50 px-4 py-3 text-sm font-medium text-emerald-900 dark:bg-emerald-950 dark:text-emerald-200">
      {notice}
    </p>
  ));
}

/** Trips for a confidently named region, shown under the activity buttons while the user narrows down. */
export function ClarifyMatches({ result: { matches, notices } }: { result: ClarifyMode }) {
  if (matches.length === 0) return null;

  return (
    <div className="mt-8">
      <Notices notices={notices} />
      <h2 className="text-xl font-semibold">Trips that fit so far</h2>
      <p className="mt-1 text-sm text-zinc-600 dark:text-zinc-400">Pick an activity above to narrow these down.</p>
      <ul className="mt-4 space-y-4">
        {matches.map((match) => (
          <li key={match.trip.id}>
            <TripCard match={match} />
          </li>
        ))}
      </ul>
    </div>
  );
}

export function Results({ result, filterByCalendar }: { result: ResultsMode; filterByCalendar: boolean }) {
  const { matches, nearMisses, notices, specialistRecommended } = result;

  return (
    <div>
      <Notices notices={notices} />

      {matches.length > 0 ? (
        <>
          <h2 className="text-xl font-semibold">
            {matches.length} {matches.length === 1 ? "trip matches" : "trips match"}
          </h2>
          <ul className="mt-4 space-y-4">
            {matches.map((match) => (
              <li key={match.trip.id}>
                <TripCard match={match} />
              </li>
            ))}
          </ul>
        </>
      ) : (
        <>
          <h2 className="text-xl font-semibold">No exact matches</h2>
          <p className="mt-1 text-sm text-zinc-600 dark:text-zinc-400">
            {filterByCalendar
              ? "Try switching off the calendar filter, or describe a different kind of trip."
              : "Try describing the trip a little differently."}
          </p>
          {nearMisses.length > 0 && (
            <>
              <h3 className="mt-6 text-lg font-semibold">Close matches</h3>
              <ul className="mt-3 space-y-4">
                {nearMisses.map((miss) => (
                  <li key={miss.trip.id}>
                    <TripCard match={miss} differs={miss.differs} />
                  </li>
                ))}
              </ul>
            </>
          )}
        </>
      )}

      <SpecialistPrompt emphasised={specialistRecommended} />
    </div>
  );
}
