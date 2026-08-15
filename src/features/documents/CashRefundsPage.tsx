import { useCallback, useMemo, useState } from 'react';
import { toast } from 'sonner';
import { HandCoins, ShieldX } from 'lucide-react';
import type { ColumnDef } from '@tanstack/react-table';
import { Button } from '@/components/ui/button';
import { Label } from '@/components/ui/label';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import { Textarea } from '@/components/ui/textarea';
import { DataTable } from '@/components/data-table/DataTable';
import { FilterBar } from '@/components/data-table/FilterBar';
import { Pagination } from '@/components/data-table/Pagination';
import { TableSkeleton } from '@/components/feedback/TableSkeleton';
import { ErrorState } from '@/components/feedback/ErrorState';
import { EmptyState } from '@/components/feedback/EmptyState';
import { ConfirmDialog } from '@/components/feedback/ConfirmDialog';
import { ResponsiveDialog } from '@/components/adaptive/ResponsiveDialog';
import { CashRefundStatusBadge } from '@/components/status/badges';
import type { CashRefundMethod } from '@/api/cashRefunds.api';
import type { CashRefundListItem, CashRefundsListParams } from '@/api/cashRefunds.api';
import type { CashRefundStatus } from '@/api/types';
import { formatMinorToTenge } from '@/lib/money';
import { formatDateTime } from '@/lib/date';
import { parseApiError, toastApiError } from '@/lib/errors';
import { getRole, isAdmin } from '@/lib/scope';
import { refLabel } from '@/lib/ref';
import { useAuthStore } from '@/features/auth/store';
import { useCashRefunds, useTakeRefund, useFulfillRefund, useRejectRefund } from './queries';
import { CASH_REFUND_METHODS, cashRefundMethodLabel } from './lib';

const LIMIT = 50;
const ALL = '__all__';

/** A16 — Денежные возвраты (admin): очередь запросов от ТП, take/fulfill/reject. */
export function CashRefundsPage() {
  const role = getRole(useAuthStore((s) => s.user));

  const [status, setStatus] = useState<CashRefundStatus | undefined>(undefined);
  const [search, setSearch] = useState('');
  const [page, setPage] = useState(1);

  // Диалоги.
  const [rejecting, setRejecting] = useState<CashRefundListItem | null>(null);
  const [fulfilling, setFulfilling] = useState<CashRefundListItem | null>(null);
  const [method, setMethod] = useState<CashRefundMethod>('remote');
  const [fulfillReason, setFulfillReason] = useState('');

  const take = useTakeRefund();
  const fulfill = useFulfillRefund();
  const reject = useRejectRefund();

  function resetPageOn<T>(setter: (v: T) => void) {
    return (v: T) => {
      setter(v);
      setPage(1);
    };
  }

  const params: CashRefundsListParams = useMemo(() => {
    const p: CashRefundsListParams = { page, limit: LIMIT };
    if (status) p.status = status;
    return p;
  }, [page, status]);

  const { data, isLoading, isError, error, refetch, isFetching } = useCashRefunds(params);

  const rows = useMemo(() => {
    const all = data?.data ?? [];
    const q = search.trim().toLowerCase();
    if (!q) return all;
    return all.filter(
      (r) =>
        refLabel(r.point).toLowerCase().includes(q) ||
        refLabel(r.salesRep).toLowerCase().includes(q) ||
        r.reason.toLowerCase().includes(q),
    );
  }, [data, search]);

  const handleTake = useCallback(
    async (r: CashRefundListItem) => {
      try {
        await take.mutateAsync({ id: r.id });
        toast.success('Возврат взят в работу');
      } catch (err) {
        toastApiError(err);
      }
    },
    [take],
  );

  async function handleFulfill() {
    if (!fulfilling) return;
    try {
      await fulfill.mutateAsync({ id: fulfilling.id, dto: { method, reason: fulfillReason.trim() } });
      toast.success('Денежный возврат выполнен');
      setFulfilling(null);
      setFulfillReason('');
      setMethod('remote');
    } catch (err) {
      /* Wave 19: нехватка денег бьёт по КАРМАНУ — с этого релиза и на переводе тоже.
         Транзакция откатывается целиком: запрос остаётся in_progress, долг не меняется. */
      const apiErr = parseApiError(err);
      if (apiErr.status === 422 && apiErr.code === 'INSUFFICIENT_CASH_DESK') {
        toast.error(
          method === 'cash'
            ? 'В наличном кармане кассы недостаточно денег — возврат не проведён'
            : 'В безналичном кармане кассы недостаточно денег — возврат не проведён',
        );
        return;
      }
      toastApiError(err);
    }
  }

  async function handleReject(reason?: string) {
    if (!rejecting) return;
    try {
      await reject.mutateAsync({ id: rejecting.id, dto: { reason: reason ?? '' } });
      toast.success('Возврат отклонён');
      setRejecting(null);
    } catch (err) {
      toastApiError(err);
    }
  }

  const columns: ColumnDef<CashRefundListItem, unknown>[] = useMemo(
    () => [
      {
        id: 'time',
        header: 'Дата',
        cell: ({ row }) => (
          <span className="whitespace-nowrap text-sm">{formatDateTime(row.original.createdAt)}</span>
        ),
      },
      {
        id: 'point',
        header: 'Точка',
        cell: ({ row }) => <span className="text-sm font-medium">{refLabel(row.original.point)}</span>,
      },
      {
        id: 'amount',
        header: 'Сумма',
        cell: ({ row }) => (
          <span className="tabular-nums text-sm font-medium">
            {formatMinorToTenge(row.original.amountMinor)}
          </span>
        ),
      },
      {
        id: 'reason',
        header: 'Основание',
        cell: ({ row }) => (
          <span className="text-sm text-muted-foreground">{row.original.reason}</span>
        ),
      },
      {
        id: 'status',
        header: 'Статус',
        cell: ({ row }) => (
          <div className="flex flex-wrap items-center gap-1.5">
            <CashRefundStatusBadge status={row.original.status} />
            {row.original.method && (
              <span className="text-xs text-muted-foreground">
                {cashRefundMethodLabel(row.original.method)}
              </span>
            )}
          </div>
        ),
      },
      {
        id: 'actions',
        header: '',
        cell: ({ row }) => {
          const r = row.original;
          const busy = take.isPending || fulfill.isPending || reject.isPending;
          if (r.status === 'requested') {
            // «Отклонить» доступен только из in_progress (бэкенд reject из requested → 422).
            // Сначала «Взять в работу», затем — «Выполнить»/«Отклонить».
            return (
              <div className="flex flex-wrap justify-end gap-2">
                <Button size="sm" variant="outline" disabled={busy} onClick={() => void handleTake(r)}>
                  Взять
                </Button>
              </div>
            );
          }
          if (r.status === 'in_progress') {
            return (
              <div className="flex flex-wrap justify-end gap-2">
                <Button size="sm" disabled={busy} onClick={() => setFulfilling(r)}>
                  Выполнить
                </Button>
                <Button size="sm" variant="ghost" disabled={busy} onClick={() => setRejecting(r)}>
                  Отклонить
                </Button>
              </div>
            );
          }
          return <span className="text-xs text-muted-foreground">—</span>;
        },
      },
    ],
    [take.isPending, fulfill.isPending, reject.isPending, handleTake],
  );

  if (!isAdmin(role)) {
    return (
      <div className="space-y-4">
        <h1 className="text-xl font-semibold sm:text-2xl">Денежные возвраты</h1>
        <EmptyState
          icon={ShieldX}
          title="Недостаточно прав"
          hint="Очередь денежных возвратов доступна только администратору компании."
        />
      </div>
    );
  }

  return (
    <div className="space-y-4">
      <h1 className="text-xl font-semibold sm:text-2xl">Денежные возвраты</h1>

      <FilterBar
        search={search}
        onSearch={resetPageOn(setSearch)}
        searchPlaceholder="Поиск по точке, ТП или основанию"
        onReset={() => {
          setSearch('');
          setStatus(undefined);
          setPage(1);
        }}
      >
        <div className="space-y-1.5 md:w-52">
          <Label htmlFor="flt-status" className="md:sr-only">
            Статус
          </Label>
          <Select
            value={status ?? ALL}
            onValueChange={(v) =>
              resetPageOn(setStatus)(v === ALL ? undefined : (v as CashRefundStatus))
            }
          >
            <SelectTrigger id="flt-status">
              <SelectValue placeholder="Статус" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value={ALL}>Все статусы</SelectItem>
              <SelectItem value="requested">Запрошен</SelectItem>
              <SelectItem value="in_progress">В работе</SelectItem>
              <SelectItem value="done">Выполнен</SelectItem>
              <SelectItem value="rejected">Отклонён</SelectItem>
            </SelectContent>
          </Select>
        </div>
      </FilterBar>

      {isLoading ? (
        <TableSkeleton rows={6} cols={6} />
      ) : isError ? (
        <ErrorState error={error} onRetry={() => refetch()} />
      ) : rows.length === 0 ? (
        <EmptyState
          icon={HandCoins}
          title="Запросов нет"
          hint={search.trim() ? 'Измените поисковый запрос.' : 'Очередь денежных возвратов пуста.'}
        />
      ) : (
        <>
          <div aria-busy={isFetching}>
            <DataTable columns={columns} data={rows} />
          </div>
          <Pagination
            page={page}
            limit={LIMIT}
            hasNextPage={data?.hasNextPage ?? false}
            onPrev={() => setPage((p) => Math.max(1, p - 1))}
            onNext={() => setPage((p) => p + 1)}
          />
        </>
      )}

      {/* Отклонение (reason обязателен) */}
      <ConfirmDialog
        open={Boolean(rejecting)}
        onOpenChange={(v) => !v && setRejecting(null)}
        title="Отклонить запрос на возврат?"
        description="Запрос будет отклонён. Основание попадёт в журнал аудита."
        confirmLabel="Отклонить"
        destructive
        withReason
        reasonRequired
        reasonLabel="Основание"
        reasonPlaceholder="Причина отклонения"
        loading={reject.isPending}
        onConfirm={(reason) => void handleReject(reason)}
      />

      {/* Выполнение (способ + основание) */}
      <ResponsiveDialog
        open={Boolean(fulfilling)}
        onOpenChange={(v) => {
          if (!v) {
            setFulfilling(null);
            setFulfillReason('');
            setMethod('remote');
          }
        }}
        title="Выполнить денежный возврат"
        description={
          fulfilling
            ? `${fulfilling.point.name} · ${formatMinorToTenge(fulfilling.amountMinor)}`
            : undefined
        }
        footer={
          <>
            <Button
              variant="outline"
              onClick={() => setFulfilling(null)}
              disabled={fulfill.isPending}
            >
              Отмена
            </Button>
            <Button
              onClick={() => void handleFulfill()}
              disabled={fulfill.isPending || fulfillReason.trim().length < 3}
            >
              Выполнить
            </Button>
          </>
        }
      >
        <div className="space-y-4 py-2">
          <div className="space-y-1.5">
            <Label htmlFor="rf-method">Способ возврата</Label>
            <Select value={method} onValueChange={(v) => setMethod(v as CashRefundMethod)}>
              <SelectTrigger id="rf-method">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {CASH_REFUND_METHODS.map((m) => (
                  <SelectItem key={m.value} value={m.value}>
                    {m.label}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
            {/* Wave 19: кассу компании уменьшают ОБА способа, но разные её карманы —
                наличный возврат берёт наличные, перевод берёт безнал (раньше не трогал кассу). */}
            <p className="text-sm text-muted-foreground">
              {method === 'cash'
                ? 'Наличными — деньги выдаются из наличного кармана кассы компании.'
                : 'Переводом — деньги списываются с безналичного кармана кассы компании.'}
            </p>
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="rf-reason">
              Основание <span className="text-destructive">*</span>
            </Label>
            <Textarea
              id="rf-reason"
              value={fulfillReason}
              onChange={(e) => setFulfillReason(e.target.value)}
              placeholder="Например: Возврат на Kaspi"
            />
          </div>
        </div>
      </ResponsiveDialog>
    </div>
  );
}
