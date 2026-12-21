import type { ApiGrid, CourtColor } from './api';

export type Choice = { id: string; name: string; price: number; color?: CourtColor | null; tags?: string[] };

// Один и тот же корт должен быть свободен на протяжении всей игры.
export function quickSlots(grid: ApiGrid, length: number, first = 0) {
  const slots = new Map<number, Choice[]>();
  if (grid.dayOff || length < 1 || length > grid.maxHours) return slots;
  for (const court of grid.courts) {
    if (court.closed || court.isFootball) continue;
    const free = new Map(court.hours.filter(h => h.status === 'free').map(h => [h.hour, h]));
    for (const start of free.values()) {
      if (start.hour < first || start.maxRun < length) continue;
      let price = 0;
      let offset = 0;
      for (; offset < length; offset++) {
        const part = free.get(start.hour + offset);
        if (!part) break;
        price += part.price;
      }
      if (offset !== length) continue;
      const choices = slots.get(start.hour) ?? [];
      choices.push({ id: court.courtId, name: court.name, color: court.color, tags: court.tags, price });
      slots.set(start.hour, choices);
    }
  }
  return slots;
}
