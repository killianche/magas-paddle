export type CoverVisit = { hour: number; index: number };

// Advance once on a visit in a new hour, even after several days away.
export function coverForVisit(previous: CoverVisit | null, now: number, count: number): CoverVisit {
  const hour = Math.floor(now / 3_600_000);
  if (!previous || !Number.isSafeInteger(previous.hour) || !Number.isInteger(previous.index)
    || previous.index < 0 || previous.index >= count) return { hour, index: 0 };
  if (previous.hour === hour) return previous;
  return { hour, index: (previous.index + 1) % count };
}
