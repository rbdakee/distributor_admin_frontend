import { http } from './http';
import { AUDIT } from './endpoints';
import type { ListParams, Paginated } from './types';

/* ─────────────────────────── Журнал аудита (A25) ───────────────────────────
 * Источник — endpoints_admin.md §10 (форма ЭЛЕМЕНТА задана контрактом — см. ниже).
 * Фиксируются (BP 16): снятие блокировки, изменение лимита, корректировка долга/
 * остатков/наличных, денежный возврат, смена роли, отклонение документа,
 * подозрительные координаты, ошибки синхронизации. Wave-3 → данные из MSW-моков.
 */

/** Ссылка на актора действия {id, fullName}. `fullName` бэкенд может вернуть `null`. */
export interface AuditActorRef {
  id: string;
  fullName: string | null;
}

/** Запись журнала аудита (элемент GET /admin/audit). */
export interface AuditEntry {
  id: string;
  /** Актор; `null` — системная запись (авто-разблокировка, планировщик). */
  actor: AuditActorRef | null;
  /** Доменное действие (`receivable.correct`, `point.unblock`, …). */
  action: string;
  entityType: string;
  entityId: string;
  /** Основание (для действий, требующих reason). */
  reason?: string | null;
  /** Состояние до изменения (ключ→значение). */
  before?: Record<string, unknown> | null;
  /** Состояние после изменения (ключ→значение). */
  after?: Record<string, unknown> | null;
  createdAt: string;
  [k: string]: unknown;
}

/** Фильтры журнала аудита (поверх пагинации). */
export interface AuditListParams extends ListParams {
  actorId?: string;
  entityType?: string;
  entityId?: string;
  action?: string;
  dateFrom?: string;
  dateTo?: string;
}

/** Раздел «Журнал аудита» (A25, admin): лента событий с фильтрами. */
export const auditApi = {
  list: (params?: AuditListParams) =>
    http.get<Paginated<AuditEntry>>(AUDIT, { params }).then((r) => r.data),
};
