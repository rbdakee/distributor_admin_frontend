import { http } from './http';
import { CASH, cashByRep, cashDeposit, cashCorrect } from './endpoints';
import type { ListParams, Paginated } from './types';

/** Тонкий API-слой раздела «Наличные у ТП» (A23). Детальные DTO — за фич-сессиями. */
export const cashApi = {
  list: (params?: ListParams) =>
    http.get<Paginated<unknown>>(CASH, { params }).then((r) => r.data),
  getByRep: (repId: string, params?: ListParams) =>
    http.get<unknown>(cashByRep(repId), { params }).then((r) => r.data),
  deposit: (repId: string, dto: unknown) =>
    http.post<unknown>(cashDeposit(repId), dto).then((r) => r.data),
  correct: (repId: string, dto: unknown) =>
    http.post<unknown>(cashCorrect(repId), dto).then((r) => r.data),
};
