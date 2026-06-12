import { http } from './http';
import {
  VAN_INVENTORY,
  vanInventoryByRep,
  vanInventoryLoad,
  vanInventoryHandover,
  vanInventoryCorrect,
} from './endpoints';
import type { ListParams, Paginated } from './types';

/**
 * API-слой раздела «Товар у ТП» (A22) — сверка остатков, загрузка/перенос,
 * сдача на склад и точечная корректировка van-остатка ТП.
 *
 * Контракт — план §8 (эндпоинты A22) + живой бэкенд (подтверждён probe).
 * Все количественные поля — СТРОКИ в минимальных целых единицах (`*Minor` или
 * «голые» строки в сверке). Имя ТП ВЛОЖЕНО бэкендом (`salesRep {id,fullName}`,
 * P2-конвенция); имя товара в сверке тоже вложено. Типы держим толерантными
 * (`[k: string]: unknown`) — доп-поля сервера не ломают.
 */

/* ─────────────────────────── Доменные типы ─────────────────────────── */

/** Ссылка на ТП `{ id, fullName }` (P2-конвенция, вложена рядом с salesRepId). */
export interface SalesRepRef {
  id: string;
  fullName: string;
}

/** Строка списка «Товар у ТП»: агрегат остатка ТП + вложенное имя ТП. */
export interface VanInventoryRow {
  salesRepId: string;
  /** Вложенное имя ТП `{ id, fullName }` (бэкенд встраивает, P2). */
  salesRep?: SalesRepRef;
  /** Остаток на руках у ТП (minor-строка). */
  onHandMinor: string;
  /** Сколько подлежит возврату на склад (minor-строка). */
  toReturnMinor: string;
  /** Кол-во товарных позиций у ТП. */
  positions: number;
  [k: string]: unknown;
}

/**
 * Позиция сверки van-остатка по товару. Формула остатка (план §8):
 * loaded − sold − delivered + returned − handedOver = expected; actual — факт;
 * mismatch = actual − expected (≠'0' → расхождение). Все числовые — minor-строки.
 */
export interface VanReconItem {
  productId: string;
  /** Имя товара ВЛОЖЕНО бэкендом (не требует резолва). */
  name: string;
  loaded: string;
  sold: string;
  delivered: string;
  returned: string;
  handedOver: string;
  expected: string;
  actual: string;
  /** Расхождение факта и ожидаемого (minor-строка; '0' → совпадает). */
  mismatch: string;
  /** Подлежит возврату на склад (minor-строка). */
  toReturn: string;
  [k: string]: unknown;
}

/** Сверка van-остатка ТП: позиции + флаг наличия расхождений. */
export interface VanReconciliation {
  salesRepId: string;
  /** Вложенное имя ТП `{ id, fullName }` (бэкенд встраивает, P2). */
  salesRep?: SalesRepRef;
  items: VanReconItem[];
  /** Есть ли хоть одна позиция с расхождением (mismatch≠'0'). */
  hasMismatch: boolean;
  [k: string]: unknown;
}

/** Позиция тела загрузки/сдачи: товар + неотрицательное количество (minor-строка). */
export interface VanItemQtyDto {
  productId: string;
  /** Количество в минимальных единицах, строкой (неотрицательное). */
  qtyMinor: string;
}

/** Тело POST /van-inventory/:repId/load — перенос/перецепка остатка (onHand+). */
export interface VanLoadDto {
  items: VanItemQtyDto[];
}

/** Тело POST /van-inventory/:repId/handover — сдача товара на склад. */
export interface VanHandoverDto {
  items: VanItemQtyDto[];
}

/**
 * Тело POST /van-inventory/:repId/correct — ОПАСНАЯ точечная корректировка.
 * `deltaMinor` — ЗНАКОВАЯ minor-строка (может быть отрицательной); `reason` обязателен.
 */
export interface VanCorrectDto {
  productId: string;
  /** Знаковая дельта в минимальных единицах (строкой, напр. `'-120'`). */
  deltaMinor: string;
  reason: string;
}

/* ─────────────────────────── Методы API ─────────────────────────── */

export const vanInventoryApi = {
  /** Список агрегатов остатков ТП (пагинация {data,hasNextPage}). */
  list: (params?: ListParams) =>
    http.get<Paginated<VanInventoryRow>>(VAN_INVENTORY, { params }).then((r) => r.data),
  /** Сверка van-остатка конкретного ТП. */
  getByRep: (repId: string) =>
    http.get<VanReconciliation>(vanInventoryByRep(repId)).then((r) => r.data),
  /** Загрузка/перенос остатка ТП → обновлённая сверка. */
  load: (repId: string, dto: VanLoadDto) =>
    http.post<VanReconciliation>(vanInventoryLoad(repId), dto).then((r) => r.data),
  /** Сдача товара ТП на склад → обновлённая сверка. 422 INSUFFICIENT_VAN_STOCK. */
  handover: (repId: string, dto: VanHandoverDto) =>
    http.post<VanReconciliation>(vanInventoryHandover(repId), dto).then((r) => r.data),
  /** Корректировка остатка ТП → обновлённая сверка. 422 REASON_REQUIRED / INSUFFICIENT_VAN_STOCK. */
  correct: (repId: string, dto: VanCorrectDto) =>
    http.post<VanReconciliation>(vanInventoryCorrect(repId), dto).then((r) => r.data),
};
