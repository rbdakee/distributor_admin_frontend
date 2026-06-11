import { http } from './http';
import {
  WAREHOUSES,
  warehouseById,
  warehouseStock,
  warehouseMovements,
  warehouseIssue,
  warehouseReceipt,
  warehouseCorrect,
} from './endpoints';
import type { ListParams, Paginated, WarehouseMovement } from './types';

/**
 * API-слой раздела «Склады и остатки» (A21).
 *
 * Контракт — endpoints_admin.md §8 + живой бэкенд (Wave 2). Доменные типы держим
 * ТОЛЕРАНТНЫМИ (`[k: string]: unknown`) — дополнительные серверные поля не должны
 * ломать типизацию. Все количества — СТРОКИ в минимальных целых единицах (`*Minor`).
 */

/* ─────────────────────────── Доменные типы ─────────────────────────── */

/**
 * Склад компании. Координаты — числа (бэкенд отдаёт number); `note` nullable;
 * `archived` — soft-delete (архив/восстановление через `PATCH { archived }`).
 */
export interface Warehouse {
  id: string;
  companyId?: string;
  name: string;
  address?: string | null;
  region?: string | null;
  lat?: number | null;
  lng?: number | null;
  note?: string | null;
  archived: boolean;
  createdAt?: string;
  updatedAt?: string;
  [k: string]: unknown;
}

/** Строка сверки остатков по товару. Все числовые поля — строки minor-единиц. */
export interface WarehouseStockItem {
  productId: string;
  /** Имя товара (бэкенд встраивает в ответ stock). */
  name?: string;
  /** Принято (приёмки). */
  received: string;
  /** Выдано ТП. */
  issuedToRep: string;
  /** Отгружено по заказам. */
  shipped: string;
  /** Ожидаемый остаток (received − issuedToRep − shipped). */
  expected: string;
  /** Фактический остаток. */
  actual: string;
  /** Расхождение (actual − expected); '0' → сходится. */
  mismatch: string;
  [k: string]: unknown;
}

/** Ответ `GET /warehouses/:id/stock`: позиции сверки + флаг расхождений. */
export interface WarehouseStock {
  warehouseId: string;
  items: WarehouseStockItem[];
  hasMismatch: boolean;
  [k: string]: unknown;
}

/**
 * Запись журнала движений склада. Поля защищены опциональностью — живой бэкенд
 * отдаёт и `qtyMinor`, и `deltaMinor` (последнее — знаковое); `name` может
 * отсутствовать (тогда резолвим по справочнику товаров).
 */
export interface WarehouseMovementItem {
  id: string;
  type: WarehouseMovement;
  productId?: string;
  /** Имя товара (если встроено бэкендом). */
  name?: string;
  /** Количество движения (строка minor). */
  qtyMinor?: string;
  /** Знаковая дельта остатка (строка minor; для корректировок). */
  deltaMinor?: string;
  reason?: string | null;
  createdAt?: string;
  [k: string]: unknown;
}

/* ─────────────────────────── DTO мутаций ─────────────────────────── */

/** Тело создания склада (`POST /warehouses`). Обязательно `name`. */
export interface CreateWarehouseDto {
  name: string;
  address?: string;
  region?: string;
  lat?: number;
  lng?: number;
  note?: string;
  [k: string]: unknown;
}

/**
 * Тело правки/архивации склада (`PATCH /warehouses/:id`).
 * `archived: true` → архивировать; `false` → восстановить.
 */
export interface UpdateWarehouseDto {
  name?: string;
  address?: string;
  region?: string;
  lat?: number;
  lng?: number;
  note?: string;
  archived?: boolean;
  [k: string]: unknown;
}

/** Позиция «товар + количество» для выдачи/приёмки. */
export interface WarehouseLineItem {
  productId: string;
  qtyMinor: string;
}

/** Тело выдачи товара ТП (`POST /warehouses/:id/issue`). */
export interface WarehouseIssueDto {
  salesRepId: string;
  items: WarehouseLineItem[];
}

/** Тело приёмки товара (`POST /warehouses/:id/receipt`). */
export interface WarehouseReceiptDto {
  items: WarehouseLineItem[];
  reason?: string;
}

/** Тело корректировки остатка (`POST /warehouses/:id/correct`). `deltaMinor` — ЗНАКОВАЯ строка. */
export interface WarehouseCorrectDto {
  productId: string;
  deltaMinor: string;
  reason: string;
}

/** Параметры списка складов: пагинация + фильтр архива. */
export interface WarehousesListParams extends ListParams {
  /** true → показать архивные склады (дефолт сервера — активные). */
  archived?: boolean;
}

/** Параметры журнала движений: пагинация (бэкенд отдаёт {data,hasNextPage}). */
export interface WarehouseMovementsParams extends ListParams {
  productId?: string;
}

/* ─────────────────────────── Методы API ─────────────────────────── */

export const warehousesApi = {
  list: (params?: WarehousesListParams) =>
    http.get<Paginated<Warehouse>>(WAREHOUSES, { params }).then((r) => r.data),
  get: (id: string) => http.get<Warehouse>(warehouseById(id)).then((r) => r.data),
  create: (dto: CreateWarehouseDto) =>
    http.post<Warehouse>(WAREHOUSES, dto).then((r) => r.data),
  update: (id: string, dto: UpdateWarehouseDto) =>
    http.patch<Warehouse>(warehouseById(id), dto).then((r) => r.data),

  /** Сверка остатков (received/issuedToRep/shipped/expected/actual/mismatch). */
  stock: (id: string) => http.get<WarehouseStock>(warehouseStock(id)).then((r) => r.data),
  /** Журнал движений (newest-first, бесконечная пагинация). */
  movements: (id: string, params?: WarehouseMovementsParams) =>
    http
      .get<Paginated<WarehouseMovementItem>>(warehouseMovements(id), { params })
      .then((r) => r.data),

  /** Выдача ТП → обновлённая сверка остатков. 422 INSUFFICIENT_WAREHOUSE_STOCK. */
  issue: (id: string, dto: WarehouseIssueDto) =>
    http.post<WarehouseStock>(warehouseIssue(id), dto).then((r) => r.data),
  /** Приёмка → обновлённая сверка остатков. */
  receipt: (id: string, dto: WarehouseReceiptDto) =>
    http.post<WarehouseStock>(warehouseReceipt(id), dto).then((r) => r.data),
  /** Корректировка (знаковая дельта) → обновлённая сверка. 422 REASON_REQUIRED/INSUFFICIENT. */
  correct: (id: string, dto: WarehouseCorrectDto) =>
    http.post<WarehouseStock>(warehouseCorrect(id), dto).then((r) => r.data),
};
