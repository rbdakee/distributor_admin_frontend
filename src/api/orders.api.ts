import { http } from './http';
import {
  orderShip,
  orderAssignRep,
  orderUnassignRep,
  orderReject,
} from './endpoints';
import type { DocumentDetail } from './documents.api';

/* ─────────────────────────── Обработка заказа (A15, BP 6) ───────────────────────────
 * Источник форм — endpoints_admin.md §6. Защита от двойной отгрузки: действия возможны
 * только пока заказ в статусе `new`. Все мутации возвращают обновлённую карточку заказа
 * (DocumentDetail) — экран сразу видит новый orderStatus / assignedRep / остатки позиций.
 * `qty` — minor-строка (штуки×1).
 */

/** Позиция к отгрузке/назначению: товар + количество (minor-строка). */
export interface OrderItemQty {
  productId: string;
  qty: string;
}

/**
 * Тело POST /orders/:id/ship (admin/warehouse). Частичная отгрузка разрешена:
 * передаются только отгружаемые позиции/количества. Эффект: warehouse `shipment−`,
 * order→`shipped` (при частичной — остаток позиций остаётся `new`), receivable `delivered_order+`.
 * Ошибки: 409 ORDER_ALREADY_SHIPPED, 422 ORDER_NOT_NEW, 422 INSUFFICIENT_WAREHOUSE_STOCK.
 */
export interface ShipDto {
  warehouseId: string;
  paymentTermDays: number;
  items: OrderItemQty[];
}

/**
 * Тело POST /orders/:id/assign-rep (admin/supervisor): назначить ТП на разгрузку.
 * Заказ остаётся `new`, пока ТП не разгрузит.
 */
export interface AssignRepDto {
  salesRepId: string;
  items: OrderItemQty[];
}

/** Тело POST /orders/:id/reject (admin): reason обязателен (без него 422 REASON_REQUIRED). */
export interface RejectDto {
  reason: string;
}

/** Раздел «Обработка заказа» (A15): отгрузка/назначение ТП/снятие назначения/отклонение. */
export const ordersApi = {
  ship: (id: string, dto: ShipDto) =>
    http.post<DocumentDetail>(orderShip(id), dto).then((r) => r.data),
  assignRep: (id: string, dto: AssignRepDto) =>
    http.post<DocumentDetail>(orderAssignRep(id), dto).then((r) => r.data),
  unassignRep: (id: string) =>
    http.post<DocumentDetail>(orderUnassignRep(id)).then((r) => r.data),
  reject: (id: string, dto: RejectDto) =>
    http.post<DocumentDetail>(orderReject(id), dto).then((r) => r.data),
};
