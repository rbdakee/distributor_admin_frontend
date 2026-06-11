import { http } from './http';
import { CHECKLISTS, checklistById, checklistVersion } from './endpoints';
import type { ListParams, Paginated } from './types';

/** Тонкий API-слой раздела «Чек-листы» (A27). Детальные DTO — за фич-сессиями. */
export const checklistsApi = {
  list: (params?: ListParams) =>
    http.get<Paginated<unknown>>(CHECKLISTS, { params }).then((r) => r.data),
  get: (id: string) => http.get<unknown>(checklistById(id)).then((r) => r.data),
  create: (dto: unknown) => http.post<unknown>(CHECKLISTS, dto).then((r) => r.data),
  update: (id: string, dto: unknown) =>
    http.patch<unknown>(checklistById(id), dto).then((r) => r.data),
  version: (id: string, dto?: unknown) =>
    http.post<unknown>(checklistVersion(id), dto).then((r) => r.data),
};
