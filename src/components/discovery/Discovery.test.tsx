/** @jest-environment jsdom */
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import type { JevActivity, JevClassification } from "@/lib/jev";
import { matchTrips } from "@/lib/matcher";
import { Discovery } from "./Discovery";
import type { MatchResponse } from "./useMatch";

const fetchMock = jest.fn();

beforeEach(() => {
  fetchMock.mockReset();
  global.fetch = fetchMock as unknown as typeof fetch;
});

const choice = <K extends string>(key: K, confidence = 0.9, others: [K, number][] = []) => ({
  key,
  confidence,
  candidates: [{ key, probability: confidence }, ...others.map(([k, probability]) => ({ key: k, probability }))],
});

const kayak: JevClassification = {
  activity: choice("water_sports"),
  region: choice("europe"),
  level: 2,
  hardConstraint: 0.9,
};

const vague: JevClassification = {
  activity: choice<JevActivity>("hiking", 0.4, [["cycling", 0.35]]),
  region: null,
  level: null,
  hardConstraint: null,
};

const scotland: JevClassification = {
  activity: choice("water_sports"),
  region: choice("uk_ireland"),
  level: 3,
  hardConstraint: null,
};

const noSafeAsia: JevClassification = {
  activity: choice("hiking"),
  region: choice("worldwide"),
  level: 4,
  hardConstraint: 0.9,
};

// Real matcher output, so the UI is tested against the shapes the server really returns.
const matchResponse = (
  classification: JevClassification,
  options: { filterByCalendar?: boolean; activity?: JevActivity } = {},
): MatchResponse => ({
  classification,
  result: matchTrips({ classification, filterByCalendar: options.filterByCalendar ?? false, activity: options.activity }),
});

const respond = (response: MatchResponse) =>
  fetchMock.mockResolvedValueOnce({ ok: true, status: 200, json: async () => response });

const requestBody = (call: number) => JSON.parse(fetchMock.mock.calls[call][1].body);

function renderDiscovery() {
  const client = new QueryClient({ defaultOptions: { mutations: { retry: false } } });
  return {
    user: userEvent.setup(),
    ...render(
      <QueryClientProvider client={client}>
        <Discovery />
      </QueryClientProvider>,
    ),
  };
}

const searchBox = () => screen.getByRole("textbox", { name: "Tell us about your ideal trip" });
const findTripsButton = () => screen.getByRole("button", { name: /find trips|searching/i });
const calendarCheckbox = () => screen.getByRole("checkbox", { name: /filter by my free calendar dates/i });

describe("Discovery", () => {
  it("runs a search from a starter chip and shows matching trips with their pills", async () => {
    const { user } = renderDiscovery();
    const chip = "Relaxed coastal kayaking in Europe, scared of heights";
    respond(matchResponse(kayak));

    await user.click(screen.getByRole("button", { name: chip }));

    expect(await screen.findByRole("heading", { name: "2 trips match" })).toBeInTheDocument();
    expect(requestBody(0)).toEqual({ query: chip, filterByCalendar: false });
    expect(searchBox()).toHaveValue(chip);
    expect(screen.getByText("Sea kayaking the Lofoten coast (sample)")).toBeInTheDocument();
    expect(screen.queryByText(/sea-cave and sea-stack/i)).not.toBeInTheDocument();
    expect(screen.getAllByText("✓ Kayaking")).toHaveLength(2);
    expect(screen.getAllByText("✓ Europe")).toHaveLength(2);
    expect(screen.getAllByText("✓ Low exposure (height-friendly)")).toHaveLength(2);
    expect(screen.getByText("✓ Filtered out steep/exposed routes")).toBeInTheDocument();
    expect(screen.getByRole("heading", { name: "Want an Adventure Specialist to confirm suitability?" })).toBeInTheDocument();
  });

  it("only enables the search button once there is text, and disables it while searching", async () => {
    const { user } = renderDiscovery();
    let resolveFetch: (value: unknown) => void = () => {};
    fetchMock.mockReturnValueOnce(new Promise((resolve) => (resolveFetch = resolve)));

    expect(findTripsButton()).toBeDisabled();

    await user.type(searchBox(), "Beginner winter");
    expect(findTripsButton()).toBeEnabled();

    await user.click(findTripsButton());
    expect(screen.getByRole("button", { name: "Searching…" })).toBeDisabled();

    resolveFetch({ ok: true, status: 200, json: async () => matchResponse(kayak) });
    expect(await screen.findByRole("heading", { name: "2 trips match" })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Find trips" })).toBeEnabled();
  });

  it("asks which activity when Jev is unsure, then re-matches on the pick without a new query", async () => {
    const { user } = renderDiscovery();
    respond(matchResponse(vague));

    await user.type(searchBox(), "something active for a long weekend");
    await user.click(findTripsButton());

    expect(await screen.findByRole("heading", { name: "What kind of trip are you after?" })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Hiking" })).toBeInTheDocument();

    respond(matchResponse(vague, { activity: "cycling" }));
    await user.click(screen.getByRole("button", { name: "Cycling" }));

    expect(await screen.findByText("Gravel cycling through Tuscany (sample)")).toBeInTheDocument();
    expect(requestBody(1)).toEqual({ classification: vague, activity: "cycling", filterByCalendar: false });
    expect(requestBody(1)).not.toHaveProperty("query");
  });

  it("re-matches when the calendar toggle changes after a search, without a new query", async () => {
    const { user } = renderDiscovery();
    respond(matchResponse(scotland));
    await user.type(searchBox(), "scottish sea kayaking");
    await user.click(findTripsButton());
    expect(await screen.findByRole("heading", { name: "1 trip matches" })).toBeInTheDocument();

    respond(matchResponse(scotland, { filterByCalendar: true }));
    await user.click(calendarCheckbox());

    expect(await screen.findByRole("heading", { name: "No exact matches" })).toBeInTheDocument();
    expect(screen.getByRole("heading", { name: "Close matches" })).toBeInTheDocument();
    expect(screen.getByText("Departs outside your free dates")).toBeInTheDocument();
    expect(fetchMock).toHaveBeenCalledTimes(2);
    expect(requestBody(1)).toEqual({ classification: scotland, filterByCalendar: true });
  });

  it("remembers the clarify pick when the calendar is toggled afterwards", async () => {
    const { user } = renderDiscovery();
    respond(matchResponse(vague));
    await user.type(searchBox(), "something active");
    await user.click(findTripsButton());
    respond(matchResponse(vague, { activity: "cycling" }));
    await user.click(await screen.findByRole("button", { name: "Cycling" }));
    await screen.findByText("Gravel cycling through Tuscany (sample)");

    respond(matchResponse(vague, { activity: "cycling", filterByCalendar: true }));
    await user.click(calendarCheckbox());

    await screen.findByText("Gravel cycling through Tuscany (sample)");
    expect(requestBody(2)).toEqual({ classification: vague, activity: "cycling", filterByCalendar: true });
  });

  it("sends nothing when the calendar is toggled before any search, but includes it in the next search", async () => {
    const { user } = renderDiscovery();

    await user.click(calendarCheckbox());
    expect(fetchMock).not.toHaveBeenCalled();

    respond(matchResponse(kayak, { filterByCalendar: true }));
    await user.type(searchBox(), "kayaking");
    await user.click(findTripsButton());

    await screen.findByRole("heading", { name: /trips? match/ });
    expect(requestBody(0)).toEqual({ query: "kayaking", filterByCalendar: true });
  });

  it("starts a fresh search for a new query and forgets the old pick", async () => {
    const { user } = renderDiscovery();
    respond(matchResponse(vague));
    await user.type(searchBox(), "something active");
    await user.click(findTripsButton());
    respond(matchResponse(vague, { activity: "cycling" }));
    await user.click(await screen.findByRole("button", { name: "Cycling" }));
    await screen.findByText("Gravel cycling through Tuscany (sample)");

    respond(matchResponse(kayak));
    await user.clear(searchBox());
    await user.type(searchBox(), "kayaking");
    await user.click(findTripsButton());
    await screen.findByRole("heading", { name: "2 trips match" });

    respond(matchResponse(kayak, { filterByCalendar: true }));
    await user.click(calendarCheckbox());
    await screen.findByRole("heading", { name: /trips? match/ });
    expect(requestBody(3)).toEqual({ classification: kayak, filterByCalendar: true });
  });

  it("emphasises the specialist prompt and offers close matches when no safe trip exists", async () => {
    const { user } = renderDiscovery();
    respond(matchResponse(noSafeAsia));

    await user.type(searchBox(), "hiking in Asia, scared of heights");
    await user.click(findTripsButton());

    expect(await screen.findByRole("heading", { name: "No exact matches" })).toBeInTheDocument();
    expect(screen.getByRole("heading", { name: "We couldn't find a safe match. Want a specialist to help?" })).toBeInTheDocument();
    expect(screen.getByText("Pyrenees summit week (sample)")).toBeInTheDocument();
    expect(screen.getAllByText("In Europe, outside the region you asked for")).toHaveLength(2);
  });

  it("shows an error with a way forward when the request fails", async () => {
    const { user } = renderDiscovery();
    fetchMock.mockResolvedValueOnce({ ok: false, status: 502, json: async () => ({ error: "x" }) });

    await user.type(searchBox(), "kayaking");
    await user.click(findTripsButton());

    expect(await screen.findByRole("alert")).toHaveTextContent("We couldn't process that request. Please try again.");
    expect(screen.getByRole("heading", { name: "Want an Adventure Specialist to confirm suitability?" })).toBeInTheDocument();
    expect(findTripsButton()).toBeEnabled();
  });

  it("lists the busy windows next to the calendar toggle", () => {
    renderDiscovery();

    expect(screen.getByText(/Family Summer Break \(10–18 Jul\), Work Offsite \(4–11 Sep\)/)).toBeInTheDocument();
  });
});
