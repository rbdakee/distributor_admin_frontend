import { useMemo, useState } from 'react';
import type { ColumnDef } from '@tanstack/react-table';
import { Package, Plus } from 'lucide-react';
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
import { formatMinorToTenge } from '@/lib/money';
import { formatQty } from '@/lib/qty';
import type { Product } from '@/api/catalog.api';
import { useProducts, useUpdateProduct } from './queries';
import { ProductFormDialog } from './ProductFormDialog';

const PAGE_LIMIT = 50;

/** Бейдж статуса товара (активен/архив) — цвет + текст (не только цвет). */
function StatusBadge({ archived }: { archived: boolean }) {
  return archived ? (
    <Badge tone="neutral">В архиве</Badge>
  ) : (
    <Badge tone="success">Активен</Badge>
  );
}

/** Вкладка «Товары» (A26): список + фильтры + создание/редактирование + архивация. */
export function ProductsTab() {
  const [page, setPage] = useState(1);
  const [search, setSearch] = useState('');
  const [showArchived, setShowArchived] = useState(false);

  // Диалог формы (создание/редактирование).
  const [formOpen, setFormOpen] = useState(false);
  const [editing, setEditing] = useState<Product | null>(null);

  // Диалог подтверждения архивации.
  const [archiveTarget, setArchiveTarget] = useState<Product | null>(null);

  const params = { page, limit: PAGE_LIMIT, archived: showArchived };
  const query = useProducts(params);
  const updateMutation = useUpdateProduct();

  const rawRows = useMemo(() => query.data?.data ?? [], [query.data]);

  // Поиск по имени — клиентский (серверный фильтр поиска контрактом не предусмотрен).
  const rows = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return rawRows;
    return rawRows.filter((p) => p.name.toLowerCase().includes(q));
  }, [rawRows, search]);

  function openCreate() {
    setEditing(null);
    setFormOpen(true);
  }

  function openEdit(product: Product) {
    setEditing(product);
    setFormOpen(true);
  }

  async function handleArchiveToggle(product: Product, archived: boolean) {
    try {
      await updateMutation.mutateAsync({ id: product.id, dto: { archived } });
    } catch (err) {
      toastApiError(err);
    } finally {
      setArchiveTarget(null);
    }
  }

  const columns = useMemo<ColumnDef<Product, unknown>[]>(
    () => [
      {
        accessorKey: 'name',
        header: 'Название',
        cell: ({ row }) => <span className="font-medium">{row.original.name}</span>,
      },
      {
        accessorKey: 'priceMinor',
        header: 'Цена',
        cell: ({ row }) => (
          <span className="tabular-nums">{formatMinorToTenge(row.original.priceMinor)}</span>
        ),
      },
      {
        id: 'multiplicity',
        header: 'Кратность',
        cell: ({ row }) => {
          const m = row.original.multiplicityUnits;
          const unit = row.original.unit ?? undefined;
          return (
            <span className="tabular-nums">
              {formatQty(m != null ? String(m) : '1', { unit })}
            </span>
          );
        },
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

  /** Карточка товара для <md. */
  function renderCard(product: Product) {
    return (
      <div className="space-y-2">
        <div className="flex items-start justify-between gap-2">
          <p className="font-medium">{product.name}</p>
          <StatusBadge archived={product.archived} />
        </div>
        <div className="flex items-center justify-between text-sm text-muted-foreground">
          <span className="tabular-nums text-foreground">
            {formatMinorToTenge(product.priceMinor)}
          </span>
          <span className="tabular-nums">
            {formatQty(
              product.multiplicityUnits != null ? String(product.multiplicityUnits) : '1',
              { unit: product.unit ?? undefined },
            )}
          </span>
        </div>
        <div className="flex flex-wrap gap-2 pt-1">
          <Button type="button" variant="outline" size="sm" onClick={() => openEdit(product)}>
            Изменить
          </Button>
          {product.archived ? (
            <Button
              type="button"
              variant="ghost"
              size="sm"
              onClick={() => void handleArchiveToggle(product, false)}
            >
              Восстановить
            </Button>
          ) : (
            <Button
              type="button"
              variant="ghost"
              size="sm"
              onClick={() => setArchiveTarget(product)}
            >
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
        id="products-archived"
        checked={showArchived}
        onCheckedChange={(v) => {
          setShowArchived(v);
          setPage(1);
        }}
      />
      <Label htmlFor="products-archived" className="cursor-pointer">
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
        {/* Десктоп: основное действие в тулбаре (Fab скрыт на ≥lg). */}
        <Button type="button" onClick={openCreate} className="hidden lg:inline-flex">
          <Plus />
          Создать товар
        </Button>
      </div>

      {query.isLoading ? (
        <TableSkeleton rows={6} cols={5} />
      ) : query.isError ? (
        <ErrorState error={query.error} onRetry={() => void query.refetch()} />
      ) : rows.length === 0 ? (
        <EmptyState
          icon={Package}
          title={search.trim() ? 'Ничего не найдено' : 'Товаров пока нет'}
          hint={
            search.trim()
              ? 'Измените запрос или сбросьте фильтр'
              : 'Создайте первый товар каталога'
          }
          action={
            !search.trim() ? (
              <Button type="button" onClick={openCreate}>
                <Plus />
                Создать товар
              </Button>
            ) : undefined
          }
        />
      ) : (
        <>
          <DataTable<Product> columns={columns} data={rows} renderCard={renderCard} />
          <Pagination
            page={page}
            limit={PAGE_LIMIT}
            hasNextPage={Boolean(query.data?.hasNextPage)}
            onPrev={() => setPage((p) => Math.max(1, p - 1))}
            onNext={() => setPage((p) => p + 1)}
          />
        </>
      )}

      {/* Мобильное основное действие. */}
      <Fab onClick={openCreate} label="Создать товар" />

      <ProductFormDialog open={formOpen} onOpenChange={setFormOpen} product={editing} />

      <ConfirmDialog
        open={Boolean(archiveTarget)}
        onOpenChange={(v) => {
          if (!v) setArchiveTarget(null);
        }}
        title="Архивировать товар?"
        description={
          archiveTarget
            ? `«${archiveTarget.name}» скроется из активного каталога. Восстановить можно в любой момент.`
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
