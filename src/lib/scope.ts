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
  'points.lifecycle', // create/update/activate/suspend/archive точки (A7–A9) — admin
  'warehouse.manage', // создание/правка/корректировка складов (A21) — admin
]);

/**
 * Действия с ЯВНЫМ списком ролей — для случаев «не admin-only, но и не всем».
 *
 * Нужна отдельно от {@link ADMIN_ONLY_ACTIONS}, потому что «нет в admin-only» у нас означает
 * «разрешено всем прочим ролям», включая warehouse. Здесь права раздаются точечно.
 *
 * `points.limitBlock` — кредитный лимит и блокировка/разблокировка продаж точки
 * (`PATCH /points/:id/limit`, `POST /points/:id/block|unblock`; экраны A8 и A20).
 * Открыто admin + supervisor (решение владельца 2026-07-30): supervisor управляет лимитами и
 * блокировками в своём скоупе. Сужение до его точек делает бэкенд; warehouse к точкам не привязан.
 * Остальной lifecycle точки (activate/suspend/archive/создание/правка) остаётся admin-only выше.
 *
 * ВНИМАНИЕ: бэкенд на момент правки ещё держит `@Roles(admin)` на этих трёх мутациях —
 * до его промоута supervisor получит 403 (`SCOPE_FORBIDDEN`/`FORBIDDEN`). Запрос отправлен:
 * `handoffs/BACKEND_REQUEST_supervisor-limits-and-debtors-blocked.md` (R1). Если промоут затянется —
 * убрать 'supervisor' из списка ниже (одна правка, гейты экранов не трогать).
 */
const ACTION_ROLES: Readonly<Record<string, readonly WebRole[]>> = {
  'points.limitBlock': ['admin', 'supervisor'],
  /**
   * `warehouse.correctTransfer` — сцепленная корректировка перемещения склад↔ТП
   * (`POST /warehouses/:id/correct-transfer`, Wave 14). Открыто admin + warehouse
   * решением бэкенда (ADR D54): кладовщик правит СБАЛАНСИРОВАННОЕ перемещение, итог
   * учёта не меняется. Односторонняя правка склада (`warehouse.manage`) — по-прежнему
   * только admin, поэтому право нужно отдельным ключом, а не расширением существующего.
   */
  'warehouse.correctTransfer': ['admin', 'warehouse'],
};

/**
 * Разрешено ли действие роли.
 * Сначала — явная карта ролей {@link ACTION_ROLES} (точечные права). Затем: admin — суперсет,
 * всё разрешено; прочие роли — запрещены для admin-only действий из {@link ADMIN_ONLY_ACTIONS},
 * остальное по умолчанию разрешено (точечные ограничения добивает бэкенд 403).
 * Без роли (`null`) — всё запрещено.
 */
export function canDo(action: string, role: WebRole | null): boolean {
  if (role === null) return false;
  const explicit = ACTION_ROLES[action];
  if (explicit) return explicit.includes(role);
  if (role === 'admin') return true;
  return !ADMIN_ONLY_ACTIONS.has(action);
}
