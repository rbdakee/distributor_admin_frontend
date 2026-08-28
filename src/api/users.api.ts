import { http } from './http';
import {
  USERS,
  userById,
  userResetPassword,
  userDeactivate,
  userActivate,
  userAssignments,
} from './endpoints';
import type { FieldRole, ListParams, Paginated, Role, UserStatus } from './types';

/* ─────────────────────────── Доменные типы A28 ───────────────────────────
 * Источник: openapi-admin.json (schemas User / CreateAdminUserDto /
 * UpdateAdminUserDto / SetAssignmentsDto / ReasonDto) + endpoints_admin.md §5.
 * Типизация ТОЛЕРАНТНАЯ — бэкенд может вернуть доп-поля ([k:string]: unknown).
 */

/** Ссылка на роль в ответах пользователя (объект `{id,name}`). */
export interface UserRoleRef {
  id: number;
  name: Role;
  [k: string]: unknown;
}

/** Ссылка на статус пользователя (объект `{id,name}`); name — `active`/`inactive`. */
export interface UserStatusRef {
  id: number;
  name: UserStatus | string;
  [k: string]: unknown;
}

/**
 * Пользователь компании (A28). РЕАЛЬНАЯ форма живого бэкенда: имя приходит
 * раздельно (`firstName`/`lastName`), единого `fullName` в ответе НЕТ; роль и
 * статус — вложенные объекты `{id,name}`. ТП заводятся по `phone`+`iin`,
 * веб-роли — по `email`.
 */
export interface User {
  id: string;
  email?: string;
  phone?: string;
  companyId?: string;
  iin?: string;
  provider?: string;
  firstName?: string;
  lastName?: string;
  /** Может прийти как объект `{id,name}` (бэкенд) или строкой — оба варианта. */
  role?: UserRoleRef | string;
  status?: UserStatusRef | string;
  createdAt?: string;
  updatedAt?: string;
  deletedAt?: string | null;
  /**
   * Подроль полевого сотрудника (Wave 26, ADR D84): `expeditor` | `preseller` | `null`.
   * Приходит в списке, карточке и ответах мутаций. `null` = подроль не назначена; в
   * режиме `split` эффективная подроль такого ТП — `expeditor` (подставлять этот дефолт
   * в форму НЕ нужно: `null` и `expeditor` в базе различаются, а действуют одинаково).
   */
  fieldRole?: FieldRole | null;
  supervisedRepIds?: string[]; // набор закреплённых ТП (только в GET /users/:id)
  warehouseIds?: string[]; // набор закреплённых складов (только в GET /users/:id)
  [k: string]: unknown;
}

/** Параметры списка пользователей: пагинация + фильтр по роли. */
export interface UsersListParams extends ListParams {
  /** Числовой id роли: admin=2, supervisor=3, warehouse=4, sales_rep=5. */
  roleId?: number;
}

/**
 * Создание ТП (sales_rep): пароль не задаётся (первый вход — сам ТП).
 * `supervisorId` — закрепление supervisor→ТП; `pointIds` — точки компании.
 */
export interface CreateSalesRepDto {
  role: 'sales_rep';
  fullName: string;
  phone: string;
  iin: string;
  /**
   * Подроль (Wave 26, D84) — ТОЛЬКО у `sales_rep`; подроль веб-роли → `422 VALIDATION`
   * с `errors: { fieldRole: 'VALIDATION' }`. Гард НЕ смотрит на режим компании: в
   * `unified` значение принимается и хранится, просто не действует.
   */
  fieldRole?: FieldRole;
  supervisorId?: string;
  /**
   * ⚠ Проставляет точкам `salesRepId` (экспедитора) — ДАЖЕ когда создаётся сотрудник
   * с `fieldRole: 'preseller'` (Wave 26 §4.1, развилка вынесена владельцу бэкенда).
   * Назначить преселлером можно только через карточку точки (A9), по одной.
   */
  pointIds?: string[];
}

/** Создание веб-роли (admin/supervisor/warehouse): по email, инвайт-письмо. */
export interface CreateWebUserDto {
  role: 'admin' | 'supervisor' | 'warehouse';
  fullName: string;
  email: string;
}

/** Тело POST /users (ТП ИЛИ веб-роль). */
export type CreateUserDto = CreateSalesRepDto | CreateWebUserDto;

/** Тело PATCH /users/:id — изменение данных/роли (все поля опциональны). */
export interface UpdateUserDto {
  role?: Role;
  fullName?: string;
  email?: string;
  phone?: string;
  iin?: string;
  /**
   * Подроль (Wave 26, D84) — три состояния ключа: нет → не меняем; `null` → снять
   * (гардом не отбивается никогда, идемпотентно); значение → назначить.
   *
   * Роль для гарда берётся ТА, ЧТО БУДЕТ ПОСЛЕ ПАТЧА: один запрос не может одновременно
   * перевести сотрудника в веб-роль и выдать ему полевую подроль.
   *
   * ⚠ Уход из полевой роли СНИМАЕТ подроль даже без этого ключа в теле: вернули человека
   * в ТП — назначайте подроль заново.
   */
  fieldRole?: FieldRole | null;
  [k: string]: unknown;
}

/**
 * Replace-set закреплений по РОЛИ целевого: supervisor → `supervisedRepIds`
 * (sales_rep компании), warehouse → `warehouseIds` (склады). Атомарная
 * перезапись набора (PUT).
 */
export interface AssignmentsDto {
  supervisedRepIds?: string[];
  warehouseIds?: string[];
}

/** Тело опасных/аудируемых действий: основание (deactivate — обязательно). */
export interface ReasonDto {
  reason?: string;
}

/**
 * API-слой раздela «Пользователи и роли» (A28). Имена методов
 * (list/get/create/update/resetPassword/deactivate/activate/assignments)
 * стабильны — на них завязаны другие фичи.
 */
export const usersApi = {
  // Сигнатура list осталась `list(params?: ListParams)` — её импортируют другие
  // фичи (Точки). `UsersListParams` (с `roleId`) присваивается в `ListParams`.
  list: (params?: ListParams) =>
    http.get<Paginated<User>>(USERS, { params }).then((r) => r.data),
  get: (id: string) => http.get<User>(userById(id)).then((r) => r.data),
  create: (dto: CreateUserDto) => http.post<User>(USERS, dto).then((r) => r.data),
  update: (id: string, dto: UpdateUserDto) =>
    http.patch<User>(userById(id), dto).then((r) => r.data),
  /** ТП → сброс пароля (повторный первый вход); веб → письмо сброса. 204. */
  resetPassword: (id: string, dto?: ReasonDto) =>
    http.post<void>(userResetPassword(id), dto).then((r) => r.data),
  /** Деактивация — ОПАСНОЕ: `reason` обязателен (без него 422 REASON_REQUIRED). */
  deactivate: (id: string, dto: ReasonDto) =>
    http.post<User>(userDeactivate(id), dto).then((r) => r.data),
  /** Активация — `reason` опционален. */
  activate: (id: string, dto?: ReasonDto) =>
    http.post<User>(userActivate(id), dto).then((r) => r.data),
  /** Replace-set закреплений. 204. */
  assignments: (id: string, dto: AssignmentsDto) =>
    http.put<void>(userAssignments(id), dto).then((r) => r.data),
};

/* ─────────────────────────── Хелперы домена A28 ─────────────────────────── */

/** Числовые id ролей (для фильтра `?roleId=` и create). */
export const ROLE_IDS = {
  admin: 2,
  supervisor: 3,
  warehouse: 4,
  sales_rep: 5,
} as const satisfies Record<Exclude<Role, 'superadmin'>, number>;

/** Читаемое ru-имя роли по коду. */
export const ROLE_LABELS: Record<string, string> = {
  admin: 'Администратор',
  supervisor: 'Супервайзер',
  warehouse: 'Склад',
  sales_rep: 'Торговый представитель',
  superadmin: 'Суперадмин',
};

/**
 * Читаемая ru-подпись подроли (Wave 26, D84). `null`/не задана — «Экспедитор» с пометкой,
 * потому что эффективная подроль такого ТП в режиме `split` именно экспедиторская, но в
 * базе значения нет и путать эти два состояния не стоит.
 */
export function getFieldRoleLabel(fieldRole: FieldRole | null | undefined): string {
  if (fieldRole === 'preseller') return 'Преселлер';
  if (fieldRole === 'expeditor') return 'Экспедитор';
  return 'Не задана';
}

/** Извлекает код роли (`admin`/`sales_rep`/…) из объекта или строки. */
export function getUserRoleName(user: Pick<User, 'role'>): string | undefined {
  const { role } = user;
  if (typeof role === 'string') return role;
  return role?.name;
}

/** Читаемое имя роли пользователя (фолбэк — сам код или прочерк). */
export function getUserRoleLabel(user: Pick<User, 'role'>): string {
  const name = getUserRoleName(user);
  if (!name) return '—';
  return ROLE_LABELS[name] ?? name;
}

/** Нормализует статус пользователя к `active`/`inactive` (для бейджа). */
export function getUserStatus(user: Pick<User, 'status'>): UserStatus {
  const { status } = user;
  const name = typeof status === 'string' ? status : status?.name;
  return name === 'inactive' ? 'inactive' : 'active';
}

/** Активен ли пользователь. */
export function isUserActive(user: Pick<User, 'status'>): boolean {
  return getUserStatus(user) === 'active';
}

/** Собирает отображаемое ФИО из `firstName`/`lastName` (фолбэк — email/phone). */
export function getUserFullName(user: User): string {
  // Единого `fullName` в ответе бэкенда нет (см. интерфейс User) — собираем из частей.
  const parts = [user.firstName, user.lastName].filter(Boolean).join(' ').trim();
  if (parts) return parts;
  return user.email || user.phone || '—';
}
