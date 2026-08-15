import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  receivablesApi,
  type AdjustDto,
  type Debtor,
  type DebtorsListParams,
  type LimitRow,
  type LimitsListParams,
  type PointReceivable,
  type ReceivablesSummary,
  type ReceivablesSummaryParams,
} from '@/api/receivables.api';
import { pointsApi } from '@/api/points.api';
import type { Paginated } from '@/api/types';

/* ─────────────────────────── Ключи запросов ─────────────────────────── */

export const receivablesKeys = {
  all: ['receivables'] as const,
  point: (pointId: string) => [...receivablesKeys.all, 'point', pointId] as const,
  summary: (params?: ReceivablesSummaryParams) =>
    [...receivablesKeys.all, 'summary', params ?? {}] as const,
  debtors: (params?: DebtorsListParams) =>
    [...receivablesKeys.all, 'debtors', params ?? {}] as const,
  limits: (params?: LimitsListParams) =>
    [...receivablesKeys.all, 'limits', params ?? {}] as const,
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

/* ─────────────────────────── A20 — лимиты и блокировки ─────────────────────────── */

/** A20 — лента лимитов и блокировок (пагинация {data,hasNextPage}; фильтры в params). */
export function useLimits(params?: LimitsListParams) {
  return useQuery<Paginated<LimitRow>>({
    queryKey: receivablesKeys.limits(params),
    queryFn: () => receivablesApi.limits(params),
    placeholderData: (prev) => prev,
  });
}

/**
 * A20 — действия над лимитом/блокировкой точки. Записи через A20-эндпоинт нет:
 * используем УЖЕ ЖИВЫЕ мутации точек (PATCH /points/:id/limit, POST block|unblock).
 * `reason` обязателен у всех трёх (K7/домен: иначе 422 REASON_REQUIRED) — UI гарантирует
 * непустой trimmed reason. На успехе инвалидируем ленту лимитов И ключи точек (карточка A8
 * могла измениться). Скоуп supervisor добивает бэкенд (403 SCOPE_FORBIDDEN на чужой точке).
 */
type LimitActionVars =
  | { id: string; action: 'block'; reason: string }
  | { id: string; action: 'unblock'; reason: string }
  | {
      id: string;
      action: 'limit';
      creditLimitMinor: string;
      /** Wave 20: `null` — сброс на лимит компании, строка — свой лимит просрочки точки. */
      overdueLimitMinor: string | null;
      reason: string;
    };

export function useLimitAction() {
  const qc = useQueryClient();
  return useMutation<unknown, unknown, LimitActionVars>({
    mutationFn: (vars) => {
      switch (vars.action) {
        case 'block':
          return pointsApi.block(vars.id, { reason: vars.reason });
        case 'unblock':
          return pointsApi.unblock(vars.id, { reason: vars.reason });
        case 'limit':
          return pointsApi.limit(vars.id, {
            creditLimitMinor: vars.creditLimitMinor,
            overdueLimitMinor: vars.overdueLimitMinor,
            reason: vars.reason,
          });
      }
    },
    onSuccess: () => {
      // Лента лимитов изменилась (лимит/блок/разблок).
      void qc.invalidateQueries({ queryKey: receivablesKeys.all });
      // Списки/карточка точек тоже затронуты (та же сущность).
      void qc.invalidateQueries({ queryKey: ['points'] });
    },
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
