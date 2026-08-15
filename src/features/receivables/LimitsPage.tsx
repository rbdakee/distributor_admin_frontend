import { useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { SlidersHorizontal, MoreVertical, CreditCard, Ban, ShieldCheck, Store } from 'lucide-react';
import { toast } from 'sonner';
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
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import { DataTable } from '@/components/data-table/DataTable';
import { FilterBar } from '@/components/data-table/FilterBar';
import { Pagination } from '@/components/data-table/Pagination';
import { TableSkeleton } from '@/components/feedback/TableSkeleton';
import { ErrorState } from '@/components/feedback/ErrorState';
import { EmptyState } from '@/components/feedback/EmptyState';
import { ConfirmDialog } from '@/components/feedback/ConfirmDialog';
import { BlockReasonBadge } from '@/components/status/badges';
import { formatMinorToTenge } from '@/lib/money';
import { getRole, canDo } from '@/lib/scope';
import { unblockDescription } from '@/lib/block-reason';
import { toastApiError } from '@/lib/errors';
import { useAuthStore } from '@/features/auth/store';
import { ExportButton } from '@/features/exports/ExportButton';
import { UserSelect } from '@/features/points/UserSelect';
import { LimitDialog, type LimitDialogResult } from '@/features/points/dialogs/LimitDialog';
import { toUserOptions } from '@/features/points/lib';
import { useSalesRepsLookup } from '@/features/points/queries';
import type { LimitRow, LimitsListParams } from '@/api/receivables.api';
import { useLimits, useLimitAction } from './queries';

const LIMIT = 50;

/* Значения select'а статуса блокировки (sentinel «Все» — без параметра blocked). */
const STATUS_ALL = '__all__';
const STATUS_BLOCKED = 'blocked';
const STATUS_UNBLOCKED = 'unblocked';

/** Открытый диалог действия над строкой ленты. */
type RowDialog = { kind: 'limit' | 'block' | 'unblock'; row: LimitRow } | null;

/** Ячейка кредитного лимита: `null` = «не задан» (отличаем от нулевого лимита). */
function LimitCell({ minor }: { minor: string | null }) {
  return minor != null ? (
    <span className="tabular-nums text-sm font-medium">{formatMinorToTenge(minor)}</span>
  ) : (
    <span className="text-xs text-muted-foreground">Не задан</span>
  );
}

/**
 * Ячейка СВОЕГО лимита просрочки точки (Wave 20): `null` — своего нет, действует лимит
 * компании (значение показывает соседняя колонка «Действующий»).
 */
function OwnOverdueCell({ minor }: { minor: string | null }) {
  return minor != null ? (
    <span className="tabular-nums text-sm">{formatMinorToTenge(minor)}</span>
  ) : (
    <span className="text-xs text-muted-foreground">Лимит компании</span>
  );
}

/** Ячейка статуса блокировки: бейдж причины, либо нейтральное «—». */
function BlockCell({ row }: { row: LimitRow }) {
  if (!row.salesBlocked) return <span className="text-xs text-muted-foreground">—</span>;
  return row.blockReason ? (
    <BlockReasonBadge value={row.blockReason} />
  ) : (
    <span className="text-xs text-destructive">Заблокированы</span>
  );
}

/**
 * A20 — Лимиты и блокировки: лента точек с кредитным лимитом и статусом продаж.
 *
 * Чтение — GET /admin/limits (Wave 9), доступ admin + supervisor (свой скоуп — бэкенд
 * добивает 403). Запись (изменить лимит / блок / разблок) — через УЖЕ ЖИВЫЕ мутации точек,
 * гейтится `points.limitBlock` (admin + supervisor, см. lib/scope.ts). Долг в ленте не приходит —
 * «Открыть точку» ведёт на карточку A8 (а оттуда — на сверку дебиторки A19).
 * Контракт списка — {data,hasNextPage}.
 */
export function LimitsPage() {
  const navigate = useNavigate();
  const role = getRole(useAuthStore((s) => s.user));
  // Изменение лимита/блокировки — admin + supervisor (в своём скоупе; сужение за бэкендом).
  const canManage = canDo('points.limitBlock', role);

  /* ─── Состояние фильтров ─── */
  const [search, setSearch] = useState('');
  const [salesRepId, setSalesRepId] = useState<string | undefined>(undefined);
  // undefined → «Все»; true → только заблокированные; false → только незаблокированные.
  const [blocked, setBlocked] = useState<boolean | undefined>(undefined);
  const [page, setPage] = useState(1);

  const [dialog, setDialog] = useState<RowDialog>(null);

  const reps = useSalesRepsLookup();
  const repOptions = useMemo(() => toUserOptions(reps.data?.data), [reps.data]);

  function resetPageOn<T>(setter: (v: T) => void) {
    return (v: T) => {
      setter(v);
      setPage(1);
    };
  }

  const params: LimitsListParams = useMemo(() => {
    const p: LimitsListParams = { page, limit: LIMIT };
    if (search.trim()) p.search = search.trim();
    if (salesRepId) p.salesRepId = salesRepId;
    if (blocked !== undefined) p.blocked = blocked;
    return p;
  }, [page, search, salesRepId, blocked]);

  const { data, isLoading, isError, error, refetch, isFetching } = useLimits(params);
  const rows = data?.data ?? [];

  const action = useLimitAction();

  function changeStatus(value: string) {
    setBlocked(value === STATUS_BLOCKED ? true : value === STATUS_UNBLOCKED ? false : undefined);
    setPage(1);
  }

  function resetFilters() {
    setSearch('');
    setSalesRepId(undefined);
    setBlocked(undefined);
    setPage(1);
  }

  /* ─── Обработчики действий (reason всегда непустой — гарантирует диалог) ─── */
  async function handleLimit({ creditLimitMinor, overdueLimitMinor, reason }: LimitDialogResult) {
    if (!dialog) return;
    try {
      await action.mutateAsync({
        id: dialog.row.point.id,
        action: 'limit',
        creditLimitMinor,
        overdueLimitMinor,
        reason,
      });
      toast.success('Лимиты точки изменены');
      setDialog(null);
    } catch (err) {
      toastApiError(err);
    }
  }

  async function handleBlockToggle(reason?: string) {
    if (!dialog || (dialog.kind !== 'block' && dialog.kind !== 'unblock')) return;
    try {
      await action.mutateAsync({ id: dialog.row.point.id, action: dialog.kind, reason: reason ?? '' });
      toast.success(dialog.kind === 'block' ? 'Продажи заблокированы' : 'Блокировка снята');
      setDialog(null);
    } catch (err) {
      toastApiError(err);
    }
  }

  /* ─── Меню действий строки (открытие точки — всем; управление — admin) ─── */
  function RowActions({ row }: { row: LimitRow }) {
    return (
      // Останавливаем всплытие, чтобы клик по меню не «проваливался» в строку/карточку.
      <div onClick={(e) => e.stopPropagation()} className="flex justify-end">
        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <Button variant="ghost" size="icon" aria-label="Действия">
              <MoreVertical />
            </Button>
          </DropdownMenuTrigger>
          <DropdownMenuContent align="end">
            <DropdownMenuItem onSelect={() => navigate(`/points/${row.point.id}`)}>
              <Store aria-hidden="true" />
              Открыть точку
            </DropdownMenuItem>
            {canManage && (
              <>
                <DropdownMenuSeparator />
                <DropdownMenuItem onSelect={() => setDialog({ kind: 'limit', row })}>
                  <CreditCard aria-hidden="true" />
                  Изменить лимиты
                </DropdownMenuItem>
                {row.salesBlocked ? (
                  <DropdownMenuItem onSelect={() => setDialog({ kind: 'unblock', row })}>
                    <ShieldCheck aria-hidden="true" />
                    Снять блокировку
                  </DropdownMenuItem>
                ) : (
                  <DropdownMenuItem
                    className="text-destructive focus:text-destructive"
                    onSelect={() => setDialog({ kind: 'block', row })}
                  >
                    <Ban aria-hidden="true" />
                    Заблокировать продажи
                  </DropdownMenuItem>
                )}
              </>
            )}
          </DropdownMenuContent>
        </DropdownMenu>
      </div>
    );
  }

  /* ─── Колонки ─── */
  const columns: ColumnDef<LimitRow, unknown>[] = useMemo(
    () => [
      {
        id: 'point',
        header: 'Точка',
        cell: ({ row }) => <span className="text-sm font-medium">{row.original.point.name}</span>,
      },
      {
        id: 'salesRep',
        header: 'ТП',
        cell: ({ row }) => (
          <span className="text-sm text-muted-foreground">
            {row.original.salesRep?.fullName ?? '—'}
          </span>
        ),
      },
      {
        id: 'limit',
        header: 'Кредитный лимит',
        cell: ({ row }) => <LimitCell minor={row.original.creditLimitMinor} />,
      },
      {
        id: 'overdueOwn',
        header: 'Свой лимит просрочки',
        cell: ({ row }) => <OwnOverdueCell minor={row.original.overdueLimitMinor} />,
      },
      {
        id: 'overdueEffective',
        header: 'Действующий лимит',
        cell: ({ row }) => (
          <span className="tabular-nums text-sm font-medium">
            {formatMinorToTenge(row.original.effectiveOverdueLimitMinor)}
          </span>
        ),
      },
      {
        id: 'status',
        header: 'Блокировка',
        cell: ({ row }) => <BlockCell row={row.original} />,
      },
      {
        id: 'actions',
        header: '',
        cell: ({ row }) => <RowActions row={row.original} />,
      },
    ],
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [canManage],
  );

  /* ─── Карточка для <md ─── */
  function renderCard(r: LimitRow) {
    return (
      <div className="space-y-1.5">
        <div className="flex items-start justify-between gap-2">
          <span className="min-w-0 font-medium">{r.point.name}</span>
          <RowActions row={r} />
        </div>
        <div className="text-sm text-muted-foreground">{r.salesRep?.fullName ?? '—'}</div>
        <div className="flex items-center justify-between text-sm">
          <span className="text-muted-foreground">Кредитный лимит</span>
          <LimitCell minor={r.creditLimitMinor} />
        </div>
        <div className="flex items-center justify-between text-sm">
          <span className="text-muted-foreground">Свой лимит просрочки</span>
          <OwnOverdueCell minor={r.overdueLimitMinor} />
        </div>
        <div className="flex items-center justify-between text-sm">
          <span className="text-muted-foreground">Действующий лимит</span>
          <span className="tabular-nums text-sm font-medium">
            {formatMinorToTenge(r.effectiveOverdueLimitMinor)}
          </span>
        </div>
        <div className="flex items-center justify-between text-sm">
          <span className="text-muted-foreground">Блокировка</span>
          <BlockCell row={r} />
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center gap-2">
        <h1 className="min-w-0 flex-1 text-xl font-semibold sm:text-2xl">Лимиты и блокировки</h1>
        <ExportButton
          report="limits"
          filters={{ search: search.trim() || undefined, salesRepId, blocked }}
        />
      </div>

      <FilterBar
        search={search}
        onSearch={resetPageOn(setSearch)}
        searchPlaceholder="Поиск по названию точки"
        onReset={resetFilters}
      >
        <div className="space-y-1.5 md:w-48">
          <Label htmlFor="flt-rep" className="md:sr-only">
            ТП
          </Label>
          <UserSelect
            id="flt-rep"
            value={salesRepId}
            onChange={resetPageOn(setSalesRepId)}
            options={repOptions}
            placeholder="ТП"
            withAll
            allLabel="Все ТП"
            loading={reps.isLoading}
          />
        </div>

        <div className="space-y-1.5 md:w-52">
          <Label htmlFor="flt-status" className="md:sr-only">
            Блокировка
          </Label>
          <Select
            value={
              blocked === true ? STATUS_BLOCKED : blocked === false ? STATUS_UNBLOCKED : STATUS_ALL
            }
            onValueChange={changeStatus}
          >
            <SelectTrigger id="flt-status">
              <SelectValue placeholder="Блокировка" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value={STATUS_ALL}>Все</SelectItem>
              <SelectItem value={STATUS_BLOCKED}>Только заблокированные</SelectItem>
              <SelectItem value={STATUS_UNBLOCKED}>Только незаблокированные</SelectItem>
            </SelectContent>
          </Select>
        </div>
      </FilterBar>

      {isLoading ? (
        <TableSkeleton rows={8} cols={7} />
      ) : isError ? (
        <ErrorState error={error} onRetry={() => refetch()} />
      ) : rows.length === 0 ? (
        <EmptyState
          icon={SlidersHorizontal}
          title="Ничего не найдено"
          hint="Измените фильтры — по текущему запросу точек нет."
        />
      ) : (
        <>
          <div aria-busy={isFetching}>
            <DataTable columns={columns} data={rows} renderCard={renderCard} />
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

      {/* ─── Диалоги действий ─── */}
      <LimitDialog
        open={dialog?.kind === 'limit'}
        onOpenChange={(v) => !v && setDialog(null)}
        // Значения диалог берёт из СВЕЖЕЙ карточки точки, а не из строки ленты: тело
        // PATCH /limit обязано нести актуальный кредитный лимит (Wave 20 §0).
        pointId={dialog?.kind === 'limit' ? dialog.row.point.id : undefined}
        loading={action.isPending}
        onConfirm={handleLimit}
      />

      <ConfirmDialog
        open={dialog?.kind === 'block'}
        onOpenChange={(v) => !v && setDialog(null)}
        title="Заблокировать продажи?"
        description="Продажи по точке будут недоступны ТП."
        confirmLabel="Заблокировать"
        destructive
        withReason
        reasonRequired
        reasonLabel="Основание"
        reasonPlaceholder="Причина блокировки продаж"
        loading={action.isPending}
        onConfirm={handleBlockToggle}
      />

      <ConfirmDialog
        open={dialog?.kind === 'unblock'}
        onOpenChange={(v) => !v && setDialog(null)}
        title="Снять блокировку продаж?"
        // Для auto_* причин предупреждаем, что снятие временное (см. lib/block-reason.ts).
        description={unblockDescription(dialog?.kind === 'unblock' ? dialog.row.blockReason : null)}
        confirmLabel="Снять блокировку"
        withReason
        reasonRequired
        reasonLabel="Основание"
        reasonPlaceholder="Причина снятия блокировки"
        loading={action.isPending}
        onConfirm={handleBlockToggle}
      />
    </div>
  );
}
