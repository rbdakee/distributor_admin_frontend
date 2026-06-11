import { useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Plus, Warehouse as WarehouseIcon } from 'lucide-react';
import type { ColumnDef } from '@tanstack/react-table';
import { Button } from '@/components/ui/button';
import { Switch } from '@/components/ui/switch';
import { Badge } from '@/components/ui/badge';
import { DataTable } from '@/components/data-table/DataTable';
import { FilterBar } from '@/components/data-table/FilterBar';
import { Pagination } from '@/components/data-table/Pagination';
import { TableSkeleton } from '@/components/feedback/TableSkeleton';
import { ErrorState } from '@/components/feedback/ErrorState';
import { EmptyState } from '@/components/feedback/EmptyState';
import { Fab } from '@/components/adaptive/Fab';
import { useMediaQuery } from '@/hooks/useMediaQuery';
import { getRole, canDo } from '@/lib/scope';
import { useAuthStore } from '@/features/auth/store';
import type { Warehouse, WarehousesListParams } from '@/api/warehouses.api';
import { useWarehouses } from './queries';
import { WarehouseFormDialog } from './WarehouseFormDialog';

const LIMIT = 50;

/** Бейдж архивного состояния склада. */
function ArchivedBadge({ archived }: { archived: boolean }) {
  return archived ? (
    <Badge tone="neutral">В архиве</Badge>
  ) : (
    <Badge tone="success">Активен</Badge>
  );
}

/** A21 — Список складов. Поиск по названию (в пределах страницы) + фильтр архива. */
export function WarehousesPage() {
  const navigate = useNavigate();
  const role = getRole(useAuthStore((s) => s.user));
  const canManage = canDo('warehouse.manage', role); // создание — admin
  const isDesktop = useMediaQuery('(min-width: 768px)');

  const [search, setSearch] = useState('');
  const [archived, setArchived] = useState(false);
  const [page, setPage] = useState(1);
  const [createOpen, setCreateOpen] = useState(false);

  const params: WarehousesListParams = useMemo(() => {
    const p: WarehousesListParams = { page, limit: LIMIT };
    if (archived) p.archived = true;
    return p;
  }, [page, archived]);

  const { data, isLoading, isError, error, refetch, isFetching } = useWarehouses(params);

  // Клиентский поиск по названию в пределах загруженной страницы (бэкенд-фильтр имени не гарантирован).
  const rows = useMemo(() => {
    const list = data?.data ?? [];
    const q = search.trim().toLowerCase();
    if (!q) return list;
    return list.filter((w) => w.name.toLowerCase().includes(q));
  }, [data, search]);

  function resetFilters() {
    setSearch('');
    setArchived(false);
    setPage(1);
  }

  const columns: ColumnDef<Warehouse, unknown>[] = useMemo(
    () => [
      {
        accessorKey: 'name',
        header: 'Название',
        cell: ({ row }) => <span className="font-medium">{row.original.name}</span>,
      },
      {
        accessorKey: 'region',
        header: 'Регион',
        cell: ({ row }) => (
          <span className="text-sm">{row.original.region || '—'}</span>
        ),
      },
      {
        accessorKey: 'address',
        header: 'Адрес',
        cell: ({ row }) => (
          <span className="text-sm text-muted-foreground">{row.original.address || '—'}</span>
        ),
      },
      {
        id: 'archived',
        header: 'Статус',
        cell: ({ row }) => <ArchivedBadge archived={row.original.archived} />,
      },
    ],
    [],
  );

  const renderCard = (w: Warehouse) => (
    <div className="space-y-2">
      <div className="flex items-start justify-between gap-2">
        <div className="min-w-0">
          <div className="truncate font-medium">{w.name}</div>
          {w.address && (
            <div className="truncate text-xs text-muted-foreground">{w.address}</div>
          )}
        </div>
        <ArchivedBadge archived={w.archived} />
      </div>
      {w.region && (
        <div className="text-xs text-muted-foreground">Регион: {w.region}</div>
      )}
    </div>
  );

  const filterControls = (
    <label className="flex items-center gap-2 text-sm" htmlFor="flt-archived">
      <Switch
        id="flt-archived"
        checked={archived}
        onCheckedChange={(v) => {
          setArchived(Boolean(v));
          setPage(1);
        }}
      />
      Показать архивные
    </label>
  );

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between gap-2">
        <h1 className="text-xl font-semibold sm:text-2xl">Склады</h1>
        {canManage && isDesktop && (
          <Button onClick={() => setCreateOpen(true)}>
            <Plus />
            Создать склад
          </Button>
        )}
      </div>

      <FilterBar
        search={search}
        onSearch={setSearch}
        searchPlaceholder="Поиск по названию"
        onReset={resetFilters}
      >
        {filterControls}
      </FilterBar>

      {isLoading ? (
        <TableSkeleton rows={6} cols={4} />
      ) : isError ? (
        <ErrorState error={error} onRetry={() => refetch()} />
      ) : rows.length === 0 ? (
        <EmptyState
          icon={WarehouseIcon}
          title="Склады не найдены"
          hint={
            search.trim()
              ? 'Измените поиск или фильтр архива.'
              : 'Создайте первый склад компании.'
          }
          action={
            canManage ? (
              <Button onClick={() => setCreateOpen(true)}>
                <Plus />
                Создать склад
              </Button>
            ) : undefined
          }
        />
      ) : (
        <>
          <div aria-busy={isFetching}>
            <DataTable
              columns={columns}
              data={rows}
              onRowClick={(w) => navigate(`/warehouses/${w.id}`)}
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

      {canManage && <Fab label="Создать склад" onClick={() => setCreateOpen(true)} />}

      {canManage && (
        <WarehouseFormDialog open={createOpen} onOpenChange={setCreateOpen} warehouse={null} />
      )}
    </div>
  );
}

export default WarehousesPage;
