const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];

/** Formats two ISO dates as "5–12 Jun", or "28 Aug – 2 Sep" when they cross months. */
export function formatRange(start: string, end: string) {
  const [, startMonth, startDay] = start.split("-").map(Number);
  const [, endMonth, endDay] = end.split("-").map(Number);
  return startMonth === endMonth
    ? `${startDay}–${endDay} ${MONTHS[startMonth - 1]}`
    : `${startDay} ${MONTHS[startMonth - 1]} – ${endDay} ${MONTHS[endMonth - 1]}`;
}
