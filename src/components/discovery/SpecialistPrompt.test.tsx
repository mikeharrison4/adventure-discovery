/** @jest-environment jsdom */
import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { SpecialistPrompt } from "./SpecialistPrompt";

const fetchMock = jest.fn();

beforeEach(() => {
  fetchMock.mockReset();
  global.fetch = fetchMock as unknown as typeof fetch;
});

describe("SpecialistPrompt", () => {
  it("shows the default and the emphasised headings", () => {
    const { rerender } = render(<SpecialistPrompt />);
    expect(screen.getByRole("heading", { name: "Want an Adventure Specialist to confirm suitability?" })).toBeInTheDocument();

    rerender(<SpecialistPrompt emphasised />);
    expect(screen.getByRole("heading", { name: "We couldn't find a safe match. Want a specialist to help?" })).toBeInTheDocument();
  });

  it("confirms on submit but sends and stores nothing", async () => {
    const user = userEvent.setup();
    render(<SpecialistPrompt />);

    await user.type(screen.getByLabelText("Your email"), "sam@example.com");
    await user.type(screen.getByLabelText(/anything we should know/i), "Travelling with my dad");
    await user.click(screen.getByRole("button", { name: "Ask a specialist" }));

    expect(screen.getByRole("status")).toHaveTextContent(/nothing was sent or stored/i);
    expect(screen.queryByLabelText("Your email")).not.toBeInTheDocument();
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it("does not submit without an email", async () => {
    const user = userEvent.setup();
    render(<SpecialistPrompt />);

    await user.click(screen.getByRole("button", { name: "Ask a specialist" }));

    expect(screen.queryByRole("status")).not.toBeInTheDocument();
  });
});
