import { http } from './http';
import { orderReject } from './endpoints';
import type { DocumentDetail } from './documents.api';

/* ─────────────────────────── Обработка заказа (A15, BP 6) ───────────────────────────
 * Источник форм — endpoints_admin.md §6. Заказ на доставку ВСЕГДА исполняет ТП выгрузкой
 * из машины (решение владельца 2026-08-08, handoffs/ADMIN-WEB-brief-01): «отгрузки складом»
 * (`POST /orders/:id/ship`) и назначения ТП (`assign-rep`/`unassign-rep`) больше нет — офису
 * остаётся только отклонение. Мутация возвращает обновлённую карточку заказа (DocumentDetail).
 */

/** Тело POST /orders/:id/reject (admin): reason обязателен (без него 422 REASON_REQUIRED). */
export interface RejectDto {
  reason: string;
}

/** Раздел «Обработка заказа» (A15): отклонение заказа, если товара нет. */
export const ordersApi = {
  reject: (id: string, dto: RejectDto) =>
    http.post<DocumentDetail>(orderReject(id), dto).then((r) => r.data),
};
