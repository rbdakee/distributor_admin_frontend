import { http } from './http';
import {
  PRODUCTS,
  productById,
  COUNTERPARTIES,
  counterpartyById,
} from './endpoints';
import type { ListParams, Paginated } from './types';

/**
 * Тонкий API-слой раздела «Справочники» (A26): товары + контрагенты.
 * Детальные DTO определят фич-сессии.
 */
export const catalogApi = {
  /* ─── Товары ─── */
  listProducts: (params?: ListParams) =>
    http.get<Paginated<unknown>>(PRODUCTS, { params }).then((r) => r.data),
  getProduct: (id: string) => http.get<unknown>(productById(id)).then((r) => r.data),
  createProduct: (dto: unknown) => http.post<unknown>(PRODUCTS, dto).then((r) => r.data),
  updateProduct: (id: string, dto: unknown) =>
    http.patch<unknown>(productById(id), dto).then((r) => r.data),

  /* ─── Контрагенты ─── */
  listCounterparties: (params?: ListParams) =>
    http.get<Paginated<unknown>>(COUNTERPARTIES, { params }).then((r) => r.data),
  getCounterparty: (id: string) =>
    http.get<unknown>(counterpartyById(id)).then((r) => r.data),
  createCounterparty: (dto: unknown) =>
    http.post<unknown>(COUNTERPARTIES, dto).then((r) => r.data),
  updateCounterparty: (id: string, dto: unknown) =>
    http.patch<unknown>(counterpartyById(id), dto).then((r) => r.data),
};
