/**
 * Видимость по роли в Admin Web (план §2.2, §7).
 *
 * В Admin Web логинятся 3 офисные роли: admin / supervisor / warehouse.
 * `sales_rep` (ТП) — Mobile-only, `superadmin` — другой кабинет; обе для веб-скоупа
 * трактуются как «неприменимо» (`null`).
 *
 * UI прячет недоступное заранее, но ПОСЛЕДНЯЯ ИНСТАНЦИЯ — бэкенд (403 SCOPE_FORBIDDEN /
 * 404 для чужого тенанта). Эти хелперы — только про показ меню/кнопок, не про безопасность.
 */

import type { AdminUser } from '@/api/types';

/** Роли, реально работающие в Admin Web. */
export type WebRole = 'admin' | 'supervisor' | 'warehouse';

const WEB_ROLES: readonly WebRole[] = ['admin', 'supervisor', 'warehouse'];

/**
 * Извлекает веб-роль из профиля. `sales_rep`/`superadmin`/отсутствие пользователя → `null`
 * (для Admin Web роль неприменима).
 */
export function getRole(user: AdminUser | null): WebRole | null {
  const name = user?.role?.name;
  if (name && (WEB_ROLES as readonly string[]).includes(name)) {
    return name as WebRole;
  }
  return null;
}

export function isAdmin(role: WebRole | null): boolean {
  return role === 'admin';
}

export function isSupervisor(role: WebRole | null): boolean {
  return role === 'supervisor';
}

export function isWarehouse(role: WebRole | null): boolean {
  return role === 'warehouse';
}

/** Видна ли сущность роли: входит ли `role` в список разрешённых. `null` (нет роли) → не видно. */
export function canSee(roles: WebRole[], role: WebRole | null): boolean {
  if (role === null) return false;
  return roles.includes(role);
}

/**
 * Карта admin-only действий (план §2.2): управление аккаунтами, касса, аудит, системные
 * настройки, очередь денежных возвратов и точечные корректировки точек/складов — только admin.
 *
 * Подход «деньги/наличие/чувствительное → admin»; supervisor и warehouse — операционные роли
 * без доступа к этим действиям. Действия НЕ из карты считаем разрешёнными для admin (суперсет),
 * а для остальных ролей точечные права раздаёт уже конкретный экран/бэкенд.
 */
const ADMIN_ONLY_ACTIONS: ReadonlySet<string> = new Set([
  'users.manage', // создание/правка/деактивация веб-пользователей и ТП (A28)
  'cash.view', // наличные у ТП (A23) — admin
  'audit.view', // журнал аудита (A25) — admin
  'settings.edit', // системные настройки (A29) — admin
  'cashRefunds.manage', // очередь денежных возвратов (A16) — admin
  'points.lifecycle', // activate/suspend/archive/block/unblock/limit точки (A8) — admin
  'warehouse.manage', // создание/правка/корректировка складов (A21) — admin
]);

/**
 * Разрешено ли действие роли.
 * admin — суперсет: всё разрешено. Прочие роли — запрещены для admin-only действий из карты;
 * остальное по умолчанию разрешено (точечные ограничения добивает бэкенд 403).
 * Без роли (`null`) — всё запрещено.
 */
export function canDo(action: string, role: WebRole | null): boolean {
  if (role === null) return false;
  if (role === 'admin') return true;
  return !ADMIN_ONLY_ACTIONS.has(action);
}
