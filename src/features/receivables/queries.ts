import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  receivablesApi,
  type AdjustDto,
  type PointReceivable,
} from '@/api/receivables.api';
import { pointsApi, type Point } from '@/api/points.api';

/* ─────────────────────────── Ключи запросов ─────────────────────────── */

export const receivablesKeys = {
  all: ['receivables'] as const,
  point: (pointId: string) => [...receivablesKeys.all, 'point', pointId] as const,
};

/* Ключ карточки точки (A8) — для инвалидации после возможной автоблокировки.
 * Дублируется локально, чтобы не импортировать из чужой фич-сессии (points). */
const pointDetailKey = (id: string) => ['points', 'detail', id] as const;

/* ─────────────────────────── A19 — сверка дебиторки ─────────────────────────── */

/** Сверка дебиторки точки (GET /receivables/points/:id). */
export function usePointReceivable(pointId: string | undefined) {
  return useQuery<PointReceivable>({
    queryKey: receivablesKeys.point(pointId ?? ''),
    queryFn: () => receivablesApi.getPoint(pointId as string),
    enabled: Boolean(pointId),
  });
}

/**
 * Имя точки резолвим клиентом: рекон отдаёт только tradePointId.
 * TODO(P2): replace with backend-embedded point.name.
 */
export function usePointName(pointId: string | undefined) {
  return useQuery<Point>({
    queryKey: pointDetailKey(pointId ?? ''),
    queryFn: () => pointsApi.get(pointId as string),
    enabled: Boolean(pointId),
    staleTime: 60_000,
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
