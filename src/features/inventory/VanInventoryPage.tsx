import { useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Truck } from 'lucide-react';
import type { ColumnDef } from '@tanstack/react-table';
import { DataTable } from '@/components/data-table/DataTable';
import { FilterBar } from '@/components/data-table/FilterBar';
import { Pagination } from '@/components/data-table/Pagination';
import { TableSkeleton } from '@/components/feedback/TableSkeleton';
import { ErrorState } from '@/components/feedback/ErrorState';
import { EmptyState } from '@/components/feedback/EmptyState';
import { cn } from '@/lib/cn';
import { formatQty } from '@/lib/qty';
import type { ListParams } from '@/api/types';
import type { VanInventoryRow } from '@/api/vanInventory.api';
import { useVanInventory, useSalesRepsLookup } from './queries';
import { buildRepNameMap, isPositiveQty } from './lib';

const LIMIT = 50;

/** A22 — Список «Товар у ТП»: остаток/к возврату/позиции по каждому ТП. */
export function VanInventoryPage() {
  const navigate = useNavigate();

  const [search, setSearch] = useState('');
  const [page, setPage] = useState(1);

  const params: ListParams = useMemo(() => ({ page, limit: LIMIT }), [page]);
  const { data, isLoading, isError, error, refetch, isFetching } = useVanInventory(params);

  // Имя ТП бэкенд в списке не отдаёт — резолвим по id клиентом.
  // TODO(P2): replace with backend-embedded salesRep.fullName.
  const reps = useSalesRepsLookup();
  const repNames = useMemo(() => buildRepNameMap(reps.data?.data), [reps.data]);
  const repName = (id: string) => repNames[id] ?? id;

  const rows = data?.data ?? [];

  // Клиентский поиск по имени ТП (бэкенд имя не индексирует — фильтруем локально).
  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return rows;
    return rows.filter((r) => repName(r.salesRepId).toLowerCase().includes(q));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [rows, search, repNames]);

  const columns: ColumnDef<VanInventoryRow, unknown>[] = useMemo(
    () => [
      {
        id: 'rep',
        header: 'ТП',
        cell: ({ row }) => (
          <span className="font-medium">{repName(row.original.salesRepId)}</span>
        ),
      },
      {
        id: 'onHand',
        header: 'Остаток',
        cell: ({ row }) => (
          <span className="tabular-nums">{formatQty(row.original.onHandMinor)}</span>
        ),
      },
      {
        id: 'toReturn',
        header: 'К возврату',
        cell: ({ row }) => {
          const v = row.original.toReturnMinor;
          return (
            <span
              className={cn('tabular-nums', isPositiveQty(v) && 'font-medium text-warning')}
            >
              {formatQty(v)}
            </span>
          );
        },
      },
      {
        id: 'positions',
        header: 'Позиции',
        cell: ({ row }) => (
          <span className="tabular-nums">{row.original.positions}</span>
        ),
      },
    ],
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [repNames],
  );

  const renderCard = (r: VanInventoryRow) => (
    <div className="space-y-2">
      <div className="font-medium">{repName(r.salesRepId)}</div>
      <div className="flex items-center justify-between text-sm">
        <span className="text-muted-foreground">Остаток</span>
        <span className="tabular-nums">{formatQty(r.onHandMinor)}</span>
      </div>
      <div className="flex items-center justify-between text-sm">
        <span className="text-muted-foreground">К возврату</span>
        <span
          className={cn('tabular-nums', isPositiveQty(r.toReturnMinor) && 'font-medium text-warning')}
        >
          {formatQty(r.toReturnMinor)}
        </span>
      </div>
      <div className="flex items-center justify-between text-sm">
        <span className="text-muted-foreground">Позиции</span>
        <span className="tabular-nums">{r.positions}</span>
      </div>
    </div>
  );

  return (
    <div className="space-y-4">
      <h1 className="text-xl font-semibold sm:text-2xl">Товар у ТП</h1>

      <FilterBar
        search={search}
        onSearch={(v) => {
          setSearch(v);
          setPage(1);
        }}
        searchPlaceholder="Поиск по ТП"
      />

      {isLoading ? (
        <TableSkeleton rows={8} cols={4} />
      ) : isError ? (
        <ErrorState error={error} onRetry={() => refetch()} />
      ) : filtered.length === 0 ? (
        <EmptyState
          icon={Truck}
          title="Нет данных по остаткам ТП"
          hint={
            search.trim()
              ? 'По запросу ничего не найдено — измените поиск.'
              : 'Остатки появятся после загрузки товара торговым представителям.'
          }
        />
      ) : (
        <>
          <div aria-busy={isFetching}>
            <DataTable
              columns={columns}
              data={filtered}
              onRowClick={(r) => navigate(`/van-inventory/${r.salesRepId}`)}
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
