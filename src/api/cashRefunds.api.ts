import { http } from './http';
import {
  CASH_REFUND_REQUESTS,
  cashRefundTake,
  cashRefundFulfill,
  cashRefundReject,
} from './endpoints';
import type { ListParams, Paginated } from './types';

/** Тонкий API-слой раздела «Денежные возвраты» (A16). Детальные DTO — за фич-сессиями. */
export const cashRefundsApi = {
  list: (params?: ListParams) =>
    http.get<Paginated<unknown>>(CASH_REFUND_REQUESTS, { params }).then((r) => r.data),
  take: (id: string, dto?: unknown) =>
    http.post<unknown>(cashRefundTake(id), dto).then((r) => r.data),
  fulfill: (id: string, dto?: unknown) =>
    http.post<unknown>(cashRefundFulfill(id), dto).then((r) => r.data),
  reject: (id: string, dto?: unknown) =>
    http.post<unknown>(cashRefundReject(id), dto).then((r) => r.data),
};
