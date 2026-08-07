import { http, HttpResponse, delay, type RequestHandler } from 'msw';
import {
  allCashRefunds,
  allDocuments,
  correctDocument,
  findCashRefund,
  findDocument,
  fulfillRefund,
  rejectOrder,
  rejectRefund,
  resendDocument,
  takeRefund,
  toDetail,
  toListItem,
  type OrderActionError,
} from '../data/documentsFixtures';
import { paginate } from '../data/paginate';
import type { CashRefundMethod } from '@/api/cashRefunds.api';

/**
 * MSW-хендлеры раздела «Документы, заказы, денежные возвраты» (A13–A16). Wave 3.
 * Формы — endpoints_admin.md §6 (список/карточка-заказ выведены — см. CONTRACT GAPS handoff).
 * Здесь живут ВСЕ пути раздела: /documents, /orders/:id/*, /cash-refund-requests*.
 */

const A = '/api/v1/admin';

const REASON_422 = {
  status: 422,
  code: 'REASON_REQUIRED',
  message: 'Укажите причину',
  errors: { reason: 'REASON_REQUIRED' },
} as const;

/** HTTP-код для доменной ошибки обработки заказа. */
function orderErrorResponse(error: OrderActionError) {
  const status = error === 'ORDER_ALREADY_SHIPPED' ? 409 : 422;
  const messages: Record<OrderActionError, string> = {
    ORDER_ALREADY_SHIPPED: 'Заказ уже отгружен',
    ORDER_NOT_NEW: 'Заказ больше не в статусе «новый»',
  };
  return HttpResponse.json({ status, code: error, message: messages[error] }, { status });
}

function notFound(code: string, message: string) {
  return HttpResponse.json({ status: 404, code, message }, { status: 404 });
}

export const documentsHandlers: RequestHandler[] = [
  /* ─────────────────────────── Документы (A13/A14) ─────────────────────────── */

  // GET /documents — лента с фильтрами + пагинация.
  http.get(`${A}/documents`, async ({ request }) => {
    await delay(300);
    const url = new URL(request.url);
    const docType = url.searchParams.get('docType');
    const salesRepId = url.searchParams.get('salesRepId');
    const pointId = url.searchParams.get('pointId');
    const status = url.searchParams.get('status');
    const dateFrom = url.searchParams.get('dateFrom');
    const dateTo = url.searchParams.get('dateTo');

    let rows = allDocuments().slice();
    if (docType) rows = rows.filter((d) => d.docType === docType);
    if (salesRepId) rows = rows.filter((d) => d.salesRepId === salesRepId);
    if (pointId) rows = rows.filter((d) => d.pointId === pointId);
    if (status) rows = rows.filter((d) => d.syncStatus === status || d.orderStatus === status);
    if (dateFrom) rows = rows.filter((d) => d.createdAt.slice(0, 10) >= dateFrom);
    if (dateTo) rows = rows.filter((d) => d.createdAt.slice(0, 10) <= dateTo);

    rows.sort((a, b) => (a.createdAt < b.createdAt ? 1 : -1));
    return HttpResponse.json(paginate(rows.map(toListItem), url));
  }),

  // GET /documents/:id — карточка или 404.
  http.get(`${A}/documents/:id`, async ({ params }) => {
    await delay(300);
    const d = findDocument(String(params.id));
    if (!d) return notFound('DOCUMENT_NOT_FOUND', 'Документ не найден');
    return HttpResponse.json(toDetail(d));
  }),

  // POST /documents/:id/correct — корректировка (reason обязателен).
  http.post(`${A}/documents/:id/correct`, async ({ params, request }) => {
    if (!findDocument(String(params.id))) return notFound('DOCUMENT_NOT_FOUND', 'Документ не найден');
    const body = (await request.json().catch(() => ({}))) as { reason?: string };
    if (!body.reason || !body.reason.trim()) return HttpResponse.json(REASON_422, { status: 422 });
    return HttpResponse.json(correctDocument(String(params.id), body.reason.trim()));
  }),

  // POST /documents/:id/resend — повторная отправка (идемпотентно).
  http.post(`${A}/documents/:id/resend`, ({ params }) => {
    if (!findDocument(String(params.id))) return notFound('DOCUMENT_NOT_FOUND', 'Документ не найден');
    return HttpResponse.json(resendDocument(String(params.id)));
  }),

  /* ─────────────────────────── Обработка заказа (A15) ───────────────────────────
   * Только отклонение: заказ всегда исполняет ТП выгрузкой из машины, `ship`/`assign-rep`/
   * `unassign-rep` сняты вместе с развилкой «склад/ТП» (решение владельца 2026-08-08).
   */

  // POST /orders/:id/reject — отклонить (reason обязателен).
  http.post(`${A}/orders/:id/reject`, async ({ params, request }) => {
    const d = findDocument(String(params.id));
    if (!d) return notFound('ORDER_NOT_FOUND', 'Заказ не найден');
    const body = (await request.json().catch(() => ({}))) as { reason?: string };
    if (!body.reason || !body.reason.trim()) return HttpResponse.json(REASON_422, { status: 422 });
    const res = rejectOrder(String(params.id));
    if (res.error) return orderErrorResponse(res.error);
    return HttpResponse.json(res.detail);
  }),

  /* ─────────────────────────── Денежные возвраты (A16) ─────────────────────────── */

  // GET /cash-refund-requests — очередь с фильтром по статусу + пагинация.
  http.get(`${A}/cash-refund-requests`, async ({ request }) => {
    await delay(300);
    const url = new URL(request.url);
    const status = url.searchParams.get('status');
    let rows = allCashRefunds();
    if (status) rows = rows.filter((r) => r.status === status);
    rows.sort((a, b) => (a.createdAt < b.createdAt ? 1 : -1));
    return HttpResponse.json(paginate(rows, url));
  }),

  // POST /cash-refund-requests/:id/take — взять в работу.
  http.post(`${A}/cash-refund-requests/:id/take`, ({ params }) => {
    if (!findCashRefund(String(params.id))) return notFound('CASH_REFUND_NOT_FOUND', 'Запрос не найден');
    return HttpResponse.json(takeRefund(String(params.id)));
  }),

  // POST /cash-refund-requests/:id/fulfill — выполнить (method + reason обязательны).
  http.post(`${A}/cash-refund-requests/:id/fulfill`, async ({ params, request }) => {
    if (!findCashRefund(String(params.id))) return notFound('CASH_REFUND_NOT_FOUND', 'Запрос не найден');
    const body = (await request.json().catch(() => ({}))) as {
      method?: CashRefundMethod;
      reason?: string;
    };
    if (!body.reason || !body.reason.trim()) return HttpResponse.json(REASON_422, { status: 422 });
    const method: CashRefundMethod = body.method === 'cash' ? 'cash' : 'remote';
    return HttpResponse.json(fulfillRefund(String(params.id), method));
  }),

  // POST /cash-refund-requests/:id/reject — отклонить (reason обязателен).
  http.post(`${A}/cash-refund-requests/:id/reject`, async ({ params, request }) => {
    if (!findCashRefund(String(params.id))) return notFound('CASH_REFUND_NOT_FOUND', 'Запрос не найден');
    const body = (await request.json().catch(() => ({}))) as { reason?: string };
    if (!body.reason || !body.reason.trim()) return HttpResponse.json(REASON_422, { status: 422 });
    return HttpResponse.json(rejectRefund(String(params.id)));
  }),
];
