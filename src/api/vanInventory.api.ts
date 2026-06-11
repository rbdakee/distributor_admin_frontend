import { http } from './http';
import {
  VAN_INVENTORY,
  vanInventoryByRep,
  vanInventoryLoad,
  vanInventoryHandover,
  vanInventoryCorrect,
} from './endpoints';
import type { ListParams, Paginated } from './types';

/** Тонкий API-слой раздела «Товар у ТП» (A22). Детальные DTO — за фич-сессиями. */
export const vanInventoryApi = {
  list: (params?: ListParams) =>
    http.get<Paginated<unknown>>(VAN_INVENTORY, { params }).then((r) => r.data),
  getByRep: (repId: string, params?: ListParams) =>
    http.get<unknown>(vanInventoryByRep(repId), { params }).then((r) => r.data),
  load: (repId: string, dto: unknown) =>
    http.post<unknown>(vanInventoryLoad(repId), dto).then((r) => r.data),
  handover: (repId: string, dto: unknown) =>
    http.post<unknown>(vanInventoryHandover(repId), dto).then((r) => r.data),
  correct: (repId: string, dto: unknown) =>
    http.post<unknown>(vanInventoryCorrect(repId), dto).then((r) => r.data),
};
