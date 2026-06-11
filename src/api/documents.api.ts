import { http } from './http';
import {
  DOCUMENTS,
  documentById,
  documentCorrect,
  documentResend,
} from './endpoints';
import type { ListParams, Paginated } from './types';

/** Тонкий API-слой раздела «Документы» (A13–A14). Детальные DTO — за фич-сессиями. */
export const documentsApi = {
  list: (params?: ListParams) =>
    http.get<Paginated<unknown>>(DOCUMENTS, { params }).then((r) => r.data),
  get: (id: string) => http.get<unknown>(documentById(id)).then((r) => r.data),
  correct: (id: string, dto: unknown) =>
    http.post<unknown>(documentCorrect(id), dto).then((r) => r.data),
  resend: (id: string, dto?: unknown) =>
    http.post<unknown>(documentResend(id), dto).then((r) => r.data),
};
