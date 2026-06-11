import { http } from './http';
import {
  WAREHOUSES,
  warehouseById,
  warehouseStock,
  warehouseMovements,
  warehouseIssueRequests,
  warehouseIssue,
  warehouseReceipt,
  warehouseCorrect,
} from './endpoints';
import type { ListParams, Paginated } from './types';

/** Тонкий API-слой раздела «Склады и остатки» (A21). Детальные DTO — за фич-сессиями. */
export const warehousesApi = {
  list: (params?: ListParams) =>
    http.get<Paginated<unknown>>(WAREHOUSES, { params }).then((r) => r.data),
  get: (id: string) => http.get<unknown>(warehouseById(id)).then((r) => r.data),
  create: (dto: unknown) => http.post<unknown>(WAREHOUSES, dto).then((r) => r.data),
  update: (id: string, dto: unknown) =>
    http.patch<unknown>(warehouseById(id), dto).then((r) => r.data),
  stock: (id: string, params?: ListParams) =>
    http.get<Paginated<unknown>>(warehouseStock(id), { params }).then((r) => r.data),
  movements: (id: string, params?: ListParams) =>
    http.get<Paginated<unknown>>(warehouseMovements(id), { params }).then((r) => r.data),
  issueRequests: (id: string, params?: ListParams) =>
    http.get<Paginated<unknown>>(warehouseIssueRequests(id), { params }).then((r) => r.data),
  issue: (id: string, dto: unknown) =>
    http.post<unknown>(warehouseIssue(id), dto).then((r) => r.data),
  receipt: (id: string, dto: unknown) =>
    http.post<unknown>(warehouseReceipt(id), dto).then((r) => r.data),
  correct: (id: string, dto: unknown) =>
    http.post<unknown>(warehouseCorrect(id), dto).then((r) => r.data),
};
