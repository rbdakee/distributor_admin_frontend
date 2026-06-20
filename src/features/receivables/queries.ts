import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  receivablesApi,
  type AdjustDto,
  type Debtor,
  type DebtorsListParams,
  type PointReceivable,
  type ReceivablesSummary,
  type ReceivablesSummaryParams,
} from '@/api/receivables.api';
import type { Paginated } from '@/api/types';

/* ─────────────────────────── Ключи запросов ─────────────────────────── */

export const receivablesKeys = {
  all: ['receivables'] as const,
  point: (pointId: string) => [...receivablesKeys.all, 'point', pointId] as const,
  summary: (params?: ReceivablesSummaryParams) =>
    [...receivablesKeys.all, 'summary', params ?? {}] as const,
  debtors: (params?: DebtorsListParams) =>
    [...receivablesKeys.all, 'debtors', params ?? {}] as const,
};

/* Ключ карточки точки (A8) — для инвалидации после возможной автоблокировки.
 * Дублируется локально, чтобы не импортировать из чужой фич-сессии (points). */
const pointDetailKey = (id: string) => ['points', 'detail', id] as const;

/* ─────────────────────────── A17 — KPI-сводка дебиторки ─────────────────────────── */

/** A17 — сводка дебиторки (totals + aging). Фильтр по региону в params. */
export function useReceivablesSummary(params?: ReceivablesSummaryParams) {
  return useQuery<ReceivablesSummary>({
    queryKey: receivablesKeys.summary(params),
    queryFn: () => receivablesApi.summary(params),
  });
}

/* ─────────────────────────── A18 — реестр должников ─────────────────────────── */

/** A18 — реестр должников (пагинация {data,hasNextPage}; фильтры в params). */
export function useDebtors(params?: DebtorsListParams) {
  return useQuery<Paginated<Debtor>>({
    queryKey: receivablesKeys.debtors(params),
    queryFn: () => receivablesApi.debtors(params),
    placeholderData: (prev) => prev,
  });
}

/* ─────────────────────────── A19 — сверка дебиторки ─────────────────────────── */

/** Сверка дебиторки точки (GET /receivables/points/:id). Имя точки вложено в `point`. */
export function usePointReceivable(pointId: string | undefined) {
  return useQuery<PointReceivable>({
    queryKey: receivablesKeys.point(pointId ?? ''),
    queryFn: () => receivablesApi.getPoint(pointId as string),
    enabled: Boolean(pointId),
  });
}

/**
 * Корректировка долга точки. На успехе инвалидирует рекон точки и карточку точки
 * (долг/автоблокировка могли измениться).
 */
export function useAdjustReceivable(pointId: string) {
  const qc = useQueryClient();
  return useMutation<PointReceivable, unknown, AdjustDto>({
    mutationFn: (dto) => receivablesApi.adjust(pointId, dto),
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: receivablesKeys.point(pointId) });
      // Долг точки изменился → карточка точки (A8) могла автоблокироваться.
      void qc.invalidateQueries({ queryKey: pointDetailKey(pointId) });
    },
  });
}
