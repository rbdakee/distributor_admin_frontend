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
 * Позиция сверки van-остатка по товару. С Wave 14 у ТП ДВА независимых счётчика,
 * и у каждого своя тройка ожидание/факт/расхождение:
 *
 * - остаток машины: `loaded − sold − delivered − handedOver = expected`, факт `actual`,
 *   `mismatch = expected − actual`. ⚠ `returned` в остаток БОЛЬШЕ НЕ ВХОДИТ;
 * - «к возврату»: `returned − handedOverReturn = expectedToReturn`, факт `toReturn`,
 *   `mismatchToReturn = expectedToReturn − toReturn`.
 *
 * Складывать `actual` и `toReturn` нельзя — это разные категории.
 * Все числовые поля — minor-строки.
 */
export interface VanReconItem {
  productId: string;
  /** Имя товара ВЛОЖЕНО бэкендом (не требует резолва). */
  name: string;
  loaded: string;
  sold: string;
  delivered: string;
  /** Принято возвратов от клиентов — двигает «к возврату», НЕ остаток машины. */
  returned: string;
  /** Сдано на склад из остатка машины. */
  handedOver: string;
  expected: string;
  actual: string;
  /** Расхождение по остатку машины (minor-строка; '0' → совпадает). */
  mismatch: string;
  /** Сдано на склад из «к возврату» (Wave 14). */
  handedOverReturn: string;
  /** Ожидаемое «к возврату» = returned − handedOverReturn (Wave 14). */
  expectedToReturn: string;
  /** Фактически числится «к возврату» — аналог `actual` для второго счётчика. */
  toReturn: string;
  /** Расхождение по «к возврату» = expectedToReturn − toReturn (Wave 14). */
  mismatchToReturn: string;
  [k: string]: unknown;
}

/**
 * Сверка van-остатка ТП: позиции + флаг наличия расхождений.
 *
 * ⚠ `hasMismatch = true`, если ненулевой ЛЮБОЙ из ДВУХ mismatch хотя бы по одной позиции —
 * с Wave 14 тревога может прийти от счётчика «к возврату», а не только от остатка машины.
 */
export interface VanReconciliation {
  salesRepId: string;
  /** Вложенное имя ТП `{ id, fullName }` (бэкенд встраивает, P2). */
  salesRep?: SalesRepRef;
  items: VanReconItem[];
  /** Есть ли позиция с расхождением по остатку ИЛИ по «к возврату». */
  hasMismatch: boolean;
  [k: string]: unknown;
}

/**
 * Счётчик реестра ТП (Wave 14): остаток машины или «к возврату на склад».
 *
 * ⚠ Имя поля НАМЕРЕННО не совпадает с мобильным контрактом (там boolean `items[].toReturn`):
 * в ответах admin имя `toReturn` занято БАЛАНСОМ счётчика, и одноимённое поле в запросе
 * читалось бы как «увеличить к возврату», а не «списать оттуда». Симметрии нет — не искать.
 */
export type VanCounter = 'onHand' | 'toReturn';

/** Позиция тела загрузки/сдачи: товар + неотрицательное количество (minor-строка). */
export interface VanItemQtyDto {
  productId: string;
  /** Количество в минимальных единицах, строкой (неотрицательное). */
  qtyMinor: string;
  /**
   * Из какого счётчика списывать (Wave 14). Необязательное, дефолт `'onHand'`;
   * неизвестное значение → `422 VALIDATION`. Используется только в `handover`.
   *
   * ⚠ ОДНА ПОЗИЦИЯ = ОДИН СЧЁТЧИК. Сдать по одному товару и обычный, и возвратный остаток —
   * это ДВЕ позиции с одинаковым `productId`; бэкенд это принимает (проводка на каждую
   * позицию, всё в одной транзакции), схлопывать на клиенте не нужно.
   */
  counter?: VanCounter;
}

/** Тело POST /van-inventory/:repId/load — перенос/перецепка остатка (onHand+). */
export interface VanLoadDto {
  items: VanItemQtyDto[];
}

/**
 * Тело POST /van-inventory/:repId/handover — сдача товара на склад.
 *
 * ⚠ Ручка ОДНОСТОРОННЯЯ: на склад она ничего не приходует (в отличие от мобильного
 * `van_return`). Приход оформляется через `POST /warehouses/:id/receipt`.
 * Без `counter` возвратный товар вывести НЕЛЬЗЯ — форма обязана дать выбор категории.
 */
export interface VanHandoverDto {
  items: VanItemQtyDto[];
}

/**
 * Тело POST /van-inventory/:repId/correct — ОПАСНАЯ точечная корректировка.
 * `deltaMinor` — ЗНАКОВАЯ minor-строка, НЕ ноль (D58); `reason` обязателен.
 */
export interface VanCorrectDto {
  productId: string;
  /** Знаковая дельта в минимальных единицах (строкой, напр. `'-120'`). */
  deltaMinor: string;
  /** Какой счётчик правим (Wave 14). Дефолт `'onHand'` → движение `correction`; */
  /** `'toReturn'` → движение `correction_return`, правится ТОЛЬКО «к возврату». */
  counter?: VanCounter;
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
