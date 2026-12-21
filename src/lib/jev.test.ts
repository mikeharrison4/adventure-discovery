import { classifyQuery, JevError } from "@/lib/jev";

const fetchMock = jest.fn();
const originalFetch = global.fetch;
const originalEnv = { ...process.env };

const respond = (answers: unknown, ok = true, status = 200) =>
  fetchMock.mockResolvedValueOnce({ ok, status, json: async () => ({ answers }) });

beforeEach(() => {
  fetchMock.mockReset();
  global.fetch = fetchMock as unknown as typeof fetch;
  process.env.OPENROUTER_API_KEY = "test-key";
  process.env.JEV_API_URL = "https://example.test/decisions";
  process.env.JEV_MODEL = "test/model";
});

afterAll(() => {
  global.fetch = originalFetch;
  process.env = originalEnv;
});

describe("classifyQuery", () => {
  it("sends the configured url, model and key, and maps a full answer", async () => {
    respond({
      activity: {
        type: "choice",
        choice: "water_sports",
        probabilities: { hiking: 0.1, water_sports: 0.7, cycling: 0.15, winter_snow: 0.05, multi_activity: 0, wildlife: 0 },
        confidence: 0.6,
      },
      region: { type: "choice", choice: "europe", probabilities: { uk_ireland: 0.1, europe: 0.9 } },
      difficulty: { type: "score", score: 1.4 },
      has_hard_constraint: { type: "noul", noul: 0.91, confidence: 0.82 },
    });

    const result = await classifyQuery("relaxed kayaking, scared of heights");

    const [url, init] = fetchMock.mock.calls[0];
    expect(url).toBe("https://example.test/decisions");
    expect(init.headers.Authorization).toBe("Bearer test-key");
    const body = JSON.parse(init.body);
    expect(body.model).toBe("test/model");
    expect(body.state).toEqual({ customer_query: "relaxed kayaking, scared of heights" });
    expect(Object.keys(body.questions)).toEqual(["activity", "region", "difficulty", "has_hard_constraint"]);

    expect(result.activity).toEqual({
      key: "water_sports",
      confidence: 0.6,
      candidates: [
        { key: "water_sports", probability: 0.7 },
        { key: "cycling", probability: 0.15 },
      ],
    });
    expect(result.region?.confidence).toBe(0.9); // falls back to the winning probability
    expect(result.level).toBe(2);
    expect(result.hardConstraint).toBe(0.91);
  });

  it("returns null for refusals, unknown keys and missing answers", async () => {
    respond({
      activity: { type: "refusal" },
      region: { type: "choice", choice: "mars" },
      has_hard_constraint: { type: "refusal" },
    });

    expect(await classifyQuery("x")).toEqual({ activity: null, region: null, level: null, hardConstraint: null });
  });

  it("clamps the 0-indexed score into MBA's 1 to 7 levels", async () => {
    respond({ difficulty: { type: "score", score: 9 } });
    expect((await classifyQuery("x")).level).toBe(7);

    respond({ difficulty: { type: "score", score: -2 } });
    expect((await classifyQuery("x")).level).toBe(1);
  });

  it("names every missing environment variable", async () => {
    delete process.env.JEV_API_URL;
    delete process.env.JEV_MODEL;

    await expect(classifyQuery("x")).rejects.toThrow("JEV_API_URL, JEV_MODEL");
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it("throws a JevError with the status for a non-OK response", async () => {
    respond({}, false, 429);

    await expect(classifyQuery("x")).rejects.toMatchObject({ name: "JevError", status: 429 });
  });

  it("throws a JevError when the API can't be reached", async () => {
    fetchMock.mockRejectedValueOnce(new Error("network down"));

    await expect(classifyQuery("x")).rejects.toBeInstanceOf(JevError);
  });
});
