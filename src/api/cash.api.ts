import { http } from './http';
import { CASH, cashByRep, cashDeposit, cashCorrect } from './endpoints';
import type { ListParams, Paginated } from './types';

/* ─────────────────────────── Доменные типы A23 «Наличные у ТП» ───────────────────────────
 * Источник: endpoints_admin.md §8 + живой бэкенд (см. шапку фич-сессии).
 * Деньги — СТРОКОЙ в minor-единицах (тиынах), план §10.3. Типизация толерантная
 * ([k:string]: unknown) — бэкенд может вернуть доп-поля.
 */

/** Ссылка на ТП `{ id, fullName }` (P2-конвенция, вложена рядом с salesRepId). */
export interface SalesRepRef {
  id: string;
  fullName: string;
}

/** Строка списка наличных: остаток у ТП + сумма к сдаче. */
export interface CashAccount {
  salesRepId: string;
  /** Вложенное имя ТП `{ id, fullName }` (бэкенд встраивает, P2). */
  salesRep?: SalesRepRef;
  /** Текущая наличность у ТП (minor-строка). */
  cashMinor: string;
  /** Сколько ТП должен сдать (minor-строка). */
  toDepositMinor: string;
  [k: string]: unknown;
}

/**
 * Сверка по одному счёту ТП (GET /cash/:repId). Формула:
 * payment_in − refund_out − deposited = expected; actual — факт; mismatch — расхождение.
 * Все поля — minor-строки. БЕЗ массива движений (бэкенд не отдаёт).
 */
export interface CashReconciliation {
  salesRepId: string;
  /** Вложенное имя ТП `{ id, fullName }` (бэкенд встраивает, P2). */
  salesRep?: SalesRepRef;
  /** Принято платежей (minor). */
  paymentIn: string;
  /** Выдано возвратов (minor). */
  refundOut: string;
  /** Сдано инкассацией (minor). */
  deposited: string;
  /** Ожидаемый остаток = paymentIn − refundOut − deposited (minor). */
  expected: string;
  /** Фактический остаток (minor). */
  actual: string;
  /** Расхождение expected − actual (minor); ≠'0' → требует внимания. */
  mismatch: string;
  [k: string]: unknown;
}

/** Тело инкассации: положительная сумма к сдаче (minor-строка). */
export interface CashDepositDto {
  amountMinor: string;
}

/**
 * Тело корректировки наличных (ОПАСНОЕ, account-level — без productId):
 * `deltaMinor` — ЗНАКОВАЯ minor-строка (+ увеличивает, − уменьшает); `reason` обязателен.
 */
export interface CashCorrectDto {
  deltaMinor: string;
  reason: string;
}

/**
 * API-слой раздела «Наличные у ТП» (A23). Имена методов
 * (list/getByRep/deposit/correct) стабильны. Весь раздел admin-only (бэкенд — 403).
 */
export const cashApi = {
  list: (params?: ListParams) =>
    http.get<Paginated<CashAccount>>(CASH, { params }).then((r) => r.data),
  getByRep: (repId: string) =>
    http.get<CashReconciliation>(cashByRep(repId)).then((r) => r.data),
  /** Инкассация: сдать наличные. 422 INSUFFICIENT_CASH при amount>cash. */
  deposit: (repId: string, dto: CashDepositDto) =>
    http.post<CashReconciliation>(cashDeposit(repId), dto).then((r) => r.data),
  /** Корректировка (опасная): знаковая дельта + основание. 422 REASON_REQUIRED / INSUFFICIENT_CASH. */
  correct: (repId: string, dto: CashCorrectDto) =>
    http.post<CashReconciliation>(cashCorrect(repId), dto).then((r) => r.data),
};
