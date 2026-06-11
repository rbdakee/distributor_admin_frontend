import { http } from './http';
import {
  CASH_REFUND_REQUESTS,
  cashRefundTake,
  cashRefundFulfill,
  cashRefundReject,
} from './endpoints';
import type {
  CashRefundStatus,
  ListParams,
  Paginated,
} from './types';
import type { PointRef, SalesRepRef } from './documents.api';

/* ─────────────────────────── Денежные возвраты (A16, BP 9) ───────────────────────────
 * Источник форм — endpoints_admin.md §6 (admin-only очередь). `amountMinor` — minor-строка.
 * Способ выполнения `method`: контракт показывает `"method":"remote"`, но enum PaymentMethod —
 * cash|kaspi. На экране используем cash|remote (см. CONTRACT GAPS): «cash» — наличными,
 * «remote» — переводом (Kaspi/банк). Мутации возвращают обновлённый элемент очереди.
 */

/** Способ выполнения денежного возврата (cash — наличными, remote — переводом). */
export type CashRefundMethod = 'cash' | 'remote';

/** Элемент очереди денежных возвратов (GET /cash-refund-requests). */
export interface CashRefundListItem {
  id: string;
  point: PointRef;
  salesRep: SalesRepRef;
  amountMinor: string;
  reason: string;
  status: CashRefundStatus;
  /** Способ выполнения (заполняется при fulfill). */
  method?: CashRefundMethod | null;
  createdAt: string;
  [k: string]: unknown;
}

/** Фильтры очереди денежных возвратов (поверх пагинации). */
export interface CashRefundsListParams extends ListParams {
  status?: CashRefundStatus;
}

/**
 * Тело POST /cash-refund-requests/:id/fulfill: способ + основание (оба обязательны).
 * Эффект: статус→done, баланс точки скорректирован, аудит.
 */
export interface FulfillDto {
  method: CashRefundMethod;
  reason: string;
}

/** Тело POST /cash-refund-requests/:id/reject: reason обязателен (иначе 422 REASON_REQUIRED). */
export interface RejectDto {
  reason: string;
}

/** Раздел «Денежные возвраты» (A16, admin): очередь, взять/выполнить/отклонить. */
export const cashRefundsApi = {
  list: (params?: CashRefundsListParams) =>
    http.get<Paginated<CashRefundListItem>>(CASH_REFUND_REQUESTS, { params }).then((r) => r.data),
  /** Взять в работу: requested → in_progress. */
  take: (id: string) => http.post<CashRefundListItem>(cashRefundTake(id)).then((r) => r.data),
  /** Выполнить: → done (баланс точки скорректирован). method + reason обязательны. */
  fulfill: (id: string, dto: FulfillDto) =>
    http.post<CashRefundListItem>(cashRefundFulfill(id), dto).then((r) => r.data),
  /** Отклонить: → rejected. reason обязателен. */
  reject: (id: string, dto: RejectDto) =>
    http.post<CashRefundListItem>(cashRefundReject(id), dto).then((r) => r.data),
};
