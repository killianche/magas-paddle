import type { ApiGrid, CourtColor } from './api';

const views = {
  blue: ['c1', 'c3', 'c5', 'c6'],
  green: ['c2', 'c4'],
} as const;

export type PanoramaId = (typeof views)[keyof typeof views][number];

// Keep the court's own angle unless the club changes the surface.
export function panoramaId(id: string, color?: CourtColor | null): PanoramaId {
  const matching = color?.key === 'green' ? views.green : views.blue;
  return matching.find(key => key === id) ?? matching[0];
}

export function cardRate(row: ApiGrid['courts'][number], dayOff = false) {
  if (row.closed || dayOff) return null;
  const prices = row.hours.filter(h => h.status === 'free' && h.price > 0).map(h => h.price);
  return prices.length
    ? { price: Math.min(...prices), variable: prices.some(p => p !== prices[0]) }
    : null;
}
