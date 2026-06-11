import { http } from './http';
import { EXPORTS, exportById, exportDownload } from './endpoints';

/**
 * Тонкий API-слой выгрузок Excel/PDF (Wave 3+).
 * Готовится заранее — UI-кнопки disabled + тултип «скоро» (план §10.7).
 */
export const exportsApi = {
  create: (dto: unknown) => http.post<unknown>(EXPORTS, dto).then((r) => r.data),
  get: (id: string) => http.get<unknown>(exportById(id)).then((r) => r.data),
  /** Скачивание файла выгрузки (бинарь) — blob. */
  download: (id: string) =>
    http.get<Blob>(exportDownload(id), { responseType: 'blob' }).then((r) => r.data),
};
