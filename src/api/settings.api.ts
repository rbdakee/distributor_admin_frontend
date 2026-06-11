import { http } from './http';
import { SETTINGS } from './endpoints';

/** Тонкий API-слой раздела «Системные настройки» (A29). Детальные DTO — за фич-сессиями. */
export const settingsApi = {
  get: () => http.get<unknown>(SETTINGS).then((r) => r.data),
  update: (dto: unknown) => http.patch<unknown>(SETTINGS, dto).then((r) => r.data),
};
