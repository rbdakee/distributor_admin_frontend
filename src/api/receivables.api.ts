import { http } from './http';
import {
  RECEIVABLES_SUMMARY,
  RECEIVABLES_DEBTORS,
  receivablesPoint,
  receivablesPointAdjust,
  LIMITS,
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
  summary: (params?: ListParams) =>
    http.get<unknown>(RECEIVABLES_SUMMARY, { params }).then((r) => r.data),
  debtors: (params?: ListParams) =>
    http.get<Paginated<unknown>>(RECEIVABLES_DEBTORS, { params }).then((r) => r.data),
  /** A19 — сверка дебиторки точки. */
  getPoint: (pointId: string) =>
    http.get<PointReceivable>(receivablesPoint(pointId)).then((r) => r.data),
  /** A19 — корректировка долга точки (знаковая сумма + обязательное основание). */
  adjust: (pointId: string, dto: AdjustDto) =>
    http.post<PointReceivable>(receivablesPointAdjust(pointId), dto).then((r) => r.data),
  limits: (params?: ListParams) =>
    http.get<Paginated<unknown>>(LIMITS, { params }).then((r) => r.data),
};
