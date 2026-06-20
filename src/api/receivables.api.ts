import { http } from './http';
import {
  RECEIVABLES_SUMMARY,
  RECEIVABLES_DEBTORS,
  receivablesPoint,
  receivablesPointAdjust,
} from './endpoints';
import type { ListParams, Paginated } from './types';

/* ─────────────────────────── Доменные типы A19 ───────────────────────────
 * Источник: живой бэкенд GET/POST /receivables/points/:pointId(/adjust) +
 * хендофф §7. Все денежные поля — СТРОКИ minor-единиц (тиыны).
 *
 * Формула сверки: sale + deliveredOrder − returned − payment = долг.
 *   expected = Σ движений (включая корректировки), actual = баланс долга,
 *   mismatch = expected − actual; hasMismatch → есть расхождение.
 *
 * Имя точки ВЛОЖЕНО бэкендом в `point {id,name}` (P2-конвенция, BACKEND_RESPONSE §6).
 */

/** Ссылка на точку `{ id, name }` (P2-конвенция, вложена рядом с tradePointId). */
export interface PointRef {
  id: string;
  name: string;
}

/** Сверка дебиторки точки (GET /receivables/points/:pointId). */
export interface PointReceivable {
  /** id точки. */
  tradePointId: string;
  /** Вложенное имя точки `{ id, name }` (бэкенд встраивает, P2). */
  point?: PointRef;
  /** Продажи (+), minor-строка. */
  sale: string;
  /** Поставки по заказам (+), minor-строка. */
  deliveredOrder: string;
  /** Возвраты (−), minor-строка. */
  returned: string;
  /** Оплаты (−), minor-строка. */
  payment: string;
  /** Ожидаемый долг = Σ движений (вкл. корректировки), minor-строка. */
  expected: string;
  /** Фактический долг = баланс, minor-строка. */
  actual: string;
  /** Расхождение = expected − actual, minor-строка (может быть отрицательным). */
  mismatch: string;
  /** true → есть расхождение сверки (mismatch ≠ 0). */
  hasMismatch: boolean;
  [k: string]: unknown;
}

/* ─────────────────────────── Сводки дебиторки A17/A18 ───────────────────────────
 * Источник: живой стенд :3100 (Wave 7) GET /receivables/summary и /receivables/debtors.
 * Все денежные поля — СТРОКИ minor-единиц (тиыны). Ключи aging динамические
 * ("0-7".."60+"), значения — minor-строки.
 */

/** Aging-разбивка: ключ-диапазон → сумма minor-строкой (ключи приходят с бэкенда). */
export type AgingBuckets = Record<string, string>;

/** A17 — KPI-сводка дебиторки (GET /receivables/summary). */
export interface ReceivablesSummary {
  /** Совокупный долг, minor-строка. */
  totalMinor: string;
  /** Просроченный долг, minor-строка. */
  overdueMinor: string;
  /** Число должников. */
  debtors: number;
  /** К взысканию (рекомендованная сумма), minor-строка. */
  toCollectMinor: string;
  /** Aging-разбивка по диапазонам. */
  aging: AgingBuckets;
}

/** Ссылка на ТП (sales_rep) `{ id, fullName }`. */
export interface SalesRepRef {
  id: string;
  fullName: string;
}

/** A18 — строка реестра должников (GET /receivables/debtors). */
export interface Debtor {
  /** Точка `{ id, name }`. */
  point: PointRef;
  /** Закреплённый ТП `{ id, fullName }`. */
  salesRep: SalesRepRef;
  /** Совокупный долг точки, minor-строка. */
  totalMinor: string;
  /** Просроченный долг точки, minor-строка. */
  overdueMinor: string;
  /** Возраст самого старого просроченного долга, дни. */
  oldestOverdueDays: number;
  /** Aging-разбивка по диапазонам. */
  aging: AgingBuckets;
  /** true → продажи точки заблокированы. */
  blocked: boolean;
}

/** Query-параметры A17 (фильтр по региону). */
export interface ReceivablesSummaryParams {
  region?: string;
}

/** Query-параметры A18 (пагинация + фильтры реестра должников). */
export interface DebtorsListParams extends ListParams {
  salesRepId?: string;
  blocked?: boolean;
  region?: string;
}

/**
 * Тело POST /receivables/points/:pointId/adjust.
 * `amountMinor` — ЗНАКОВАЯ minor-строка (может быть отрицательной, напр. "-1500000").
 * `reason` обязателен (без него 422 REASON_REQUIRED).
 * Эффект: движение `correction` + аудит `receivable.correct`; если новый долг > кредитного
 * лимита точки → АВТОБЛОКИРОВКА продаж точки.
 */
export interface AdjustDto {
  amountMinor: string;
  reason: string;
}

/** Тонкий API-слой раздела «Дебиторка и лимиты» (A17–A20). */
export const receivablesApi = {
  /** A17 — KPI-сводка дебиторки. */
  summary: (params?: ReceivablesSummaryParams) =>
    http.get<ReceivablesSummary>(RECEIVABLES_SUMMARY, { params }).then((r) => r.data),
  /** A18 — реестр должников (пагинация). */
  debtors: (params?: DebtorsListParams) =>
    http.get<Paginated<Debtor>>(RECEIVABLES_DEBTORS, { params }).then((r) => r.data),
  /** A19 — сверка дебиторки точки. */
  getPoint: (pointId: string) =>
    http.get<PointReceivable>(receivablesPoint(pointId)).then((r) => r.data),
  /** A19 — корректировка долга точки (знаковая сумма + обязательное основание). */
  adjust: (pointId: string, dto: AdjustDto) =>
    http.post<PointReceivable>(receivablesPointAdjust(pointId), dto).then((r) => r.data),
};
