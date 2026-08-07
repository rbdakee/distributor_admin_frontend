import { http } from './http';
import {
  WAREHOUSES,
  warehouseById,
  warehouseStock,
  warehouseMovements,
  warehouseIssue,
  warehouseReceipt,
  warehouseCorrect,
  warehouseCorrectTransfer,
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

/** Вложенная ссылка на товар `{ id, name }` (P2-конвенция, name nullable вне тенанта). */
export interface ProductRef {
  id: string;
  name: string | null;
}

/** Вложенная ссылка на ТП `{ id, fullName }` — источник движения (выдача/возврат ТП). */
export interface MovementSalesRepRef {
  id: string;
  fullName: string | null;
}

/** Строка сверки остатков по товару. Все числовые поля — строки minor-единиц. */
export interface WarehouseStockItem {
  productId: string;
  /** Вложенное имя товара `{ id, name }` (бэкенд встраивает в ответ stock). */
  product?: ProductRef;
  /** Плоское имя товара — устаревший фолбэк до P2. */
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
 * Запись журнала движений склада (BACKEND_RESPONSE §5). Живой бэкенд вкладывает
 * `product: { id, name }` рядом с плоским `productId`; каноничное знаковое поле —
 * `deltaMinor` (Σ delta = баланс), `qtyMinor` — неотрицательное вспомогательное.
 * `docType`/`docId`/`actorId` — nullable, зарезервированы под провязку документов.
 */
export interface WarehouseMovementItem {
  id: string;
  type: WarehouseMovement;
  productId?: string;
  /** Вложенное имя товара `{ id, name }` (встроено бэкендом). */
  product?: ProductRef;
  /** Плоское имя товара — устаревший фолбэк до P2. */
  name?: string;
  /** Неотрицательное количество движения (строка minor; вспомогательное). */
  qtyMinor?: string;
  /** Знаковая дельта остатка (строка minor) — КАНОНИЧНОЕ поле баланса. */
  deltaMinor?: string;
  /** ТП — источник движения (выдача/возврат); приходит с бэкенда (D34). */
  salesRep?: MovementSalesRepRef | null;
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

/**
 * Тело СЦЕПЛЕННОЙ корректировки перемещения склад↔ТП
 * (`POST /warehouses/:id/correct-transfer`, Wave 14, ADR D54). ОПАСНОЕ.
 *
 * Нужна ровно тогда, когда «склад выдал X, а ТП принял Y»: эффект — ОДНА транзакция
 * на ДВА реестра, `van correction(δ)` + `warehouse correction(−δ)`, с ОДНОЙ причиной
 * на оба аудит-события. Итог учёта не меняется — поэтому ручка открыта и роли `warehouse`,
 * тогда как односторонняя правка склада остаётся admin-only.
 *
 * ⚠ `deltaMinor` — знаковая дельта СО СТОРОНЫ ТП; складу применяется ЗЕРКАЛЬНАЯ.
 * ⚠ Работает ТОЛЬКО по `onHand` — поля `counter` здесь нет и не будет: в перемещении
 * склад↔машина второй счётчик не участвует. Правка «к возврату» — это односторонняя
 * корректировка реестра ТП (`POST /van-inventory/:repId/correct`).
 */
export interface WarehouseCorrectTransferDto {
  salesRepId: string;
  productId: string;
  /** Знаковая дельта со стороны ТП, НЕ ноль (D58). */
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
  /**
   * Сцепленная корректировка перемещения склад↔ТП → обновлённая сверка склада.
   * 404 WAREHOUSE_NOT_FOUND / 404 USER_NOT_FOUND (salesRepId — не ТП этой компании),
   * 422 REASON_REQUIRED / VALIDATION (не-UUID, битая ИЛИ нулевая дельта),
   * 422 INSUFFICIENT_VAN_STOCK | INSUFFICIENT_WAREHOUSE_STOCK — вся транзакция
   * откатывается, односторонних эффектов не бывает.
   */
  correctTransfer: (id: string, dto: WarehouseCorrectTransferDto) =>
    http.post<WarehouseStock>(warehouseCorrectTransfer(id), dto).then((r) => r.data),
};
