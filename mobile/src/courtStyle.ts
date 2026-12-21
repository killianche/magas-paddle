import type { CourtColor } from './api';

// Подтверждённая схема клуба (docs/OPEN-QUESTIONS.md, Q1 и Q60).
// Расписание иногда приходит без оформления. Настройки клуба имеют приоритет.
const green = { key: 'green', name: 'Зелёный', hex: '#2E9A55' };
const blue = { key: 'blue', name: 'Синий', hex: '#2F6FD0' };
const surfaces: Record<string, CourtColor> = {
  c1: blue, c2: green, c3: blue, c4: green, c5: blue, c6: blue,
};

export function withCourtStyle<T extends {
  id?: string; courtId?: string; isFootball: boolean; color?: CourtColor | null; tags?: string[];
}>(court: T): T {
  const id = court.courtId ?? court.id ?? '';
  if (court.isFootball || !Object.hasOwn(surfaces, id)) return court;
  const tags = id === 'c1' ? ['Ультраширокий'] : id === 'c5' ? ['Одиночный'] : [];
  return { ...court, color: court.color ?? surfaces[id], tags: court.tags?.length ? court.tags : tags };
}

export const isSingle = (tags: string[] = []) =>
  tags.some(t => /^(одиноч|узк|сингл|single|1\s*(на|х|x|×|vs)\s*1)/i.test(t.trim()));

export const isWide = (tags: string[] = []) =>
  !isSingle(tags) && tags.some(t => /^(ультра|ultra|широк)/i.test(t.trim()));
