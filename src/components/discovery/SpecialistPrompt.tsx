"use client";

import { useState } from "react";

// Simulated lead capture: nothing is sent or stored.
export function SpecialistPrompt({ emphasised = false }: { emphasised?: boolean }) {
  const [sent, setSent] = useState(false);

  return (
    <section
      aria-labelledby="specialist-heading"
      className={`mt-8 rounded-xl border p-4 sm:p-5 ${
        emphasised
          ? "border-emerald-600 bg-emerald-50 dark:border-emerald-500 dark:bg-emerald-950"
          : "border-zinc-200 bg-zinc-50 dark:border-zinc-800 dark:bg-zinc-900"
      }`}
    >
      <h2 id="specialist-heading" className="text-lg font-semibold">
        {emphasised
          ? "We couldn't find a safe match. Want a specialist to help?"
          : "Want an Adventure Specialist to confirm suitability?"}
      </h2>

      {sent ? (
        <p role="status" className="mt-3 text-sm">
          Thanks! In a real version a specialist would email you. This is a demo, so nothing was sent or stored.
        </p>
      ) : (
        <form
          className="mt-3 space-y-3"
          onSubmit={(event) => {
            event.preventDefault();
            setSent(true);
          }}
        >
          <div>
            <label htmlFor="specialist-email" className="block text-sm font-medium">
              Your email
            </label>
            <input
              id="specialist-email"
              type="email"
              required
              autoComplete="email"
              className="mt-1 w-full rounded-lg border border-zinc-300 bg-white px-3 py-2 dark:border-zinc-700 dark:bg-zinc-950"
            />
          </div>
          <div>
            <label htmlFor="specialist-question" className="block text-sm font-medium">
              Anything we should know? (optional)
            </label>
            <textarea
              id="specialist-question"
              rows={3}
              className="mt-1 w-full rounded-lg border border-zinc-300 bg-white px-3 py-2 dark:border-zinc-700 dark:bg-zinc-950"
            />
          </div>
          <button
            type="submit"
            className="rounded-lg bg-emerald-700 px-4 py-2 font-medium text-white hover:bg-emerald-800 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-emerald-700"
          >
            Ask a specialist
          </button>
          <p className="text-xs text-zinc-600 dark:text-zinc-400">Demo only: this form doesn&apos;t send or store anything.</p>
        </form>
      )}
    </section>
  );
}
