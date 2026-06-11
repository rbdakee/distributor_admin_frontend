import { useMemo, useState } from 'react';
import type { ColumnDef } from '@tanstack/react-table';
import { Plus, Users } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Label } from '@/components/ui/label';
import { Switch } from '@/components/ui/switch';
import { DataTable } from '@/components/data-table/DataTable';
import { FilterBar } from '@/components/data-table/FilterBar';
import { Pagination } from '@/components/data-table/Pagination';
import { Fab } from '@/components/adaptive/Fab';
import { EmptyState } from '@/components/feedback/EmptyState';
import { ErrorState } from '@/components/feedback/ErrorState';
import { TableSkeleton } from '@/components/feedback/TableSkeleton';
import { ConfirmDialog } from '@/components/feedback/ConfirmDialog';
import { toastApiError } from '@/lib/errors';
import type { Counterparty } from '@/api/catalog.api';
import { useCounterparties, useUpdateCounterparty } from './queries';
import { CounterpartyFormDialog } from './CounterpartyFormDialog';

const PAGE_LIMIT = 50;
const DASH = '—';

function StatusBadge({ archived }: { archived: boolean }) {
  return archived ? (
    <Badge tone="neutral">В архиве</Badge>
  ) : (
    <Badge tone="success">Активен</Badge>
  );
}

/** Вкладка «Контрагенты» (A26): список + фильтры + создание/редактирование + архивация. */
export function CounterpartiesTab() {
  const [page, setPage] = useState(1);
  const [search, setSearch] = useState('');
  const [showArchived, setShowArchived] = useState(false);

  const [formOpen, setFormOpen] = useState(false);
  const [editing, setEditing] = useState<Counterparty | null>(null);
  const [archiveTarget, setArchiveTarget] = useState<Counterparty | null>(null);

  const params = { page, limit: PAGE_LIMIT, archived: showArchived };
  const query = useCounterparties(params);
  const updateMutation = useUpdateCounterparty();

  const rawRows = useMemo(() => query.data?.data ?? [], [query.data]);

  // Клиентский поиск по имени (серверного поиска контракт не предусматривает).
  const rows = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return rawRows;
    return rawRows.filter((c) => c.name.toLowerCase().includes(q));
  }, [rawRows, search]);

  function openCreate() {
    setEditing(null);
    setFormOpen(true);
  }

  function openEdit(cp: Counterparty) {
    setEditing(cp);
    setFormOpen(true);
  }

  async function handleArchiveToggle(cp: Counterparty, archived: boolean) {
    try {
      await updateMutation.mutateAsync({ id: cp.id, dto: { archived } });
    } catch (err) {
      toastApiError(err);
    } finally {
      setArchiveTarget(null);
    }
  }

  const columns = useMemo<ColumnDef<Counterparty, unknown>[]>(
    () => [
      {
        accessorKey: 'name',
        header: 'Название',
        cell: ({ row }) => <span className="font-medium">{row.original.name}</span>,
      },
      {
        accessorKey: 'bin',
        header: 'БИН/ИИН',
        cell: ({ row }) => (
          <span className="tabular-nums">{row.original.bin || DASH}</span>
        ),
      },
      {
        accessorKey: 'phone',
        header: 'Телефон',
        cell: ({ row }) => <span className="tabular-nums">{row.original.phone || DASH}</span>,
      },
      {
        accessorKey: 'archived',
        header: 'Статус',
        cell: ({ row }) => <StatusBadge archived={row.original.archived} />,
      },
      {
        id: 'actions',
        header: '',
        cell: ({ row }) => (
          <div className="flex items-center justify-end gap-2">
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={(e) => {
                e.stopPropagation();
                openEdit(row.original);
              }}
            >
              Изменить
            </Button>
            {row.original.archived ? (
              <Button
                type="button"
                variant="ghost"
                size="sm"
                onClick={(e) => {
                  e.stopPropagation();
                  void handleArchiveToggle(row.original, false);
                }}
              >
                Восстановить
              </Button>
            ) : (
              <Button
                type="button"
                variant="ghost"
                size="sm"
                onClick={(e) => {
                  e.stopPropagation();
                  setArchiveTarget(row.original);
                }}
              >
                В архив
              </Button>
            )}
          </div>
        ),
      },
    ],
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [],
  );

  /** Карточка контрагента для <md. */
  function renderCard(cp: Counterparty) {
    return (
      <div className="space-y-2">
        <div className="flex items-start justify-between gap-2">
          <p className="font-medium">{cp.name}</p>
          <StatusBadge archived={cp.archived} />
        </div>
        <dl className="space-y-1 text-sm text-muted-foreground">
          <div className="flex justify-between gap-2">
            <dt>БИН/ИИН</dt>
            <dd className="tabular-nums text-foreground">{cp.bin || DASH}</dd>
          </div>
          <div className="flex justify-between gap-2">
            <dt>Телефон</dt>
            <dd className="tabular-nums text-foreground">{cp.phone || DASH}</dd>
          </div>
          {cp.address ? (
            <div className="flex justify-between gap-2">
              <dt>Адрес</dt>
              <dd className="text-right text-foreground">{cp.address}</dd>
            </div>
          ) : null}
        </dl>
        <div className="flex flex-wrap gap-2 pt-1">
          <Button type="button" variant="outline" size="sm" onClick={() => openEdit(cp)}>
            Изменить
          </Button>
          {cp.archived ? (
            <Button
              type="button"
              variant="ghost"
              size="sm"
              onClick={() => void handleArchiveToggle(cp, false)}
            >
              Восстановить
            </Button>
          ) : (
            <Button type="button" variant="ghost" size="sm" onClick={() => setArchiveTarget(cp)}>
              В архив
            </Button>
          )}
        </div>
      </div>
    );
  }

  const archivedFilter = (
    <div className="flex items-center gap-2">
      <Switch
        id="counterparties-archived"
        checked={showArchived}
        onCheckedChange={(v) => {
          setShowArchived(v);
          setPage(1);
        }}
      />
      <Label htmlFor="counterparties-archived" className="cursor-pointer">
        Показать архивные
      </Label>
    </div>
  );

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between gap-2">
        <FilterBar
          search={search}
          onSearch={setSearch}
          searchPlaceholder="Поиск по названию"
          className="flex-1"
        >
          {archivedFilter}
        </FilterBar>
        <Button type="button" onClick={openCreate} className="hidden lg:inline-flex">
          <Plus />
          Создать контрагента
        </Button>
      </div>

      {query.isLoading ? (
        <TableSkeleton rows={6} cols={5} />
      ) : query.isError ? (
        <ErrorState error={query.error} onRetry={() => void query.refetch()} />
      ) : rows.length === 0 ? (
        <EmptyState
          icon={Users}
          title={search.trim() ? 'Ничего не найдено' : 'Контрагентов пока нет'}
          hint={
            search.trim()
              ? 'Измените запрос или сбросьте фильтр'
              : 'Добавьте первого контрагента'
          }
          action={
            !search.trim() ? (
              <Button type="button" onClick={openCreate}>
                <Plus />
                Создать контрагента
              </Button>
            ) : undefined
          }
        />
      ) : (
        <>
          <DataTable<Counterparty> columns={columns} data={rows} renderCard={renderCard} />
          <Pagination
            page={page}
            limit={PAGE_LIMIT}
            hasNextPage={Boolean(query.data?.hasNextPage)}
            onPrev={() => setPage((p) => Math.max(1, p - 1))}
            onNext={() => setPage((p) => p + 1)}
          />
        </>
      )}

      <Fab onClick={openCreate} label="Создать контрагента" />

      <CounterpartyFormDialog
        open={formOpen}
        onOpenChange={setFormOpen}
        counterparty={editing}
      />

      <ConfirmDialog
        open={Boolean(archiveTarget)}
        onOpenChange={(v) => {
          if (!v) setArchiveTarget(null);
        }}
        title="Архивировать контрагента?"
        description={
          archiveTarget
            ? `«${archiveTarget.name}» скроется из активного списка. Восстановить можно в любой момент.`
            : undefined
        }
        confirmLabel="В архив"
        destructive
        loading={updateMutation.isPending}
        onConfirm={() => {
          if (archiveTarget) void handleArchiveToggle(archiveTarget, true);
        }}
      />
    </div>
  );
}
