import { useNavigate } from 'react-router-dom';
import { FileText } from 'lucide-react';
import { TableSkeleton } from '@/components/feedback/TableSkeleton';
import { ErrorState } from '@/components/feedback/ErrorState';
import { EmptyState } from '@/components/feedback/EmptyState';
import { DocTypeBadge, SyncStatusBadge } from '@/components/status/badges';
import { formatMinorToTenge } from '@/lib/money';
import { formatDateTime } from '@/lib/date';
import { useDocuments } from '../queries';

/** Вкладка «Документы» карточки точки (A8): документы точки со ссылкой на /documents/:id. */
export function PointDocumentsTab({ pointId }: { pointId: string }) {
  const navigate = useNavigate();
  const { data, isLoading, isError, error, refetch } = useDocuments({ pointId, limit: 50 });
  const docs = data?.data ?? [];

  if (isLoading) return <TableSkeleton rows={4} cols={2} />;
  if (isError) return <ErrorState error={error} onRetry={() => refetch()} />;
  if (docs.length === 0) {
    return (
      <EmptyState
        icon={FileText}
        title="Документов нет"
        hint="По этой точке ещё не зафиксировано документов."
      />
    );
  }

  return (
    <ul className="divide-y rounded-lg border bg-card">
      {docs.map((d) => (
        <li key={d.id}>
          <button
            type="button"
            onClick={() => navigate(`/documents/${d.id}`)}
            className="flex w-full flex-wrap items-center justify-between gap-2 px-4 py-3 text-left transition-colors hover:bg-accent/5"
          >
            <div className="flex flex-wrap items-center gap-2">
              <DocTypeBadge value={d.docType} />
              <SyncStatusBadge status={d.syncStatus} />
              <span className="text-xs text-muted-foreground">{formatDateTime(d.createdAt)}</span>
            </div>
            <span className="ml-auto tabular-nums text-sm font-medium">
              {formatMinorToTenge(d.totalMinor)}
            </span>
          </button>
        </li>
      ))}
    </ul>
  );
}
