import type { User } from '@/api/users.api';
import { getUserFullName } from '@/api/users.api';
import type { Point } from '@/api/points.api';
import type { PointStatus } from '@/api/types';
import { pointStatusMap } from '@/components/status/statusMaps';

/** Опция селекта пользователя (id + отображаемое ФИО). */
export interface UserOption {
  id: string;
  label: string;
}

/** Преобразует список пользователей в опции селекта (id + ФИО). */
export function toUserOptions(users: User[] | undefined): UserOption[] {
  if (!users) return [];
  return users.map((u) => ({ id: u.id, label: getUserFullName(u) }));
}

/** Строит карту `id → ФИО` для резолва закреплений на экранах. */
export function buildUserNameMap(users: User[] | undefined): Record<string, string> {
  const map: Record<string, string> = {};
  if (!users) return map;
  for (const u of users) map[u.id] = getUserFullName(u);
  return map;
}

/** Все значения статуса точки (для фильтра/опций). */
export const POINT_STATUSES: PointStatus[] = ['new', 'active', 'suspended', 'archived'];

/** Ru-подпись статуса точки (из общей карты статусов). */
export function pointStatusLabel(status: PointStatus): string {
  return pointStatusMap[status]?.label ?? status;
}

/** Есть ли у точки валидные координаты. */
export function hasCoords(point: Pick<Point, 'lat' | 'lng'>): boolean {
  return Number.isFinite(point.lat as number) && Number.isFinite(point.lng as number);
}

/** Безопасно достаёт имя/телефон контакта (контакт может быть null/строкой). */
export function getContact(point: Pick<Point, 'contact'>): { name?: string; phone?: string } {
  const c = point.contact;
  if (!c || typeof c !== 'object') return {};
  return { name: typeof c.name === 'string' ? c.name : undefined, phone: typeof c.phone === 'string' ? c.phone : undefined };
}
