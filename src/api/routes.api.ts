import { http } from './http';
import { ROUTES, routeById, routeCopy } from './endpoints';
import type { ListParams, Paginated } from './types';

/** Тонкий API-слой раздела «Маршруты» (A10). Детальные DTO — за фич-сессиями. */
export const routesApi = {
  list: (params?: ListParams) =>
    http.get<Paginated<unknown>>(ROUTES, { params }).then((r) => r.data),
  create: (dto: unknown) => http.post<unknown>(ROUTES, dto).then((r) => r.data),
  update: (id: string, dto: unknown) =>
    http.patch<unknown>(routeById(id), dto).then((r) => r.data),
  copy: (id: string, dto?: unknown) =>
    http.post<unknown>(routeCopy(id), dto).then((r) => r.data),
};
