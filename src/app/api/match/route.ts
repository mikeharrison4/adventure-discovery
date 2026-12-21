import { classifyQuery, JevError } from "@/lib/jev";
import { MAX_BODY_LENGTH, parseMatchRequest } from "@/lib/match-request";
import { matchTrips } from "@/lib/matcher";

const invalid = () => Response.json({ error: "Invalid request" }, { status: 400 });

export async function POST(request: Request) {
  const text = await request.text();
  if (text.length > MAX_BODY_LENGTH) return invalid();

  let body: unknown;
  try {
    body = JSON.parse(text);
  } catch {
    return invalid();
  }

  const parsed = parseMatchRequest(body);
  if (!parsed) return invalid();

  try {
    const classification = parsed.kind === "search" ? await classifyQuery(parsed.query) : parsed.classification;
    const result = matchTrips({
      classification,
      filterByCalendar: parsed.filterByCalendar,
      activity: parsed.kind === "rematch" ? parsed.activity : undefined,
    });
    return Response.json({ classification, result });
  } catch (error) {
    // Details stay in the server log. The client only ever gets a generic message.
    console.error("match request failed", error);
    const status = error instanceof JevError ? 502 : 500;
    return Response.json({ error: "We couldn't process that request. Please try again." }, { status });
  }
}
