import { http } from './http';
import {
  RECEIVABLES_SUMMARY,
  RECEIVABLES_DEBTORS,
  receivablesPoint,
  receivablesPointAdjust,
  LIMITS,
} from './endpoints';
import type { ListParams, Paginated } from './types';

/** Тонкий API-слой раздела «Дебиторка и лимиты» (A17–A20). Детальные DTO — за фич-сессиями. */
export const receivablesApi = {
  summary: (params?: ListParams) =>
    http.get<unknown>(RECEIVABLES_SUMMARY, { params }).then((r) => r.data),
  debtors: (params?: ListParams) =>
    http.get<Paginated<unknown>>(RECEIVABLES_DEBTORS, { params }).then((r) => r.data),
  getPoint: (pointId: string, params?: ListParams) =>
    http.get<unknown>(receivablesPoint(pointId), { params }).then((r) => r.data),
  adjust: (pointId: string, dto: unknown) =>
    http.post<unknown>(receivablesPointAdjust(pointId), dto).then((r) => r.data),
  limits: (params?: ListParams) =>
    http.get<Paginated<unknown>>(LIMITS, { params }).then((r) => r.data),
};
