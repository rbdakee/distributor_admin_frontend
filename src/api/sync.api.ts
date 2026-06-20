import { http } from './http';
import { SYNC_MONITOR, SYNC_ERRORS, syncErrorClose } from './endpoints';
import type { ListParams, Paginated, SyncStatus } from './types';

/* ─────────────────────────── Монитор синхронизации (A24) ───────────────────────────
 * Источник — endpoints_admin.md §10. Контракт описывает раздел СЛОВАМИ («очередь Mobile,
 * последняя синхронизация, ошибки, проблемные документы»), но JSON-форму ответа НЕ задаёт —
 * формы ниже выведены разумно (см. CONTRACT GAPS в handoffs/BACKEND_REQUEST_s5-*.md).
 * Это Wave-3 эндпоинты (на :3100 не построены) → данные идут из MSW-моков.
 */

/** Ссылка на ТП {id, fullName} (вложена рядом со ссылкой). */
export interface SyncSalesRepRef {
  id: string;
  fullName: string;
}

/** Счётчики очереди синхронизации по техническому статусу. */
export interface SyncQueue {
  /** В очереди на отправку (offline). */
  pending: number;
  /** Отправляются сейчас (sending). */
  sending: number;
  /** С ошибкой (error). */
  error: number;
}

/** Сводка монитора синхронизации (GET /sync/monitor). */
export interface SyncMonitor {
  queue: SyncQueue;
  /** Время последней успешной синхронизации (ISO) или null, если не было. */
  lastSyncAt: string | null;
  /** Кол-во проблемных документов (требуют внимания). */
  problemDocsCount: number;
  /** Активные смены ТП в поле сейчас. */
  activeShifts: number;
  [k: string]: unknown;
}

/** Элемент списка ошибок синхронизации (GET /sync/errors). Не исчезает без обработки. */
export interface SyncErrorItem {
  id: string;
  /** Тип проблемного объекта (`document`/`visit`/`shift`/…). */
  entityType: string;
  /** Id проблемного объекта; бэкенд может вернуть `null` (запись без привязки). */
  entityId: string | null;
  /** ТП-источник записи (если применимо). */
  salesRep?: SyncSalesRepRef | null;
  /** Сообщение об ошибке; бэкенд может вернуть `null` — рендерить с fallback. */
  message: string | null;
  /** Технический статус (как правило `error`). */
  syncStatus: SyncStatus;
  /** Когда ошибка зафиксирована (ISO). */
  occurredAt: string;
  [k: string]: unknown;
}

/**
 * Жизненный статус записи об ошибке для фильтра `GET /sync/errors`.
 * ВАЖНО: это НЕ технический `SyncStatus` документа (`offline/sending/synced/error`) —
 * бэкенд (`QuerySyncErrorsDto`) принимает только `open`/`closed`, иначе `422`.
 */
export type SyncErrorStatus = 'open' | 'closed';

/** Фильтры списка ошибок (поверх пагинации). */
export interface SyncErrorsListParams extends ListParams {
  status?: SyncErrorStatus;
}

/** Тело POST /sync/errors/:id/close — основание обязательно (иначе 422 REASON_REQUIRED). */
export interface CloseErrorDto {
  reason: string;
}

/** Раздел «Монитор синхронизации» (A24): сводка, список ошибок, ручное закрытие. */
export const syncApi = {
  monitor: () => http.get<SyncMonitor>(SYNC_MONITOR).then((r) => r.data),
  errors: (params?: SyncErrorsListParams) =>
    http.get<Paginated<SyncErrorItem>>(SYNC_ERRORS, { params }).then((r) => r.data),
  /** Закрыть ошибку вручную (admin): reason обязателен → запись в аудит. */
  closeError: (id: string, dto: CloseErrorDto) =>
    http.post<SyncErrorItem>(syncErrorClose(id), dto).then((r) => r.data),
};
