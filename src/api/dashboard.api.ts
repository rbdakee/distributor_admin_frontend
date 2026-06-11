import { http } from './http';
import { DASHBOARD } from './endpoints';
import type { ListParams } from './types';

/** Тонкий API-слой раздела «Дашборд дня» (A2). Детальные DTO — за фич-сессиями. */
export const dashboardApi = {
  get: (params?: ListParams) =>
    http.get<unknown>(DASHBOARD, { params }).then((r) => r.data),
};
