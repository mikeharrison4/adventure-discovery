"use client";

import { useState } from "react";
import type { JevActivity } from "@/lib/jev";
import { ClarifyPrompt } from "./ClarifyPrompt";
import { ClarifyMatches, Results } from "./Results";
import { SearchForm } from "./SearchForm";
import { SpecialistPrompt } from "./SpecialistPrompt";
import { useMatch, type MatchResponse } from "./useMatch";

export function Discovery() {
  const [query, setQuery] = useState("");
  const [filterByCalendar, setFilterByCalendar] = useState(false);
  const [response, setResponse] = useState<MatchResponse | null>(null);
  // The user's one-click pick, kept so later re-matches (e.g. the calendar toggle) don't ask again.
  const [picked, setPicked] = useState<JevActivity>();
  const match = useMatch();

  const search = (text: string) => {
    const trimmed = text.trim();
    if (!trimmed) return;
    setPicked(undefined);
    match.mutate({ query: trimmed, filterByCalendar }, { onSuccess: setResponse });
  };

  // Re-match on the classification we already hold, so no extra Jev call.
  const rematch = (next: { filterByCalendar: boolean; activity?: JevActivity }) => {
    if (!response) return;
    match.mutate({ classification: response.classification, ...next }, { onSuccess: setResponse });
  };

  return (
    <div className="space-y-8">
      <SearchForm
        query={query}
        filterByCalendar={filterByCalendar}
        pending={match.isPending}
        onQueryChange={setQuery}
        onCalendarChange={(next) => {
          setFilterByCalendar(next);
          rematch({ filterByCalendar: next, activity: picked });
        }}
        onSubmit={() => search(query)}
        onChip={(text) => {
          setQuery(text);
          search(text);
        }}
      />

      <section aria-live="polite" aria-busy={match.isPending}>
        {match.isError ? (
          <>
            <p role="alert" className="rounded-lg bg-red-50 px-4 py-3 text-sm font-medium text-red-900 dark:bg-red-950 dark:text-red-200">
              We couldn&apos;t process that request. Please try again.
            </p>
            <SpecialistPrompt />
          </>
        ) : response?.result.mode === "clarify" ? (
          <div className={match.isPending ? "opacity-60" : undefined}>
            <ClarifyPrompt
              candidates={response.result.candidates}
              disabled={match.isPending}
              onPick={(activity) => {
                setPicked(activity);
                rematch({ filterByCalendar, activity });
              }}
            />
            <ClarifyMatches result={response.result} />
          </div>
        ) : response ? (
          <div className={match.isPending ? "opacity-60" : undefined}>
            <Results result={response.result} filterByCalendar={filterByCalendar} />
          </div>
        ) : null}
      </section>
    </div>
  );
}
