import { useMemo, useState } from 'react';
import { toast } from 'sonner';
import {
  AlertTriangle,
  CheckCircle2,
  Clock,
  FileWarning,
  RadioTower,
  RefreshCw,
  Send,
  Users,
} from 'lucide-react';
import type { ColumnDef } from '@tanstack/react-table';
import type { LucideIcon } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { DataTable } from '@/components/data-table/DataTable';
import { Pagination } from '@/components/data-table/Pagination';
import { TableSkeleton } from '@/components/feedback/TableSkeleton';
import { ErrorState } from '@/components/feedback/ErrorState';
import { EmptyState } from '@/components/feedback/EmptyState';
import { ConfirmDialog } from '@/components/feedback/ConfirmDialog';
import { SyncStatusBadge } from '@/components/status/badges';
import type { SyncErrorItem } from '@/api/sync.api';
import { formatDateTime } from '@/lib/date';
import { toastApiError } from '@/lib/errors';
import { getRole, isAdmin } from '@/lib/scope';
import { useAuthStore } from '@/features/auth/store';
import { useSyncMonitor, useSyncErrors, useCloseSyncError } from './queries';
import { entityTypeLabel, syncErrorHint } from './lib';

const LIMIT = 50;

/** Карточка-метрика сводки монитора (значение + иконка, опц. акцент). */
function MetricCard({
  label,
  value,
  icon: Icon,
  tone = 'default',
}: {
  label: string;
  value: string | number;
  icon: LucideIcon;
  tone?: 'default' | 'warning' | 'danger';
}) {
  const accent =
    tone === 'danger'
      ? 'text-destructive'
      : tone === 'warning'
        ? 'text-warning'
        : 'text-muted-foreground';
  return (
    <div className="rounded-lg border bg-card p-4">
      <div className="flex items-center justify-between gap-2">
        <span className="text-sm text-muted-foreground">{label}</span>
        <Icon className={`size-4 ${accent}`} aria-hidden="true" />
      </div>
      <p className="mt-1 text-2xl font-semibold tabular-nums">{value}</p>
    </div>
  );
}

/** A24 — Монитор синхронизации: сводка очереди + лента ошибок с ручным закрытием. */
export function SyncMonitorPage() {
  const role = getRole(useAuthStore((s) => s.user));
  const canClose = isAdmin(role);

  const [page, setPage] = useState(1);
  const [closing, setClosing] = useState<SyncErrorItem | null>(null);

  const monitor = useSyncMonitor();
  const params = useMemo(() => ({ page, limit: LIMIT }), [page]);
  const errors = useSyncErrors(params);
  const closeError = useCloseSyncError();

  async function handleClose(reason?: string) {
    if (!closing) return;
    try {
      await closeError.mutateAsync({ id: closing.id, dto: { reason: reason ?? '' } });
      toast.success('Ошибка закрыта');
      setClosing(null);
    } catch (err) {
      toastApiError(err);
    }
  }

  const columns: ColumnDef<SyncErrorItem, unknown>[] = useMemo(
    () => [
      {
        id: 'time',
        header: 'Время',
        cell: ({ row }) => (
          <span className="whitespace-nowrap text-sm">{formatDateTime(row.original.occurredAt)}</span>
        ),
      },
      {
        id: 'entity',
        header: 'Объект',
        cell: ({ row }) => (
          <span className="text-sm font-medium">{entityTypeLabel(row.original.entityType)}</span>
        ),
      },
      {
        id: 'rep',
        header: 'ТП',
        cell: ({ row }) => (
          <span className="text-sm text-muted-foreground">
            {row.original.salesRep?.fullName ?? '—'}
          </span>
        ),
      },
      {
        id: 'message',
        header: 'Ошибка',
        cell: ({ row }) => {
          const hint = syncErrorHint(row.original.message);
          return (
            <div className="space-y-1">
              <span className="inline-flex items-center gap-1.5 text-sm text-destructive">
                <AlertTriangle className="size-3.5 shrink-0" aria-hidden="true" />
                {row.original.message ?? 'Ошибка синхронизации'}
              </span>
              {hint && <p className="text-xs text-muted-foreground">{hint}</p>}
            </div>
          );
        },
      },
      {
        id: 'status',
        header: 'Статус',
        cell: ({ row }) => <SyncStatusBadge status={row.original.syncStatus} />,
      },
      {
        id: 'actions',
        header: '',
        cell: ({ row }) =>
          canClose ? (
            <Button
              variant="outline"
              size="sm"
              onClick={() => setClosing(row.original)}
            >
              <CheckCircle2 />
              Закрыть
            </Button>
          ) : null,
      },
    ],
    [canClose],
  );

  const rows = errors.data?.data ?? [];

  return (
    <div className="space-y-4">
      <h1 className="text-xl font-semibold sm:text-2xl">Монитор синхронизации</h1>

      {/* ─── Сводка ─── */}
      {monitor.isLoading ? (
        <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
          {Array.from({ length: 4 }).map((_, i) => (
            <div key={i} className="h-24 animate-pulse rounded-lg border bg-card" />
          ))}
        </div>
      ) : monitor.isError ? (
        <ErrorState error={monitor.error} onRetry={() => monitor.refetch()} />
      ) : monitor.data ? (
        <>
          <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
            <MetricCard label="В очереди" value={monitor.data.queue.pending} icon={Clock} />
            <MetricCard label="Отправляются" value={monitor.data.queue.sending} icon={Send} />
            <MetricCard
              label="С ошибкой"
              value={monitor.data.queue.error}
              icon={AlertTriangle}
              tone={monitor.data.queue.error > 0 ? 'danger' : 'default'}
            />
            <MetricCard
              label="Проблемные документы"
              value={monitor.data.problemDocsCount}
              icon={FileWarning}
              tone={monitor.data.problemDocsCount > 0 ? 'warning' : 'default'}
            />
          </div>
          <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
            <MetricCard label="Активные смены" value={monitor.data.activeShifts} icon={Users} />
            <div className="rounded-lg border bg-card p-4 lg:col-span-3">
              <div className="flex items-center justify-between gap-2">
                <span className="text-sm text-muted-foreground">Последняя синхронизация</span>
                <RadioTower className="size-4 text-muted-foreground" aria-hidden="true" />
              </div>
              <p className="mt-1 text-lg font-medium">{formatDateTime(monitor.data.lastSyncAt)}</p>
            </div>
          </div>
        </>
      ) : null}

      {/* ─── Ошибки синхронизации ─── */}
      <section className="space-y-3">
        <h2 className="flex items-center gap-2 text-base font-semibold">
          <AlertTriangle className="size-4 text-destructive" aria-hidden="true" />
          Ошибки синхронизации
        </h2>

        {errors.isLoading ? (
          <TableSkeleton rows={6} cols={6} />
        ) : errors.isError ? (
          <ErrorState error={errors.error} onRetry={() => errors.refetch()} />
        ) : rows.length === 0 ? (
          <EmptyState
            icon={CheckCircle2}
            title="Ошибок нет"
            hint="Все объекты синхронизированы — очередь ошибок пуста."
          />
        ) : (
          <>
            <div aria-busy={errors.isFetching}>
              <DataTable columns={columns} data={rows} />
            </div>
            <Pagination
              page={page}
              limit={LIMIT}
              hasNextPage={errors.data?.hasNextPage ?? false}
              onPrev={() => setPage((p) => Math.max(1, p - 1))}
              onNext={() => setPage((p) => p + 1)}
            />
          </>
        )}
      </section>

      {/* ─── Закрытие ошибки (admin) ─── */}
      <ConfirmDialog
        open={Boolean(closing)}
        onOpenChange={(v) => !v && setClosing(null)}
        title="Закрыть ошибку синхронизации?"
        description="Ошибка будет помечена обработанной вручную. Основание попадёт в журнал аудита."
        confirmLabel="Закрыть ошибку"
        withReason
        reasonRequired
        reasonLabel="Основание"
        reasonPlaceholder="Причина ручного закрытия"
        loading={closeError.isPending}
        onConfirm={(reason) => void handleClose(reason)}
      />

      {/* Подсказка про resend живёт в карточке документа (A14). */}
      <p className="flex items-center gap-1.5 text-xs text-muted-foreground">
        <RefreshCw className="size-3.5" aria-hidden="true" />
        Повторную отправку проблемного объекта выполняйте из его карточки документа.
      </p>
    </div>
  );
}
