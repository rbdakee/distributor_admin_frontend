import { http } from './http';
import { VISITS, visitById, visitFlag, visitUnflag } from './endpoints';
import type { ListParams, Paginated } from './types';

/** Тонкий API-слой раздела «Визиты» (A3–A4). Детальные DTO — за фич-сессиями. */
export const visitsApi = {
  list: (params?: ListParams) =>
    http.get<Paginated<unknown>>(VISITS, { params }).then((r) => r.data),
  get: (id: string) => http.get<unknown>(visitById(id)).then((r) => r.data),
  flag: (id: string, dto?: unknown) =>
    http.post<unknown>(visitFlag(id), dto).then((r) => r.data),
  unflag: (id: string, dto?: unknown) =>
    http.post<unknown>(visitUnflag(id), dto).then((r) => r.data),
};
