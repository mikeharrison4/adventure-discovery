import type { JevActivity } from "@/lib/jev";
import { ACTIVITY_LABELS } from "@/lib/jev-mapper";

interface ClarifyPromptProps {
  candidates: JevActivity[];
  disabled: boolean;
  onPick: (activity: JevActivity) => void;
}

export function ClarifyPrompt({ candidates, disabled, onPick }: ClarifyPromptProps) {
  return (
    <section aria-labelledby="clarify-heading" className="rounded-xl border border-zinc-200 p-4 sm:p-5 dark:border-zinc-800">
      <h2 id="clarify-heading" className="text-lg font-semibold">
        What kind of trip are you after?
      </h2>
      <p className="mt-1 text-sm text-zinc-600 dark:text-zinc-400">
        We weren&apos;t sure which activity you meant. Please refine what your ideal trip is or pick an option below to help us show matching trips.
      </p>
      <div className="mt-4 flex flex-wrap gap-2">
        {candidates.map((activity) => (
          <button
            key={activity}
            type="button"
            disabled={disabled}
            onClick={() => onPick(activity)}
            className="rounded-lg border border-emerald-700 px-4 py-2 font-medium text-emerald-800 hover:bg-emerald-50 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-emerald-700 disabled:opacity-50 dark:text-emerald-300 dark:hover:bg-emerald-950"
          >
            {ACTIVITY_LABELS[activity]}
          </button>
        ))}
      </div>
    </section>
  );
}
