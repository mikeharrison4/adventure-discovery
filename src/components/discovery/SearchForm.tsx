import { busyBlocks } from "@/data/calendar";
import { formatRange } from "@/lib/dates";
import { MAX_QUERY_LENGTH } from "@/lib/match-request";
import { STARTER_CHIPS } from "./starter-chips";

interface SearchFormProps {
  query: string;
  filterByCalendar: boolean;
  pending: boolean;
  onQueryChange: (query: string) => void;
  onCalendarChange: (filterByCalendar: boolean) => void;
  onSubmit: () => void;
  onChip: (text: string) => void;
}

const busyWindows = busyBlocks.map((block) => `${block.label} (${formatRange(block.startDate, block.endDate)})`).join(", ");

export function SearchForm({ query, filterByCalendar, pending, onQueryChange, onCalendarChange, onSubmit, onChip }: SearchFormProps) {
  return (
    <form
      onSubmit={(event) => {
        event.preventDefault();
        onSubmit();
      }}
      className="space-y-4"
    >
      <div>
        <label htmlFor="query" className="block text-sm font-medium">
          Tell us about your ideal trip
        </label>
        <div className="mt-1 flex flex-col gap-2 sm:flex-row">
          <input
            id="query"
            name="query"
            type="text"
            value={query}
            maxLength={MAX_QUERY_LENGTH}
            onChange={(event) => onQueryChange(event.target.value)}
            placeholder="e.g. a relaxed week of sea kayaking in Europe, I'm not great with heights"
            className="min-w-0 flex-1 rounded-lg border border-zinc-300 bg-white px-3 py-2 dark:border-zinc-700 dark:bg-zinc-950"
          />
          <button
            type="submit"
            disabled={pending || !query.trim()}
            className="rounded-lg bg-emerald-700 px-5 py-2 font-medium text-white hover:bg-emerald-800 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-emerald-700 disabled:opacity-50"
          >
            {pending ? "Searching…" : "Find trips"}
          </button>
        </div>
      </div>

      <label className="flex items-start gap-2 text-sm">
        <input
          type="checkbox"
          checked={filterByCalendar}
          onChange={(event) => onCalendarChange(event.target.checked)}
          className="mt-1 size-4 accent-emerald-700"
        />
        <span>
          Filter by my free calendar dates
          <span className="block text-xs text-zinc-600 dark:text-zinc-400">Busy: {busyWindows}</span>
        </span>
      </label>

      <div role="group" aria-labelledby="chips-label">
        <p id="chips-label" className="text-sm font-medium">
          Or try one of these
        </p>
        <div className="mt-2 flex flex-wrap gap-2">
          {STARTER_CHIPS.map(({ emoji, text }) => (
            <button
              key={text}
              type="button"
              disabled={pending}
              onClick={() => onChip(text)}
              className="rounded-full border border-zinc-300 px-3 py-1.5 text-left text-sm hover:bg-zinc-100 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-emerald-700 disabled:opacity-50 dark:border-zinc-700 dark:hover:bg-zinc-800"
            >
              <span aria-hidden="true">{emoji} </span>
              {text}
            </button>
          ))}
        </div>
      </div>
    </form>
  );
}
