import type { User } from '@/api/users.api';
import { getUserFullName } from '@/api/users.api';

/**
 * Строит карту `id → ФИО` ТП для резолва имени в списке/карточке наличных.
 * TODO(P2): убрать после того, как бэкенд начнёт встраивать `salesRep.fullName`.
 */
export function buildRepNameMap(users: User[] | undefined): Record<string, string> {
  const map: Record<string, string> = {};
  if (!users) return map;
  for (const u of users) map[u.id] = getUserFullName(u);
  return map;
}

/** Признак «нужно внимание»: minor-строка строго больше нуля (для подсветки «к сдаче»). */
export function isPositiveMinor(minor: string): boolean {
  const compact = (minor ?? '').trim().replace(/\s/g, '');
  if (!/^-?\d+$/.test(compact)) return false;
  try {
    return BigInt(compact) > 0n;
  } catch {
    return false;
  }
}

/** Признак расхождения: minor-строка ≠ '0' (учитывая знак и форматирование). */
export function isNonZeroMinor(minor: string): boolean {
  const compact = (minor ?? '').trim().replace(/\s/g, '');
  if (!/^-?\d+$/.test(compact)) return false;
  try {
    return BigInt(compact) !== 0n;
  } catch {
    return false;
  }
}
