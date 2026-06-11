import { http } from './http';
import { SYNC_MONITOR, SYNC_ERRORS, syncErrorClose } from './endpoints';
import type { ListParams, Paginated } from './types';

/** Тонкий API-слой раздела «Монитор синхронизации» (A24). Детальные DTO — за фич-сессиями. */
export const syncApi = {
  monitor: (params?: ListParams) =>
    http.get<unknown>(SYNC_MONITOR, { params }).then((r) => r.data),
  errors: (params?: ListParams) =>
    http.get<Paginated<unknown>>(SYNC_ERRORS, { params }).then((r) => r.data),
  closeError: (id: string, dto?: unknown) =>
    http.post<unknown>(syncErrorClose(id), dto).then((r) => r.data),
};
