import { POST } from "@/app/api/match/route";
import { classifyQuery, JevError, type JevClassification } from "@/lib/jev";
import { MAX_BODY_LENGTH } from "@/lib/match-request";

jest.mock("@/lib/jev", () => ({ ...jest.requireActual("@/lib/jev"), classifyQuery: jest.fn() }));

const classifyMock = jest.mocked(classifyQuery);

const choice = <K extends string>(key: K, confidence = 0.9) => ({
  key,
  confidence,
  candidates: [{ key, probability: confidence }],
});

const kayakClassification: JevClassification = {
  activity: choice("water_sports"),
  region: choice("europe"),
  level: 2,
  hardConstraint: 0.9,
};

const post = (body: unknown) =>
  POST(new Request("http://localhost/api/match", { method: "POST", body: typeof body === "string" ? body : JSON.stringify(body) }));

beforeEach(() => {
  classifyMock.mockReset();
  jest.spyOn(console, "error").mockImplementation(() => {});
});

afterEach(() => jest.restoreAllMocks());

describe("POST /api/match", () => {
  it("classifies a search and returns matches with the classification", async () => {
    classifyMock.mockResolvedValueOnce(kayakClassification);

    const response = await post({ query: "  relaxed kayaking, scared of heights ", filterByCalendar: false });
    const data = await response.json();

    expect(response.status).toBe(200);
    expect(classifyMock).toHaveBeenCalledWith("relaxed kayaking, scared of heights");
    expect(data.classification).toEqual(kayakClassification);
    expect(data.result.mode).toBe("results");
    expect(data.result.matches.map((m: { trip: { id: number } }) => m.trip.id)).toEqual([1, 2]);
    expect(data.result.notices).toEqual(["✓ Filtered out steep/exposed routes"]);
  });

  it("returns a clarify result that carries the classification", async () => {
    const vague = { ...kayakClassification, activity: choice("hiking", 0.4) };
    classifyMock.mockResolvedValueOnce(vague);

    const data = await (await post({ query: "something active", filterByCalendar: false })).json();

    expect(data.result).toMatchObject({ mode: "clarify", classification: vague });
  });

  it("re-matches a clarify pick without calling Jev", async () => {
    const vague = { ...kayakClassification, activity: choice("hiking", 0.4), hardConstraint: null };

    const response = await post({ classification: vague, activity: "cycling", filterByCalendar: false });
    const data = await response.json();

    expect(classifyMock).not.toHaveBeenCalled();
    expect(data.result.mode).toBe("results");
    expect(data.result.matches.map((m: { trip: { id: number } }) => m.trip.id)).toEqual([11]);
  });

  it("re-matches with the calendar toggle without calling Jev", async () => {
    const uk = { activity: choice("water_sports"), region: choice("uk_ireland"), level: 3 as const, hardConstraint: null };

    const data = await (await post({ classification: uk, filterByCalendar: true })).json();

    expect(classifyMock).not.toHaveBeenCalled();
    expect(data.result.matches).toEqual([]);
    expect(data.result.nearMisses[0].differs).toBe("Departs outside your free dates");
  });

  it.each([
    ["malformed JSON", "{not json"],
    ["an empty body", ""],
    ["a missing calendar flag", { query: "x" }],
    ["an over-long query", { query: "a".repeat(301), filterByCalendar: false }],
    ["a bad classification", { classification: { activity: { key: "mars" } }, filterByCalendar: false }],
    ["an oversized body", { query: "x", filterByCalendar: false, padding: "p".repeat(MAX_BODY_LENGTH) }],
  ])("rejects %s with a 400 and never calls Jev", async (_name, body) => {
    const response = await post(body);

    expect(response.status).toBe(400);
    expect(await response.json()).toEqual({ error: "Invalid request" });
    expect(classifyMock).not.toHaveBeenCalled();
  });

  it("returns 502 with a generic message when Jev fails, without leaking details", async () => {
    classifyMock.mockRejectedValueOnce(new JevError("Missing environment variable(s): OPENROUTER_API_KEY"));

    const response = await post({ query: "kayaking", filterByCalendar: false });
    const text = await response.text();

    expect(response.status).toBe(502);
    expect(text).not.toContain("OPENROUTER");
    expect(JSON.parse(text)).toEqual({ error: "We couldn't process that request. Please try again." });
    expect(console.error).toHaveBeenCalled();
  });

  it("returns 500 with the same generic message for unexpected errors", async () => {
    classifyMock.mockRejectedValueOnce(new Error("boom: secret detail"));

    const response = await post({ query: "kayaking", filterByCalendar: false });

    expect(response.status).toBe(500);
    expect(await response.text()).not.toContain("secret");
  });
});
