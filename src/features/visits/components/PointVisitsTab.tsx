import { Footprints } from 'lucide-react';
import { TableSkeleton } from '@/components/feedback/TableSkeleton';
import { ErrorState } from '@/components/feedback/ErrorState';
import { EmptyState } from '@/components/feedback/EmptyState';
import { useVisits } from '../queries';
import { VisitsList } from './VisitsList';

/** Вкладка «Визиты» карточки точки (A8): лента визитов точки со ссылкой на /visits/:id. */
export function PointVisitsTab({ pointId }: { pointId: string }) {
  const { data, isLoading, isError, error, refetch } = useVisits({ pointId, limit: 50 });
  const visits = data?.data ?? [];

  if (isLoading) return <TableSkeleton rows={4} cols={2} />;
  if (isError) return <ErrorState error={error} onRetry={() => refetch()} />;
  if (visits.length === 0) {
    return (
      <EmptyState
        icon={Footprints}
        title="Визитов нет"
        hint="По этой точке ещё не зафиксировано визитов."
      />
    );
  }

  // Точка известна из карточки — скрываем её, показываем ТП.
  return <VisitsList visits={visits} showPoint={false} showRep />;
}
