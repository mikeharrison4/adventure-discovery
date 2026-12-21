import type { TripMatch } from "@/lib/matcher";

const price = new Intl.NumberFormat("en-GB", { style: "currency", currency: "GBP", maximumFractionDigits: 0 });

interface TripCardProps {
  match: TripMatch;
  /** Set for near-misses: what differs from what the user asked for. */
  differs?: string;
}

export function TripCard({ match: { trip, pills }, differs }: TripCardProps) {
  return (
    <article className="rounded-xl border border-zinc-200 bg-white p-4 shadow-sm sm:p-5 dark:border-zinc-800 dark:bg-zinc-900">
      <div className="flex items-start justify-between gap-3">
        <h3 className="text-lg font-semibold leading-snug">{trip.title}</h3>
        <span className="shrink-0 rounded-full bg-amber-100 px-2 py-0.5 text-xs font-medium text-amber-900 dark:bg-amber-950 dark:text-amber-200">
          Sample trip
        </span>
      </div>

      <p className="mt-1 text-sm text-zinc-600 dark:text-zinc-400">
        {trip.country}, {trip.region} · {trip.nights} nights · Level {trip.level} {trip.levelLabel}
      </p>
      <p className="mt-1 text-sm text-zinc-600 dark:text-zinc-400">{trip.activities.join(" · ")}</p>

      {differs && (
        <p className="mt-3 rounded-md bg-amber-50 px-3 py-2 text-sm text-amber-900 dark:bg-amber-950 dark:text-amber-200">
          {differs}
        </p>
      )}

      {pills.length > 0 && (
        <ul aria-label="Why this matches" className="mt-3 flex flex-wrap gap-2">
          {pills.map((pill) => (
            <li
              key={pill}
              className="rounded-full bg-emerald-50 px-3 py-1 text-sm text-emerald-900 dark:bg-emerald-950 dark:text-emerald-200"
            >
              {pill}
            </li>
          ))}
        </ul>
      )}

      <ul className="mt-3 list-disc space-y-1 pl-5 text-sm">
        {trip.highlights.map((highlight) => (
          <li key={highlight}>{highlight}</li>
        ))}
      </ul>

      <p className="mt-3 text-sm text-zinc-600 dark:text-zinc-400">
        {trip.accommodationSummary} · Groups up to {trip.maxGroupSize}
      </p>
      <p className="mt-2 text-base font-semibold">From {price.format(trip.fromPriceGbp)}</p>
    </article>
  );
}
