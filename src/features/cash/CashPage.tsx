import { useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { ShieldAlert, Wallet } from 'lucide-react';
import type { ColumnDef } from '@tanstack/react-table';
import { DataTable } from '@/components/data-table/DataTable';
import { FilterBar } from '@/components/data-table/FilterBar';
import { Pagination } from '@/components/data-table/Pagination';
import { TableSkeleton } from '@/components/feedback/TableSkeleton';
import { ErrorState } from '@/components/feedback/ErrorState';
import { EmptyState } from '@/components/feedback/EmptyState';
import { formatMinorToTenge } from '@/lib/money';
import { getRole, isAdmin } from '@/lib/scope';
import { cn } from '@/lib/cn';
import { useAuthStore } from '@/features/auth/store';
import type { ListParams } from '@/api/types';
import type { CashAccount } from '@/api/cash.api';
import { useCashList } from './queries';
import { isPositiveMinor } from './lib';

const LIMIT = 50;

/** A23 — Наличные у ТП (список). ADMIN-ONLY: остаток + сумма к сдаче по каждому ТП. */
export function CashPage() {
  const navigate = useNavigate();
  const role = getRole(useAuthStore((s) => s.user));

  const [search, setSearch] = useState('');
  const [page, setPage] = useState(1);

  const params: ListParams = useMemo(() => ({ page, limit: LIMIT }), [page]);
  const { data, isLoading, isError, error, refetch, isFetching } = useCashList(params);

  // Имя ТП берём из вложенного salesRef (бэкенд §6); фолбэк — id.
  const repName = (r: CashAccount) => r.salesRep?.fullName ?? r.salesRepId;

  // Клиентский поиск по имени ТП.
  const rows = useMemo(() => {
    const all = data?.data ?? [];
    const q = search.trim().toLowerCase();
    if (!q) return all;
    return all.filter((r) => repName(r).toLowerCase().includes(q));
  }, [data, search]);

  const columns: ColumnDef<CashAccount, unknown>[] = useMemo(
    () => [
      {
        id: 'rep',
        header: 'ТП',
        cell: ({ row }) => <span className="font-medium">{repName(row.original)}</span>,
      },
      {
        id: 'cash',
        header: 'Наличность',
        cell: ({ row }) => (
          <span className="tabular-nums">{formatMinorToTenge(row.original.cashMinor)}</span>
        ),
      },
      {
        id: 'toDeposit',
        header: 'К сдаче',
        cell: ({ row }) => {
          const warn = isPositiveMinor(row.original.toDepositMinor);
          return (
            <span className={cn('tabular-nums', warn && 'font-medium text-warning')}>
              {formatMinorToTenge(row.original.toDepositMinor)}
            </span>
          );
        },
      },
    ],
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [],
  );

  const renderCard = (r: CashAccount) => {
    const warn = isPositiveMinor(r.toDepositMinor);
    return (
      <div className="space-y-2">
        <div className="font-medium">{repName(r)}</div>
        <div className="flex items-center justify-between text-sm">
          <span className="text-muted-foreground">Наличность</span>
          <span className="tabular-nums">{formatMinorToTenge(r.cashMinor)}</span>
        </div>
        <div className="flex items-center justify-between text-sm">
          <span className="text-muted-foreground">К сдаче</span>
          <span className={cn('tabular-nums', warn && 'font-medium text-warning')}>
            {formatMinorToTenge(r.toDepositMinor)}
          </span>
        </div>
      </div>
    );
  };

  /* ─── Гард доступа (раздел admin-only; роут URL-достижим) ─── */
  if (!isAdmin(role)) {
    return (
      <div className="space-y-4">
        <h1 className="text-xl font-semibold sm:text-2xl">Наличные у ТП</h1>
        <EmptyState
          icon={ShieldAlert}
          title="Недостаточно прав"
          hint="Раздел «Наличные у ТП» доступен только администратору."
        />
      </div>
    );
  }

  return (
    <div className="space-y-4">
      <h1 className="text-xl font-semibold sm:text-2xl">Наличные у ТП</h1>

      <FilterBar
        search={search}
        onSearch={(v) => {
          setSearch(v);
          setPage(1);
        }}
        searchPlaceholder="Поиск по ТП"
      />

      {isLoading ? (
        <TableSkeleton rows={8} cols={3} />
      ) : isError ? (
        <ErrorState error={error} onRetry={() => refetch()} />
      ) : rows.length === 0 ? (
        <EmptyState
          icon={Wallet}
          title="Нет данных по наличным"
          hint={search.trim() ? 'Измените поисковый запрос.' : 'Наличные у ТП пока не зафиксированы.'}
        />
      ) : (
        <>
          <div aria-busy={isFetching}>
            <DataTable
              columns={columns}
              data={rows}
              onRowClick={(r) => navigate(`/cash/${r.salesRepId}`)}
              renderCard={renderCard}
            />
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
    </div>
  );
}
