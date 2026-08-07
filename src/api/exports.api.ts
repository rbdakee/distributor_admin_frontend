import { http } from './http';
import { EXPORTS, exportById } from './endpoints';

/* ─────────────────────────── Контракт фоновых выгрузок ───────────────────────────
 * Источник: живой бэкенд :3100 (Wave 7) POST/GET /admin/exports (admin §12). Постановка
 * задачи в очередь → опрос статуса → presigned-ссылка на готовый файл. Деньги внутри файла
 * форматирует сериализатор бэка; здесь только конверт задачи.
 */

/**
 * Тип отчёта выгрузки (admin §12 — 14 типов; значения совпадают с enum бэкенда).
 *
 * ⚠ `cash` (наличные ТП, A23) и `cash_desk` (касса компании, A30) — РАЗНЫЕ отчёты.
 * `cash_desk` доступен только роли `admin` и **не понимает `filters` вообще**
 * (`scopeKind: 'none'`): период/тип в теле не применятся и 422 не дадут — файл
 * всегда приходит полной лентой. Единственный параметр — `format`.
 */
export type ExportReport =
  | 'visits'
  | 'documents'
  | 'debtors'
  | 'receivables_summary'
  | 'points'
  | 'van_inventory'
  | 'cash'
  | 'cash_desk'
  | 'warehouse_stock'
  | 'warehouse_movements'
  | 'limits'
  | 'employees'
  | 'photos'
  | 'audit';

/** Формат файла выгрузки. */
export type ExportFormat = 'xlsx' | 'pdf';

/**
 * Статус задачи (машина статусов admin §12):
 * queued → processing → ready (есть downloadUrl) | failed (есть reason).
 */
export type ExportStatus = 'queued' | 'processing' | 'ready' | 'failed';

/**
 * Тело POST /exports. `filters` — произвольный объект (region/dateFrom/salesRepId/…);
 * ключи интерпретирует конкретный отчёт, неподдерживаемые — молча игнорируются (не ошибка).
 */
export interface CreateExportDto {
  report: ExportReport;
  format: ExportFormat;
  filters?: Record<string, unknown>;
}

/** Ответ POST /exports (202): id задачи + статус (обычно `queued`; малая выгрузка → сразу `ready`). */
export interface CreateExportResponse {
  id: string;
  status: ExportStatus;
}

/**
 * Ответ GET /exports/:id: всегда `status`; при `ready` — presigned `downloadUrl` + `expiresAt`;
 * при `failed` — `failed:true` + краткая `reason`. Чужая/несуществующая задача → 404 EXPORT_NOT_FOUND.
 */
export interface ExportJobStatus {
  status: ExportStatus;
  downloadUrl?: string;
  expiresAt?: string;
  failed?: boolean;
  reason?: string;
}

/** Тонкий API-слой выгрузок (admin §12). Скачивание — по presigned `downloadUrl` из статуса. */
export const exportsApi = {
  /** Поставить задачу выгрузки → 202 { id, status }. */
  create: (dto: CreateExportDto) =>
    http.post<CreateExportResponse>(EXPORTS, dto).then((r) => r.data),
  /** Статус задачи (+ presigned downloadUrl при ready). Скоуп — только автор. */
  status: (id: string) => http.get<ExportJobStatus>(exportById(id)).then((r) => r.data),
};
