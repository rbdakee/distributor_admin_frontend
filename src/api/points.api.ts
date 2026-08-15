import { http } from './http';
import {
  POINTS,
  pointById,
  pointActivate,
  pointSuspend,
  pointArchive,
  pointBlock,
  pointUnblock,
  pointLimit,
} from './endpoints';
import type { BlockReason, ListParams, Paginated, PointStatus } from './types';

/* ─────────────────────────── Доменные типы A7–A10 / A20 ───────────────────────────
 * Источник: openapi-admin.json (schemas TradePoint / CreateTradePointDto /
 * UpdateTradePointDto / BlockPointDto / UnblockPointDto / PatchLimitDto) +
 * endpoints_admin.md §4. Типизация ТОЛЕРАНТНАЯ — бэкенд может вернуть доп-поля
 * ([k:string]: unknown), а закрепления/контакт приходят в разных формах.
 *
 * ВАЖНО (контракт живого бэкенда vs. хендофф-промпт):
 * - Поле статуса жизненного цикла называется `pointStatus` (НЕ `status`).
 * - `salesRepId`/`supervisorId` — ПЛОСКИЕ id-строки; рядом приходят вложенные
 *   `salesRep`/`supervisor` `{id,fullName}` (P2-конвенция, BACKEND_RESPONSE §6).
 * - Чекап плоский: `checklistId` + `checkupFrequencyDays` (в create/update — вложенный
 *   `checkup{checklistId,frequencyDays}`).
 * - `debtMinor` в TradePoint НЕ приходит (долг — раздел дебиторки A19); оставлен
 *   опциональным на случай его появления. Фильтр `hasDebt` живой.
 */

/** Ссылка на пользователя `{ id, fullName }` (вложена рядом с salesRepId/supervisorId). */
export interface UserRef {
  id: string;
  fullName: string;
}

/** Контакт точки (имя/телефон). Оба поля опциональны. */
export interface PointContact {
  name?: string;
  phone?: string;
  [k: string]: unknown;
}

/**
 * Точка (TradePoint). Единый тип для списка и карточки — карточка возвращает ту же
 * схему. Обязательны id/name/pointStatus/salesBlocked; всё остальное nullable.
 */
export interface Point {
  id: string;
  companyId?: string;
  name: string;
  address?: string | null;
  region?: string | null;
  lat?: number | null;
  lng?: number | null;
  contact?: PointContact | null;
  salesRepId?: string | null;
  supervisorId?: string | null;
  /** Вложенное имя ТП `{ id, fullName }` (бэкенд встраивает, P2). */
  salesRep?: UserRef | null;
  /** Вложенное имя супервайзера `{ id, fullName }` (бэкенд встраивает, P2). */
  supervisor?: UserRef | null;
  checklistId?: string | null;
  checkupFrequencyDays?: number | null;
  defaultPaymentTermDays?: number | null;
  /** Жизненный цикл точки (common §7.5). */
  pointStatus: PointStatus;
  /** Флаг блокировки продаж (отдельная ось от статуса). */
  salesBlocked: boolean;
  blockReason?: BlockReason | null;
  /** Кредитный лимит — строка minor units. */
  creditLimitMinor?: string | null;
  /**
   * СВОЙ лимит просрочки точки — строка minor units (Wave 20, ADR D70).
   * `null` = своего лимита нет, действует лимит компании (`autoblockThresholds.debtMinor`).
   * Поле ТОЛЬКО ЧИТАЕТСЯ здесь: create/update точки его не принимают (см. CreatePointDto),
   * запись — единственным путём `PATCH /points/:id/limit`.
   */
  overdueLimitMinor?: string | null;
  /** Долг точки — строка minor units (если бэкенд отдаст в списке). */
  debtMinor?: string | null;
  createdAt?: string;
  updatedAt?: string;
  [k: string]: unknown;
}

/** Параметры списка точек: пагинация + фильтры (endpoints_admin.md §4). */
export interface PointsListParams extends ListParams {
  region?: string;
  supervisorId?: string;
  salesRepId?: string;
  status?: PointStatus;
  /** true → только точки с долгом > 0. */
  hasDebt?: boolean;
}

/** Вложенный чекап в create/update (`{checklistId, frequencyDays}`). */
export interface CheckupDto {
  checklistId?: string;
  frequencyDays?: number;
}

/**
 * Тело POST /points. Бэкенд требует только `name` (создаётся как `new`);
 * остальные поля заполняются для последующей активации.
 */
export interface CreatePointDto {
  name: string;
  address?: string;
  region?: string;
  lat?: number;
  lng?: number;
  contact?: PointContact;
  salesRepId?: string;
  supervisorId?: string;
  defaultPaymentTermDays?: number;
  checkup?: CheckupDto;
  [k: string]: unknown;
}

/** Тело PATCH /points/:id — те же реквизиты, все опциональны. */
export type UpdatePointDto = Partial<CreatePointDto>;

/** Тело block/unblock — основание (unblock: обязателен, иначе 422 REASON_REQUIRED). */
export interface PointReasonDto {
  reason?: string;
}

/**
 * Тело PATCH /points/:id/limit — оба лимита точки (minor-строки) + основание.
 *
 * `creditLimitMinor` ОБЯЗАТЕЛЕН всегда (Wave 20 §0): ручка одна на два лимита, и без
 * кредитного лимита в теле придёт 422 VALIDATION. Слать нужно АКТУАЛЬНОЕ значение
 * карточки точки — иначе устаревшее число затрёт живой кредитный лимит.
 *
 * `overdueLimitMinor` (Wave 20, ADR D70) — три состояния, различаются НАЛИЧИЕМ ключа:
 * - ключа нет            → лимит просрочки точки не трогаем;
 * - `null`               → сброс на фолбэк (действует лимит компании);
 * - minor-строка         → свой лимит точки.
 * Это ЕДИНСТВЕННЫЙ путь записи лимита просрочки: ручки реквизитов точки поле молча
 * отбрасывают (`whitelist: true`), возвращая при этом успешный ответ.
 */
export interface PointLimitDto {
  creditLimitMinor: string;
  overdueLimitMinor?: string | null;
  reason?: string;
}

/**
 * API-слой раздела «Точки» (A7–A9, A20). Имена методов
 * (list/get/create/update/activate/suspend/archive/block/unblock/limit) стабильны.
 */
export const pointsApi = {
  list: (params?: PointsListParams) =>
    http.get<Paginated<Point>>(POINTS, { params }).then((r) => r.data),
  get: (id: string) => http.get<Point>(pointById(id)).then((r) => r.data),
  create: (dto: CreatePointDto) => http.post<Point>(POINTS, dto).then((r) => r.data),
  update: (id: string, dto: UpdatePointDto) =>
    http.patch<Point>(pointById(id), dto).then((r) => r.data),
  /** new→active И suspended→active; при незаполненных полях → 422 POINT_REQUIRED_FIELDS. */
  activate: (id: string) => http.post<Point>(pointActivate(id)).then((r) => r.data),
  suspend: (id: string, dto?: PointReasonDto) =>
    http.post<Point>(pointSuspend(id), dto).then((r) => r.data),
  archive: (id: string, dto?: PointReasonDto) =>
    http.post<Point>(pointArchive(id), dto).then((r) => r.data),
  /** Заблокировать продажи (reason → аудит). */
  block: (id: string, dto?: PointReasonDto) =>
    http.post<Point>(pointBlock(id), dto).then((r) => r.data),
  /** Снять блокировку — reason ОБЯЗАТЕЛЕН (без него 422 REASON_REQUIRED). */
  unblock: (id: string, dto?: PointReasonDto) =>
    http.post<Point>(pointUnblock(id), dto).then((r) => r.data),
  /** Изменить кредитный лимит — дока §4: PATCH (исправлено с post). */
  limit: (id: string, dto: PointLimitDto) =>
    http.patch<Point>(pointLimit(id), dto).then((r) => r.data),
};
