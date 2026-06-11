/**
 * Утилиты пагинации и парсинга query для MSW-хендлеров полевых экранов.
 * Все списки отдаются в форме `{ data, hasNextPage }` (Paginated<T>, common §3.2).
 */

import type { Paginated } from '@/api/types';

/** Дефолтный размер страницы списков (контракт — limit по умолчанию 50). */
export const DEFAULT_LIMIT = 50;

/** Достаёт целое из query (page/limit) с дефолтом и нижней границей. */
export function intParam(url: URL, key: string, fallback: number): number {
  const raw = url.searchParams.get(key);
  if (raw == null) return fallback;
  const n = Number.parseInt(raw, 10);
  return Number.isFinite(n) && n > 0 ? n : fallback;
}

/**
 * Пагинирует массив по query-параметрам `page`/`limit` (1-based page).
 * `hasNextPage` — есть ли элементы за текущим окном.
 */
export function paginate<T>(items: T[], url: URL): Paginated<T> {
  const page = intParam(url, 'page', 1);
  const limit = intParam(url, 'limit', DEFAULT_LIMIT);
  const start = (page - 1) * limit;
  const end = start + limit;
  return { data: items.slice(start, end), hasNextPage: end < items.length };
}
