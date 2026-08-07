import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
// Кросс-фичевый импорт ключей: исполнение наличного возврата двигает кассу компании (A30).
import { cashDeskKeys } from '@/features/cash-desk/queries';
import {
  documentsApi,
  type DocumentDetail,
  type DocumentListItem,
  type DocumentsListParams,
  type CorrectDto,
} from '@/api/documents.api';
import {
  ordersApi,
  type ShipDto,
  type AssignRepDto,
  type RejectDto as OrderRejectDto,
} from '@/api/orders.api';
import {
  cashRefundsApi,
  type CashRefundListItem,
  type CashRefundsListParams,
  type FulfillDto,
  type RejectDto as RefundRejectDto,
} from '@/api/cashRefunds.api';
import type { Paginated } from '@/api/types';

/* ─────────────────────────── Ключи запросов ─────────────────────────── */

export const documentKeys = {
  all: ['documents'] as const,
  lists: () => [...documentKeys.all, 'list'] as const,
  list: (params: DocumentsListParams) => [...documentKeys.lists(), params] as const,
  details: () => [...documentKeys.all, 'detail'] as const,
  detail: (id: string) => [...documentKeys.details(), id] as const,
};

export const cashRefundKeys = {
  all: ['cashRefunds'] as const,
  lists: () => [...cashRefundKeys.all, 'list'] as const,
  list: (params: CashRefundsListParams) => [...cashRefundKeys.lists(), params] as const,
};

/* ─────────────────────────── Документы (A13/A14) ─────────────────────────── */

/** A13 — лента документов (пагинация). */
export function useDocuments(params: DocumentsListParams) {
  return useQuery<Paginated<DocumentListItem>>({
    queryKey: documentKeys.list(params),
    queryFn: () => documentsApi.list(params),
    placeholderData: (prev) => prev,
  });
}

/** A14 — карточка документа (404 DOCUMENT_NOT_FOUND — у вызывающего). */
export function useDocument(id: string | undefined) {
  return useQuery<DocumentDetail>({
    queryKey: documentKeys.detail(id ?? ''),
    queryFn: () => documentsApi.get(id as string),
    enabled: Boolean(id),
    retry: false,
  });
}

/** Инвалидация карточки документа + всех лент (после мутации). */
function useInvalidateDocument() {
  const qc = useQueryClient();
  return (id: string) => {
    void qc.invalidateQueries({ queryKey: documentKeys.detail(id) });
    void qc.invalidateQueries({ queryKey: documentKeys.lists() });
  };
}

/** A14 — корректировка документа (reason). */
export function useCorrectDocument() {
  const invalidate = useInvalidateDocument();
  return useMutation<DocumentDetail, unknown, { id: string; dto: CorrectDto }>({
    mutationFn: ({ id, dto }) => documentsApi.correct(id, dto),
    onSuccess: (_d, { id }) => invalidate(id),
  });
}

/** A14 — повтор отправки. Бэкенд возвращает пустое тело (void). */
export function useResendDocument() {
  const invalidate = useInvalidateDocument();
  return useMutation<void, unknown, { id: string }>({
    mutationFn: ({ id }) => documentsApi.resend(id),
    onSuccess: (_d, { id }) => invalidate(id),
  });
}

/* ─────────────────────────── Обработка заказа (A15) ─────────────────────────── */

/** A15 — отгрузка заказа. */
export function useShipOrder() {
  const invalidate = useInvalidateDocument();
  return useMutation<DocumentDetail, unknown, { id: string; dto: ShipDto }>({
    mutationFn: ({ id, dto }) => ordersApi.ship(id, dto),
    onSuccess: (_d, { id }) => invalidate(id),
  });
}

/** A15 — назначить ТП. */
export function useAssignRep() {
  const invalidate = useInvalidateDocument();
  return useMutation<DocumentDetail, unknown, { id: string; dto: AssignRepDto }>({
    mutationFn: ({ id, dto }) => ordersApi.assignRep(id, dto),
    onSuccess: (_d, { id }) => invalidate(id),
  });
}

/** A15 — снять назначенного ТП. */
export function useUnassignRep() {
  const invalidate = useInvalidateDocument();
  return useMutation<DocumentDetail, unknown, { id: string }>({
    mutationFn: ({ id }) => ordersApi.unassignRep(id),
    onSuccess: (_d, { id }) => invalidate(id),
  });
}

/** A15 — отклонить заказ (reason). */
export function useRejectOrder() {
  const invalidate = useInvalidateDocument();
  return useMutation<DocumentDetail, unknown, { id: string; dto: OrderRejectDto }>({
    mutationFn: ({ id, dto }) => ordersApi.reject(id, dto),
    onSuccess: (_d, { id }) => invalidate(id),
  });
}

/* ─────────────────────────── Денежные возвраты (A16) ─────────────────────────── */

/** A16 — очередь денежных возвратов (пагинация). */
export function useCashRefunds(params: CashRefundsListParams) {
  return useQuery<Paginated<CashRefundListItem>>({
    queryKey: cashRefundKeys.list(params),
    queryFn: () => cashRefundsApi.list(params),
    placeholderData: (prev) => prev,
  });
}

function useInvalidateCashRefunds() {
  const qc = useQueryClient();
  return () => void qc.invalidateQueries({ queryKey: cashRefundKeys.lists() });
}

/** A16 — взять возврат в работу. */
export function useTakeRefund() {
  const invalidate = useInvalidateCashRefunds();
  return useMutation<CashRefundListItem, unknown, { id: string }>({
    mutationFn: ({ id }) => cashRefundsApi.take(id),
    onSuccess: () => invalidate(),
  });
}

/**
 * A16 — выполнить возврат (method + reason).
 *
 * ⚠ С Wave 14 исполнение НАЛИЧНОГО возврата уменьшает кассу компании (движение `refund_out`),
 * поэтому инвалидируем и A30: иначе при `staleTime` 30s возврат на экран кассы показал бы
 * старый баланс и ленту без нового движения. Возврат «переводом» кассу не трогает —
 * лишняя инвалидация там безвредна.
 */
export function useFulfillRefund() {
  const qc = useQueryClient();
  const invalidate = useInvalidateCashRefunds();
  return useMutation<CashRefundListItem, unknown, { id: string; dto: FulfillDto }>({
    mutationFn: ({ id, dto }) => cashRefundsApi.fulfill(id, dto),
    onSuccess: () => {
      invalidate();
      void qc.invalidateQueries({ queryKey: cashDeskKeys.all });
    },
  });
}

/** A16 — отклонить возврат (reason). */
export function useRejectRefund() {
  const invalidate = useInvalidateCashRefunds();
  return useMutation<CashRefundListItem, unknown, { id: string; dto: RefundRejectDto }>({
    mutationFn: ({ id, dto }) => cashRefundsApi.reject(id, dto),
    onSuccess: () => invalidate(),
  });
}
