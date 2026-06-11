import { useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { ClipboardList, Plus } from 'lucide-react';
import type { ColumnDef } from '@tanstack/react-table';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Switch } from '@/components/ui/switch';
import { DataTable } from '@/components/data-table/DataTable';
import { FilterBar } from '@/components/data-table/FilterBar';
import { Pagination } from '@/components/data-table/Pagination';
import { TableSkeleton } from '@/components/feedback/TableSkeleton';
import { ErrorState } from '@/components/feedback/ErrorState';
import { EmptyState } from '@/components/feedback/EmptyState';
import { Fab } from '@/components/adaptive/Fab';
import { useMediaQuery } from '@/hooks/useMediaQuery';
import { getRole, isAdmin } from '@/lib/scope';
import { useAuthStore } from '@/features/auth/store';
import type { Checklist, ChecklistsListParams } from '@/api/checklists.api';
import { useChecklists } from './queries';
import { assignmentScopeLabel, fieldsSummary, frequencyLabel } from './lib';
import { ChecklistFormDialog } from './ChecklistFormDialog';

const LIMIT = 50;

/** Сводка текущей версии: «v3 · 5 вопросов». */
function versionSummary(c: Checklist): string {
  const v = c.currentVersion;
  if (!v) return '—';
  return `v${v.versionNumber} · ${fieldsSummary(v.fields)}`;
}

/** A27 — Список чек-листов. Фильтр архива + клиентский поиск + таблица/карточки. */
export function ChecklistsPage() {
  const navigate = useNavigate();
  const role = getRole(useAuthStore((s) => s.user));
  const admin = isAdmin(role);
  const isDesktop = useMediaQuery('(min-width: 768px)');

  const [search, setSearch] = useState('');
  const [showArchived, setShowArchived] = useState(false);
  const [page, setPage] = useState(1);
  const [createOpen, setCreateOpen] = useState(false);

  const params: ChecklistsListParams = useMemo(() => {
    const p: ChecklistsListParams = { page, limit: LIMIT };
    if (showArchived) p.archived = true;
    return p;
  }, [page, showArchived]);

  const { data, isLoading, isError, error, refetch, isFetching } = useChecklists(params);

  // Клиентский поиск по названию (в пределах текущей страницы).
  const checklists = useMemo(() => {
    const list = data?.data ?? [];
    const q = search.trim().toLowerCase();
    if (!q) return list;
    return list.filter((c) => c.title.toLowerCase().includes(q));
  }, [data, search]);

  function resetFilters() {
    setSearch('');
    setShowArchived(false);
    setPage(1);
  }

  if (!admin) {
    return (
      <div className="space-y-4">
        <h1 className="text-xl font-semibold sm:text-2xl">Чек-листы</h1>
        <EmptyState
          icon={ClipboardList}
          title="Недостаточно прав"
          hint="Конструктор чекапа доступен только администратору."
        />
      </div>
    );
  }

  /* ─── Колонки ─── */
  const columns: ColumnDef<Checklist, unknown>[] = [
    {
      accessorKey: 'title',
      header: 'Название',
      cell: ({ row }) => {
        const c = row.original;
        return (
          <div className="flex min-w-0 items-center gap-2">
            <span className="truncate font-medium">{c.title}</span>
            {c.archived && <Badge tone="neutral">В архиве</Badge>}
          </div>
        );
      },
    },
    {
      id: 'assignment',
      header: 'Назначение',
      cell: ({ row }) => (
        <span className="text-sm">{assignmentScopeLabel(row.original.assignmentScope)}</span>
      ),
    },
    {
      id: 'frequency',
      header: 'Частота',
      cell: ({ row }) => (
        <span className="text-sm">{frequencyLabel(row.original.frequencyDays)}</span>
      ),
    },
    {
      id: 'version',
      header: 'Версия',
      cell: ({ row }) => (
        <span className="text-sm text-muted-foreground">{versionSummary(row.original)}</span>
      ),
    },
  ];

  /* ─── Карточка <md ─── */
  const renderCard = (c: Checklist) => (
    <div className="space-y-2">
      <div className="flex items-start justify-between gap-2">
        <div className="truncate font-medium">{c.title}</div>
        {c.archived && <Badge tone="neutral">В архиве</Badge>}
      </div>
      <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-muted-foreground">
        <span>{assignmentScopeLabel(c.assignmentScope)}</span>
        <span>{frequencyLabel(c.frequencyDays)}</span>
        <span>{versionSummary(c)}</span>
      </div>
    </div>
  );

  const filterControls = (
    <label className="flex items-center gap-2 text-sm" htmlFor="flt-archived">
      <Switch
        id="flt-archived"
        checked={showArchived}
        onCheckedChange={(v) => {
          setShowArchived(Boolean(v));
          setPage(1);
        }}
      />
      Показать архив
    </label>
  );

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between gap-2">
        <h1 className="text-xl font-semibold sm:text-2xl">Чек-листы</h1>
        {isDesktop && (
          <Button onClick={() => setCreateOpen(true)}>
            <Plus />
            Создать чек-лист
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
        <TableSkeleton rows={8} cols={4} />
      ) : isError ? (
        <ErrorState error={error} onRetry={() => refetch()} />
      ) : checklists.length === 0 ? (
        <EmptyState
          icon={ClipboardList}
          title="Чек-листы не найдены"
          hint={
            search.trim()
              ? 'Измените запрос или сбросьте фильтры.'
              : 'Создайте первый чек-лист для чекапа точек.'
          }
          action={
            <Button onClick={() => setCreateOpen(true)}>
              <Plus />
              Создать чек-лист
            </Button>
          }
        />
      ) : (
        <>
          <div aria-busy={isFetching}>
            <DataTable
              columns={columns}
              data={checklists}
              onRowClick={(c) => navigate(`/checklists/${c.id}`)}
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

      <Fab label="Создать чек-лист" onClick={() => setCreateOpen(true)} />

      <ChecklistFormDialog open={createOpen} onOpenChange={setCreateOpen} mode="create" />
    </div>
  );
}
