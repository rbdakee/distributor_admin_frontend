/**
 * Детерминированные сид-данные MSW для раздела «Документы и заказы» (A13–A16).
 * Wave-3 эндпоинты (`/documents`, `/orders/:id/*`, `/cash-refund-requests*`) на :3100
 * не построены — отдаём отсюда.
 *
 * Принципы (как в fixtures.ts): НИКАКОГО Math.random / Date.now; опорная дата 2026-06-09;
 * деньги/количества — minor-строки. Имена ТП/точек резолвим через repRef/pointRef.
 *
 * Мутируемое состояние: обработка заказа (ship/assign/unassign/reject), корректировка
 * документа и действия по денежным возвратам реально меняют статусы на время сессии.
 */

import { points, reps, repRef, pointRef } from './fixtures';
import type { DocType, OrderStatus, PaymentMethod, SyncStatus } from '@/api/types';
import type {
  DocItem,
  DocumentDetail,
  DocumentListItem,
} from '@/api/documents.api';
import type { CashRefundListItem, CashRefundMethod } from '@/api/cashRefunds.api';

/* ─────────────────────────── Мини-каталог товаров (для позиций) ─────────────────────────── */

interface ProductSeed {
  id: string;
  name: string;
  priceMinor: string;
}

const products: ProductSeed[] = [
  { id: 'prd-01', name: 'Кола 1 л', priceMinor: '35000' },
  { id: 'prd-02', name: 'Сок яблочный 1 л', priceMinor: '42000' },
  { id: 'prd-03', name: 'Вода 0.5 л', priceMinor: '15000' },
  { id: 'prd-04', name: 'Чипсы 150 г', priceMinor: '55000' },
  { id: 'prd-05', name: 'Шоколад 90 г', priceMinor: '48000' },
];

/* ─────────────────────────── Внутренние фикстуры документов ─────────────────────────── */

interface DocItemFixture {
  productId: string;
  qty: string;
  /** Доступно к отгрузке на складе (только заказы) — для проверки INSUFFICIENT_WAREHOUSE_STOCK. */
  availableQty?: string;
  /** Уже отгружено (заполняется при ship). */
  shippedQty?: string;
}

interface DocFixture {
  id: string;
  docType: DocType;
  syncStatus: SyncStatus;
  orderStatus?: OrderStatus;
  pointId: string;
  salesRepId: string;
  assignedRepId?: string | null;
  createdAt: string;
  dueDate?: string | null;
  paymentMethod?: PaymentMethod | null;
  items: DocItemFixture[];
  signaturePresent: boolean;
  photoCount: number;
  statusHistory: { status: string; at: string }[];
}

/** Сумма позиции = qty × priceMinor (BigInt, без float). */
function lineSum(productId: string, qty: string): string {
  const p = products.find((x) => x.id === productId);
  const price = p ? BigInt(p.priceMinor) : 0n;
  return (BigInt(qty || '0') * price).toString();
}

/** Итог документа = Σ позиций. */
function docTotal(items: DocItemFixture[]): string {
  return items.reduce((acc, it) => acc + BigInt(lineSum(it.productId, it.qty)), 0n).toString();
}

/** Конструирует короткий список позиций по парам (productId, qty[, availableQty]). */
function items(
  pairs: Array<[string, string] | [string, string, string]>,
): DocItemFixture[] {
  return pairs.map(([productId, qty, availableQty]) => ({
    productId,
    qty,
    ...(availableQty ? { availableQty } : {}),
  }));
}

const seed: DocFixture[] = [
  // ─── Продажи ───
  {
    id: 'doc-s01',
    docType: 'sale',
    syncStatus: 'synced',
    pointId: points[0].id,
    salesRepId: reps[0].id,
    createdAt: '2026-06-09T07:20:00Z',
    dueDate: '2026-06-23',
    paymentMethod: 'cash',
    items: items([
      ['prd-01', '12'],
      ['prd-03', '24'],
    ]),
    signaturePresent: true,
    photoCount: 1,
    statusHistory: [{ status: 'synced', at: '2026-06-09T07:21:00Z' }],
  },
  {
    id: 'doc-s02',
    docType: 'sale',
    syncStatus: 'synced',
    pointId: points[2].id,
    salesRepId: reps[1].id,
    createdAt: '2026-06-09T08:05:00Z',
    dueDate: '2026-06-23',
    paymentMethod: 'kaspi',
    items: items([['prd-04', '6']]),
    signaturePresent: false,
    photoCount: 0,
    statusHistory: [{ status: 'synced', at: '2026-06-09T08:06:00Z' }],
  },
  {
    id: 'doc-s03',
    docType: 'sale',
    syncStatus: 'error',
    pointId: points[7].id,
    salesRepId: reps[3].id,
    createdAt: '2026-06-09T09:40:00Z',
    dueDate: '2026-06-23',
    paymentMethod: 'cash',
    items: items([
      ['prd-02', '10'],
      ['prd-05', '8'],
    ]),
    signaturePresent: true,
    photoCount: 2,
    statusHistory: [
      { status: 'sending', at: '2026-06-09T09:41:00Z' },
      { status: 'error', at: '2026-06-09T09:42:00Z' },
    ],
  },

  // ─── Заказы (orderStatus) ───
  {
    id: 'doc-o01',
    docType: 'order',
    syncStatus: 'synced',
    orderStatus: 'new',
    pointId: points[0].id,
    salesRepId: reps[0].id,
    assignedRepId: null,
    createdAt: '2026-06-09T07:50:00Z',
    items: items([
      ['prd-01', '48', '60'],
      ['prd-03', '60', '60'],
    ]),
    signaturePresent: false,
    photoCount: 0,
    statusHistory: [{ status: 'new', at: '2026-06-09T07:50:00Z' }],
  },
  {
    id: 'doc-o02',
    docType: 'order',
    syncStatus: 'synced',
    orderStatus: 'new',
    pointId: points[2].id,
    salesRepId: reps[1].id,
    assignedRepId: reps[1].id,
    createdAt: '2026-06-09T08:30:00Z',
    items: items([['prd-04', '24', '40']]),
    signaturePresent: false,
    photoCount: 0,
    statusHistory: [
      { status: 'new', at: '2026-06-09T08:30:00Z' },
      { status: 'assigned', at: '2026-06-09T08:35:00Z' },
    ],
  },
  {
    id: 'doc-o03',
    docType: 'order',
    syncStatus: 'synced',
    orderStatus: 'shipped',
    pointId: points[6].id,
    salesRepId: reps[3].id,
    assignedRepId: null,
    createdAt: '2026-06-08T15:10:00Z',
    dueDate: '2026-06-22',
    items: [
      { productId: 'prd-02', qty: '30', availableQty: '30', shippedQty: '30' },
      { productId: 'prd-05', qty: '20', availableQty: '20', shippedQty: '20' },
    ],
    signaturePresent: false,
    photoCount: 0,
    statusHistory: [
      { status: 'new', at: '2026-06-08T15:10:00Z' },
      { status: 'shipped', at: '2026-06-09T06:40:00Z' },
    ],
  },
  {
    id: 'doc-o04',
    docType: 'order',
    syncStatus: 'synced',
    orderStatus: 'rejected',
    pointId: points[8].id,
    salesRepId: reps[4].id,
    assignedRepId: null,
    createdAt: '2026-06-08T16:20:00Z',
    items: items([['prd-01', '100', '0']]),
    signaturePresent: false,
    photoCount: 0,
    statusHistory: [
      { status: 'new', at: '2026-06-08T16:20:00Z' },
      { status: 'rejected', at: '2026-06-09T07:05:00Z' },
    ],
  },
  {
    // Заказ с дефицитом склада: запрос полного кол-ва → INSUFFICIENT, частичный (≤ available) → ok.
    id: 'doc-o05',
    docType: 'order',
    syncStatus: 'synced',
    orderStatus: 'new',
    pointId: points[10].id,
    salesRepId: reps[4].id,
    assignedRepId: null,
    createdAt: '2026-06-09T09:10:00Z',
    items: items([
      ['prd-03', '80', '50'],
      ['prd-04', '20', '20'],
    ]),
    signaturePresent: false,
    photoCount: 0,
    statusHistory: [{ status: 'new', at: '2026-06-09T09:10:00Z' }],
  },

  // ─── Поставки / возвраты / оплаты / выдача наличных ───
  {
    id: 'doc-d01',
    docType: 'delivery',
    syncStatus: 'synced',
    pointId: points[2].id,
    salesRepId: reps[1].id,
    createdAt: '2026-06-09T10:15:00Z',
    items: items([['prd-04', '24']]),
    signaturePresent: true,
    photoCount: 1,
    statusHistory: [{ status: 'synced', at: '2026-06-09T10:16:00Z' }],
  },
  {
    id: 'doc-r01',
    docType: 'return',
    syncStatus: 'synced',
    pointId: points[0].id,
    salesRepId: reps[0].id,
    createdAt: '2026-06-09T10:35:00Z',
    items: items([['prd-03', '6']]),
    signaturePresent: false,
    photoCount: 1,
    statusHistory: [{ status: 'synced', at: '2026-06-09T10:36:00Z' }],
  },
  {
    id: 'doc-r02',
    docType: 'return',
    syncStatus: 'sending',
    pointId: points[4].id,
    salesRepId: reps[2].id,
    createdAt: '2026-06-09T11:00:00Z',
    items: items([['prd-05', '4']]),
    signaturePresent: false,
    photoCount: 0,
    statusHistory: [{ status: 'sending', at: '2026-06-09T11:01:00Z' }],
  },
  {
    id: 'doc-p01',
    docType: 'payment',
    syncStatus: 'synced',
    pointId: points[0].id,
    salesRepId: reps[0].id,
    createdAt: '2026-06-09T10:40:00Z',
    paymentMethod: 'cash',
    items: [],
    signaturePresent: false,
    photoCount: 0,
    statusHistory: [{ status: 'synced', at: '2026-06-09T10:41:00Z' }],
  },
  {
    id: 'doc-p02',
    docType: 'payment',
    syncStatus: 'synced',
    pointId: points[7].id,
    salesRepId: reps[3].id,
    createdAt: '2026-06-09T11:10:00Z',
    paymentMethod: 'kaspi',
    items: [],
    signaturePresent: false,
    photoCount: 0,
    statusHistory: [{ status: 'synced', at: '2026-06-09T11:11:00Z' }],
  },
  {
    id: 'doc-h01',
    docType: 'cash_handout',
    syncStatus: 'synced',
    pointId: points[2].id,
    salesRepId: reps[1].id,
    createdAt: '2026-06-09T11:25:00Z',
    items: [],
    signaturePresent: false,
    photoCount: 0,
    statusHistory: [{ status: 'synced', at: '2026-06-09T11:26:00Z' }],
  },
  {
    id: 'doc-cr01',
    docType: 'cash_refund_request',
    syncStatus: 'synced',
    pointId: points[4].id,
    salesRepId: reps[2].id,
    createdAt: '2026-06-09T11:30:00Z',
    items: [],
    signaturePresent: false,
    photoCount: 0,
    statusHistory: [{ status: 'requested', at: '2026-06-09T11:31:00Z' }],
  },
];

/** Фиксированные суммы оплат/выдач (нет позиций) — отдельной картой. */
const fixedTotals: Record<string, string> = {
  'doc-p01': '2000000',
  'doc-p02': '1500000',
  'doc-h01': '3000000',
  'doc-cr01': '450000',
};

/* ─────────────────────────── Мутируемое состояние ─────────────────────────── */

let documents: DocFixture[] = seed.map((d) => ({ ...d, items: d.items.map((i) => ({ ...i })) }));

/** Снимок документов. */
export function allDocuments(): DocFixture[] {
  return documents;
}

/** Документ по id (или undefined). */
export function findDocument(id: string): DocFixture | undefined {
  return documents.find((d) => d.id === id);
}

function replaceDoc(updated: DocFixture): DocFixture {
  documents = documents.map((d) => (d.id === updated.id ? updated : d));
  return updated;
}

/* ─────────────────────────── Мапперы в форму контракта ─────────────────────────── */

function totalOf(d: DocFixture): string {
  return fixedTotals[d.id] ?? docTotal(d.items);
}

/** Элемент ленты документов (A13). */
export function toListItem(d: DocFixture): DocumentListItem {
  return {
    id: d.id,
    docType: d.docType,
    syncStatus: d.syncStatus,
    ...(d.orderStatus ? { orderStatus: d.orderStatus } : {}),
    point: pointRef(d.pointId),
    salesRep: repRef(d.salesRepId),
    totalMinor: totalOf(d),
    createdAt: d.createdAt,
    dueDate: d.dueDate ?? null,
    paymentMethod: d.paymentMethod ?? null,
  };
}

function toDocItem(d: DocFixture, it: DocItemFixture): DocItem {
  const p = products.find((x) => x.id === it.productId);
  const price = p ? p.priceMinor : '0';
  const isOrder = d.docType === 'order';
  const shipped = it.shippedQty ?? (isOrder ? '0' : undefined);
  const remaining =
    isOrder && shipped != null ? (BigInt(it.qty) - BigInt(shipped)).toString() : undefined;
  return {
    productId: it.productId,
    name: p ? p.name : 'Товар',
    qty: it.qty,
    priceMinor: price,
    sumMinor: lineSum(it.productId, it.qty),
    ...(shipped != null ? { shippedQty: shipped } : {}),
    ...(remaining != null ? { remainingQty: remaining } : {}),
  };
}

/** Карточка документа (A14). */
export function toDetail(d: DocFixture): DocumentDetail {
  return {
    id: d.id,
    docType: d.docType,
    syncStatus: d.syncStatus,
    ...(d.orderStatus ? { orderStatus: d.orderStatus } : {}),
    point: pointRef(d.pointId),
    salesRep: repRef(d.salesRepId),
    assignedRep: d.assignedRepId ? repRef(d.assignedRepId) : null,
    createdAt: d.createdAt,
    dueDate: d.dueDate ?? null,
    items: d.items.map((it) => toDocItem(d, it)),
    totalMinor: totalOf(d),
    paymentMethod: d.paymentMethod ?? null,
    signature: { present: d.signaturePresent, url: d.signaturePresent ? signatureUrl(d.id) : null },
    photos: buildPhotos(d.id, d.photoCount),
    statusHistory: d.statusHistory,
  };
}

function signatureUrl(id: string): string {
  return `https://picsum.photos/seed/sig-${id}/480/240`;
}

function buildPhotos(id: string, count: number): DocumentDetail['photos'] {
  const out: DocumentDetail['photos'] = [];
  for (let i = 0; i < count; i += 1) {
    out.push({
      url: `https://picsum.photos/seed/${id}-ph${i + 1}/640/480`,
      takenAt: `2026-06-09T08:${String((i * 11) % 60).padStart(2, '0')}:00Z`,
    });
  }
  return out;
}

/* ─────────────────────────── Действия над документом ─────────────────────────── */

/** Корректировка документа (A14): фиксируем в истории, возвращаем карточку. */
export function correctDocument(id: string, reason: string): DocumentDetail | undefined {
  const d = findDocument(id);
  if (!d) return undefined;
  const updated: DocFixture = {
    ...d,
    statusHistory: [...d.statusHistory, { status: `corrected: ${reason}`, at: '2026-06-09T12:00:00Z' }],
  };
  return toDetail(replaceDoc(updated));
}

/** Повторная отправка (A14): переводим в sending. */
export function resendDocument(id: string): DocumentDetail | undefined {
  const d = findDocument(id);
  if (!d) return undefined;
  const updated: DocFixture = {
    ...d,
    syncStatus: 'sending',
    statusHistory: [...d.statusHistory, { status: 'sending', at: '2026-06-09T12:05:00Z' }],
  };
  return toDetail(replaceDoc(updated));
}

/* ─────────────────────────── Обработка заказа (A15) ─────────────────────────── */

export type OrderActionError = 'ORDER_ALREADY_SHIPPED' | 'ORDER_NOT_NEW' | 'INSUFFICIENT_WAREHOUSE_STOCK';

export interface OrderActionResult {
  detail?: DocumentDetail;
  error?: OrderActionError;
}

function ensureNewOrder(d: DocFixture | undefined): OrderActionError | undefined {
  if (!d) return undefined; // 404 разбирается выше
  if (d.docType !== 'order') return 'ORDER_NOT_NEW';
  if (d.orderStatus === 'shipped') return 'ORDER_ALREADY_SHIPPED';
  if (d.orderStatus !== 'new') return 'ORDER_NOT_NEW';
  return undefined;
}

/** Отгрузка заказа (частичная допустима). */
export function shipOrder(
  id: string,
  shipItems: Array<{ productId: string; qty: string }>,
): OrderActionResult {
  const d = findDocument(id);
  if (!d) return {};
  const guard = ensureNewOrder(d);
  if (guard) return { error: guard };

  // Проверка доступности склада по каждой позиции.
  for (const si of shipItems) {
    const it = d.items.find((x) => x.productId === si.productId);
    const available = it?.availableQty != null ? BigInt(it.availableQty) : BigInt(it?.qty ?? '0');
    if (BigInt(si.qty || '0') > available) return { error: 'INSUFFICIENT_WAREHOUSE_STOCK' };
  }

  const newItems = d.items.map((it) => {
    const si = shipItems.find((x) => x.productId === it.productId);
    if (!si) return it;
    return { ...it, shippedQty: si.qty };
  });
  // Полностью отгружен, если каждая позиция отгружена в полном объёме.
  const fullyShipped = newItems.every((it) => BigInt(it.shippedQty ?? '0') >= BigInt(it.qty));
  const updated: DocFixture = {
    ...d,
    items: newItems,
    orderStatus: fullyShipped ? 'shipped' : 'new',
    statusHistory: [
      ...d.statusHistory,
      { status: fullyShipped ? 'shipped' : 'partially_shipped', at: '2026-06-09T12:10:00Z' },
    ],
  };
  return { detail: toDetail(replaceDoc(updated)) };
}

/** Назначить ТП на выгрузку (заказ остаётся new). */
export function assignRep(id: string, salesRepId: string): OrderActionResult {
  const d = findDocument(id);
  if (!d) return {};
  const guard = ensureNewOrder(d);
  if (guard) return { error: guard };
  const updated: DocFixture = {
    ...d,
    assignedRepId: salesRepId,
    statusHistory: [...d.statusHistory, { status: 'assigned', at: '2026-06-09T12:12:00Z' }],
  };
  return { detail: toDetail(replaceDoc(updated)) };
}

/** Снять назначенного ТП. */
export function unassignRep(id: string): OrderActionResult {
  const d = findDocument(id);
  if (!d) return {};
  const guard = ensureNewOrder(d);
  if (guard) return { error: guard };
  const updated: DocFixture = {
    ...d,
    assignedRepId: null,
    statusHistory: [...d.statusHistory, { status: 'unassigned', at: '2026-06-09T12:14:00Z' }],
  };
  return { detail: toDetail(replaceDoc(updated)) };
}

/** Отклонить заказ. */
export function rejectOrder(id: string): OrderActionResult {
  const d = findDocument(id);
  if (!d) return {};
  const guard = ensureNewOrder(d);
  if (guard) return { error: guard };
  const updated: DocFixture = {
    ...d,
    orderStatus: 'rejected',
    statusHistory: [...d.statusHistory, { status: 'rejected', at: '2026-06-09T12:16:00Z' }],
  };
  return { detail: toDetail(replaceDoc(updated)) };
}

/* ─────────────────────────── Денежные возвраты (A16) ─────────────────────────── */

interface CashRefundFixture {
  id: string;
  pointId: string;
  salesRepId: string;
  amountMinor: string;
  reason: string;
  status: CashRefundListItem['status'];
  method?: CashRefundMethod | null;
  createdAt: string;
}

const cashRefundSeed: CashRefundFixture[] = [
  { id: 'crr-01', pointId: points[0].id, salesRepId: reps[0].id, amountMinor: '450000', reason: 'Возврат за бракованный товар', status: 'requested', createdAt: '2026-06-09T08:10:00Z' },
  { id: 'crr-02', pointId: points[2].id, salesRepId: reps[1].id, amountMinor: '1200000', reason: 'Переплата по заказу', status: 'in_progress', createdAt: '2026-06-09T08:45:00Z' },
  { id: 'crr-03', pointId: points[4].id, salesRepId: reps[2].id, amountMinor: '300000', reason: 'Отмена доставки', status: 'requested', createdAt: '2026-06-09T09:20:00Z' },
  { id: 'crr-04', pointId: points[7].id, salesRepId: reps[3].id, amountMinor: '750000', reason: 'Возврат предоплаты', status: 'done', method: 'remote', createdAt: '2026-06-08T14:30:00Z' },
  { id: 'crr-05', pointId: points[8].id, salesRepId: reps[4].id, amountMinor: '200000', reason: 'Ошибочный платёж', status: 'rejected', createdAt: '2026-06-08T15:50:00Z' },
  { id: 'crr-06', pointId: points[10].id, salesRepId: reps[4].id, amountMinor: '980000', reason: 'Возврат за просроченный товар', status: 'requested', createdAt: '2026-06-09T10:05:00Z' },
];

let cashRefunds: CashRefundFixture[] = [...cashRefundSeed];

function toRefundItem(r: CashRefundFixture): CashRefundListItem {
  return {
    id: r.id,
    point: pointRef(r.pointId),
    salesRep: repRef(r.salesRepId),
    amountMinor: r.amountMinor,
    reason: r.reason,
    status: r.status,
    method: r.method ?? null,
    createdAt: r.createdAt,
  };
}

/** Снимок очереди денежных возвратов (в форме контракта). */
export function allCashRefunds(): CashRefundListItem[] {
  return cashRefunds.map(toRefundItem);
}

/** Возврат по id (или undefined). */
export function findCashRefund(id: string): CashRefundFixture | undefined {
  return cashRefunds.find((r) => r.id === id);
}

function replaceRefund(updated: CashRefundFixture): CashRefundListItem {
  cashRefunds = cashRefunds.map((r) => (r.id === updated.id ? updated : r));
  return toRefundItem(updated);
}

/** Взять в работу: requested → in_progress. */
export function takeRefund(id: string): CashRefundListItem | undefined {
  const r = findCashRefund(id);
  if (!r) return undefined;
  return replaceRefund({ ...r, status: 'in_progress' });
}

/** Выполнить: → done (фиксируем способ). */
export function fulfillRefund(id: string, method: CashRefundMethod): CashRefundListItem | undefined {
  const r = findCashRefund(id);
  if (!r) return undefined;
  return replaceRefund({ ...r, status: 'done', method });
}

/** Отклонить: → rejected. */
export function rejectRefund(id: string): CashRefundListItem | undefined {
  const r = findCashRefund(id);
  if (!r) return undefined;
  return replaceRefund({ ...r, status: 'rejected' });
}
