/**
 * Все базовые DTO и перечисления Admin Web.
 * Источник правды по enum — `endpoints_common.md §7` (план §6.1); по auth-DTO —
 * `endpoints_admin.md §1`. Это общий файл типов — его импортируют все фичи/фазы.
 *
 * Типизация толерантная: серверные ответы могут содержать дополнительные поля,
 * поэтому доменные сущности допускают `[k: string]: unknown`.
 */

/* ─────────────────────────── Перечисления (план §6.1 / common §7) ─────────────────────────── */

/** Роли (`roles`, int 1..5). Логин в Admin Web — admin/supervisor/warehouse. */
export type Role = 'admin' | 'supervisor' | 'warehouse' | 'sales_rep' | 'superadmin';

/** Технический статус синхронизации объекта с мобильного (common §7.2). */
export type SyncStatus = 'offline' | 'sending' | 'synced' | 'error';

/** Бизнес-статус доставки заказа (common §7.3). */
export type OrderStatus = 'new' | 'shipped' | 'rejected';

/** Статус запроса на денежный возврат (common §7.4). */
export type CashRefundStatus = 'requested' | 'in_progress' | 'done' | 'rejected';

/** Жизненный цикл точки (common §7.5). Отдельная ось — флаг `salesBlocked`. */
export type PointStatus = 'new' | 'active' | 'suspended' | 'archived';

/**
 * Происхождение точки (common §7.5, Wave 27 D90): третья ось состояния точки, независимая
 * от `pointStatus` и от блокировки. `field` + `pointStatus: 'new'` = заявка с поля, ждущая
 * решения офиса. Ось неизменяема: подтверждённая заявка остаётся `field` навсегда.
 */
export type PointOrigin = 'office' | 'field';

/**
 * Подроль полевого сотрудника (Wave 26, D84). НЕ роль: `role` остался `sales_rep`, права и
 * гварды не менялись. Действует только когда режим компании — `split`.
 */
export type FieldRole = 'expeditor' | 'preseller';

/**
 * Режим полевой работы компании (Wave 26, D84) — операционный ключ настроек A29.
 * `split` — деление на экспедиторов и преселлеров действует (стандарт У ВСЕХ компаний);
 * `unified` — деления нет, у компании один «общий ТП» со всем инструментарием.
 */
export type FieldMode = 'split' | 'unified';

/** Причина блокировки продаж точки (common §7.6). */
export type BlockReason = 'auto_debt' | 'auto_overdue' | 'auto_limit' | 'manual';

/** Статус компании (common §7.7). */
export type CompanyStatus = 'active' | 'suspended' | 'closed';

/** Статус сотрудника/пользователя (common §7.8). */
export type UserStatus = 'active' | 'inactive';

/** Тип/прогресс визита (common §7.9). */
export type VisitType = 'full' | 'light' | 'repeat' | 'unplanned';

/** Тип документа (common §7.10). */
export type DocType =
  | 'sale'
  | 'order'
  | 'delivery'
  | 'return'
  | 'payment'
  | 'cash_handout'
  | 'cash_refund_request';

/** Способ оплаты (common §7.11). */
export type PaymentMethod = 'cash' | 'kaspi';

/** Причина возврата (common §7.12). */
export type ReturnReason = 'defect' | 'expired' | 'regrade' | 'unsold';

/** Тип вопроса чек-листа (common §7.15; канон — `select`, не `single_choice`). */
export type ChecklistFieldType = 'yes_no' | 'select' | 'number' | 'comment';

/** Aging-диапазоны дебиторки (common §7.16). */
export type AgingBucket = '0-7' | '8-14' | '15-30' | '31-60' | '60+';

/** Статус обучения по блоку (common §7.17). */
export type TrainingStatus = 'not_started' | 'in_progress' | 'passed';

/** Источник значения конфига (common §7.18). */
export type ConfigSource = 'standard' | 'override';

/** Типы движений склада (common §7.13). */
export type WarehouseMovement = 'issue_to_rep' | 'shipment' | 'receipt' | 'correction';

/**
 * Типы движений товара у ТП (common §7.13). С Wave 14 их ВОСЕМЬ вместо шести —
 * тип движения говорит, КАКОЙ счётчик оно двинуло:
 * `load`/`sale`/`delivery`/`handover`/`correction` → `onHand`;
 * `return`/`handover_return`/`correction_return` → `toReturn`.
 *
 * ⚠ `return` (возврат от клиента) больше НЕ увеличивает остаток машины: бракованный,
 * просроченный и пересортный товар нельзя продать заново.
 */
export type VanMovement =
  | 'load'
  | 'sale'
  | 'delivery'
  | 'return'
  | 'handover'
  | 'handover_return'
  | 'correction'
  | 'correction_return';

/** Типы движений наличных ТП (common §7.13). */
export type CashMovementType = 'payment_in' | 'refund_out' | 'deposit' | 'correction';

/**
 * Типы движений кассы компании (A30, Wave 14 + `payment_in` в Wave 19). Значения —
 * snake_case, ровно шесть; это же значение уходит в query-фильтр `?type=`
 * (под `@IsEnum` — кривое даёт 422).
 *
 * ⚠ `refundOut`/`paymentIn` в camelCase существуют ТОЛЬКО как ключи объекта `byType`
 * в ответе сверки (ключи ответов — camelCase, значения enum — snake_case).
 * В query нужны `refund_out` / `payment_in`.
 */
export type CashDeskMovementType =
  | 'collection'
  | 'income'
  | 'expense'
  | 'refund_out'
  | 'payment_in'
  | 'correction';

/**
 * Вид денег в кассе компании — «карман» (Wave 19, ADR D68). НЕ новый реестр:
 * вторая ось у той же кассы A30. `cash` — наличные (как было), `noncash` — безнал
 * (kaspi-оплаты клиентов и удалённые возвраты).
 *
 * ⚠ У каждого кармана своя сверка и свой запрет минуса — соседний остаток не помогает.
 */
export type CashDeskKind = 'cash' | 'noncash';

/** Типы движений дебиторки (common §7.13). */
export type ReceivableMovement = 'sale' | 'delivered_order' | 'return' | 'payment' | 'correction';

/* ─────────────────────────── Пагинация и общие query-параметры ─────────────────────────── */

/** Бесконечная пагинация (common §3.2): данные + флаг наличия следующей страницы (без `total`). */
export interface Paginated<T> {
  data: T[];
  hasNextPage: boolean;
}

/**
 * Общие параметры списков (пагинация + сортировка + произвольные фильтры).
 * Конкретные фильтры доменов расширяют тип через `[k: string]: unknown`.
 */
export interface ListParams {
  page?: number;
  limit?: number;
  sort?: string;
  order?: 'asc' | 'desc';
  [k: string]: unknown;
}

/* ─────────────────────────── Ошибки (common §4) ─────────────────────────── */

/**
 * Нормализованная ошибка API.
 * `errors` — карта `поле → ключ-причина` для react-hook-form `setError`.
 * `code` — машинный домен-код (может отсутствовать при чисто полевой валидации).
 */
export interface ApiError {
  status: number;
  code?: string;
  errors?: Record<string, string>;
  message: string;
  /**
   * Сырой текст бэкенда (до подмены словарём кодов) — если он пригоден для показа.
   * Нужен там, где один код покрывает разные причины: например `422 VALIDATION` на
   * превышении лимитов контента обучения объясняет проблему точнее любого словарного текста.
   */
  serverMessage?: string;
}

/* ─────────────────────────── Auth DTO (endpoints_admin §1) ─────────────────────────── */

/** Ссылка на роль (справочник `roles`, int + код). */
export interface RoleRef {
  id: number;
  name: Role;
}

/** Компания пользователя (вложена в ответы /auth/login и /auth/me; имя — для шапки). */
export interface Company {
  id: string;
  name: string;
  status: CompanyStatus;
}

/**
 * Профиль веб-пользователя Admin Web (admin/supervisor/warehouse).
 * РЕАЛЬНАЯ форма живого бэкенда (`/auth/login` и `/auth/me` идентичны):
 * приходят `companyId` (строка) + `firstName`/`lastName` + вложенный
 * `company {id,name,status}` (P1-фикс бэкенда — теперь company отдаётся в обоих ответах).
 * `company` и `companyId` оставлены опциональными для защиты от старых/частичных ответов.
 * Имя компании показываем в меню профиля (иконка пользователя в шапке).
 */
export interface AdminUser {
  id: string;
  email: string;
  role: RoleRef;
  /** Id компании (дублирует `company.id`; бэкенд отдаёт оба поля). */
  companyId?: string;
  firstName?: string;
  lastName?: string;
  /** Доки обещали единое поле — оставлено опциональным на случай его появления. */
  fullName?: string;
  /** Вложенная компания {id,name,status} — приходит из /auth/login и /auth/me. */
  company?: Company;
  phone?: string;
  /** Статус пользователя: объект `{id,name}` (бэкенд всегда шлёт объект). */
  status?: { id: number; name: string };
  createdAt?: string;
  updatedAt?: string;
  [k: string]: unknown;
}

/** Тело входа веб-пользователя (email + пароль). */
export interface AuthEmailLoginDto {
  email: string;
  password: string;
}

/** Тело refresh. */
export interface AuthRefreshDto {
  refreshToken: string;
}

/** Тело «забыл пароль». */
export interface ForgotPasswordDto {
  email: string;
}

/** Тело сброса пароля по hash из письма. */
export interface ResetPasswordDto {
  hash: string;
  password: string;
}

/** Тело правки своего профиля (`PATCH /auth/me`). Бэкенд принимает только firstName/lastName. */
export type UpdateMeDto = Partial<{
  firstName: string;
  lastName: string;
  [k: string]: unknown;
}>;

/** Ответ логина: пара токенов + срок + профиль. */
export interface LoginResponseDto {
  token: string;
  refreshToken: string;
  /** Абсолютное время истечения access-токена, мс (epoch). */
  tokenExpires: number;
  user: AdminUser;
}

/** Ответ refresh: новая пара токенов + срок (без профиля). */
export interface RefreshResponseDto {
  token: string;
  refreshToken: string;
  tokenExpires: number;
}
