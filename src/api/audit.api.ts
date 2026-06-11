import { http } from './http';
import { AUDIT } from './endpoints';
import type { ListParams, Paginated } from './types';

/** Тонкий API-слой раздела «Журнал аудита» (A25). Детальные DTO — за фич-сессиями. */
export const auditApi = {
  list: (params?: ListParams) =>
    http.get<Paginated<unknown>>(AUDIT, { params }).then((r) => r.data),
};
