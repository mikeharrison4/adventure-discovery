/** @jest-environment jsdom */
import { render, screen, within } from "@testing-library/react";
import { trips } from "@/data/trips";
import { TripCard } from "./TripCard";

const match = { trip: trips[0], freeDepartures: [], pills: ["✓ Level 3 Moderate match", "✓ Low exposure (height-friendly)"] };

describe("TripCard", () => {
  it("shows the trip facts, price and why it matches, and marks it as a sample", () => {
    render(<TripCard match={match} />);

    expect(screen.getByRole("heading", { name: "Sea kayaking the Lofoten coast (sample)" })).toBeInTheDocument();
    expect(screen.getByText("Sample trip")).toBeInTheDocument();
    expect(screen.getByText(/Norway, Europe · 7 nights · Level 3 Moderate/)).toBeInTheDocument();
    expect(screen.getByText("From £1,450")).toBeInTheDocument();
    expect(screen.getByText(/Groups up to 10/)).toBeInTheDocument();

    const pills = within(screen.getByRole("list", { name: "Why this matches" }));
    expect(pills.getAllByRole("listitem").map((item) => item.textContent)).toEqual(match.pills);
  });

  it("shows what differs for a near-miss", () => {
    render(<TripCard match={match} differs="Departs outside your free dates" />);

    expect(screen.getByText("Departs outside your free dates")).toBeInTheDocument();
  });

  it("omits the differs note and the pills list when there is nothing to say", () => {
    render(<TripCard match={{ ...match, pills: [] }} />);

    expect(screen.queryByText(/outside your free dates/)).not.toBeInTheDocument();
    expect(screen.queryByRole("list", { name: "Why this matches" })).not.toBeInTheDocument();
  });
});
