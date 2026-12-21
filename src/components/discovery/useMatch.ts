import { useMutation } from "@tanstack/react-query";
import type { JevActivity, JevClassification } from "@/lib/jev";
import type { MatchResult } from "@/lib/matcher";

/** A fresh search, or a re-match on a classification we already hold (no Jev call). */
export type MatchVariables =
  | { query: string; filterByCalendar: boolean }
  | { classification: JevClassification; activity?: JevActivity; filterByCalendar: boolean };

export interface MatchResponse {
  classification: JevClassification;
  result: MatchResult;
}

async function postMatch(variables: MatchVariables): Promise<MatchResponse> {
  const response = await fetch("/api/match", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(variables),
  });
  if (!response.ok) throw new Error(`Match request failed (${response.status})`);
  return response.json();
}

export const useMatch = () => useMutation({ mutationFn: postMatch });
