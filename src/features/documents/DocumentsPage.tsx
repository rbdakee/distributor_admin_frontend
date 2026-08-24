import { useMemo, useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { ClipboardX, FileText } from 'lucide-react';
import type { ColumnDef } from '@tanstack/react-table';
import { Label } from '@/components/ui/label';
import { Input } from '@/components/ui/input';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import { Tabs, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { DataTable } from '@/components/data-table/DataTable';
import { FilterBar } from '@/components/data-table/FilterBar';
import { Pagination } from '@/components/data-table/Pagination';
import { TableSkeleton } from '@/components/feedback/TableSkeleton';
import { ErrorState } from '@/components/feedback/ErrorState';
import { EmptyState } from '@/components/feedback/EmptyState';
import { DocTypeBadge, OrderStatusBadge, SyncStatusBadge } from '@/components/status/badges';
import type { DocType } from '@/api/types';
import type { DocumentListItem, DocumentsListParams } from '@/api/documents.api';
import { formatMinorToTenge } from '@/lib/money';
import { formatDateTime } from '@/lib/date';
import { refLabel } from '@/lib/ref';
import { useDocuments } from './queries';
import { DOC_BYPASS_HINT, DOC_TYPE_TABS } from './lib';

const LIMIT = 50;
const ALL = '__all__';

/** Технические статусы синхронизации для фильтра. */
const SYNC_STATUSES: Array<{ value: string; label: string }> = [
  { value: 'synced', label: 'Синхронизирован' },
  { value: 'sending', label: 'Отправляется' },
  { value: 'offline', label: 'Оффлайн' },
  { value: 'error', label: 'Ошибка' },
];

/** Стартовая вкладка: `?docType=` из ссылки (виджет дашборда), иначе продажи. */
function initialDocType(raw: string | null): DocType {
  return DOC_TYPE_TABS.find((t) => t.value === raw)?.value ?? 'sale';
}

/** A13 — Лента документов: вкладки по типу, фильтры, таблица/карточки, пагинация. */
export function DocumentsPage() {
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();

  const [docType, setDocType] = useState<DocType>(() =>
    initialDocType(searchParams.get('docType')),
  );
  const [search, setSearch] = useState('');
  const [salesRepId, setSalesRepId] = useState<string | undefined>(undefined);
  const [status, setStatus] = useState<string | undefined>(undefined);
  const [dateFrom, setDateFrom] = useState('');
  const [dateTo, setDateTo] = useState('');
  const [page, setPage] = useState(1);

  function resetPageOn<T>(setter: (v: T) => void) {
    return (v: T) => {
      setter(v);
      setPage(1);
    };
  }

  const params: DocumentsListParams = useMemo(() => {
    const p: DocumentsListParams = { docType, page, limit: LIMIT };
    if (salesRepId) p.salesRepId = salesRepId;
    if (status) p.status = status;
    if (dateFrom) p.dateFrom = dateFrom;
    if (dateTo) p.dateTo = dateTo;
    return p;
  }, [docType, page, salesRepId, status, dateFrom, dateTo]);

  const { data, isLoading, isError, error, refetch, isFetching } = useDocuments(params);

  // Опции ТП — уникальные из загруженной страницы (имя встроено).
  const repOptions = useMemo(() => {
    const map = new Map<string, string>();
    for (const d of data?.data ?? []) map.set(d.salesRep.id, refLabel(d.salesRep));
    return [...map.entries()].map(([id, label]) => ({ id, label }));
  }, [data]);

  // Клиентский поиск по точке/ТП в пределах страницы.
  const rows = useMemo(() => {
    const all = data?.data ?? [];
    const q = search.trim().toLowerCase();
    if (!q) return all;
    return all.filter(
      (d) =>
        refLabel(d.point).toLowerCase().includes(q) ||
        refLabel(d.salesRep).toLowerCase().includes(q),
    );
  }, [data, search]);

  function changeTab(value: string) {
    setDocType(value as DocType);
    setSalesRepId(undefined);
    setStatus(undefined);
    setPage(1);
  }

  function resetFilters() {
    setSearch('');
    setSalesRepId(undefined);
    setStatus(undefined);
    setDateFrom('');
    setDateTo('');
    setPage(1);
  }

  const isOrders = docType === 'order';

  const columns: ColumnDef<DocumentListItem, unknown>[] = useMemo(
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
        id: 'rep',
        header: 'ТП',
        cell: ({ row }) => (
          <span className="text-sm text-muted-foreground">{refLabel(row.original.salesRep)}</span>
        ),
      },
      {
        id: 'total',
        header: 'Сумма',
        cell: ({ row }) => (
          <span className="tabular-nums text-sm font-medium">
            {formatMinorToTenge(row.original.totalMinor)}
          </span>
        ),
      },
      {
        id: 'status',
        header: 'Статус',
        cell: ({ row }) => (
          <div className="flex flex-wrap items-center gap-1.5">
            <SyncStatusBadge status={row.original.syncStatus} />
            {row.original.orderStatus && <OrderStatusBadge status={row.original.orderStatus} />}
            {/* Wave 23 (D77): факт приёма без чек-листа. Фильтра по полю бэк не даёт —
                разбор идёт от визита с обходом либо глазами по ленте. */}
            {row.original.acceptedWithoutCheckup && (
              <span
                className="inline-flex items-center gap-1 text-xs font-medium text-warning"
                title={DOC_BYPASS_HINT}
              >
                <ClipboardX className="size-3.5" aria-hidden="true" />
                Без чек-листа
              </span>
            )}
          </div>
        ),
      },
    ],
    [],
  );

  function renderCard(d: DocumentListItem) {
    return (
      <div className="space-y-1.5">
        <div className="flex items-center justify-between gap-2">
          <span className="font-medium">{refLabel(d.point)}</span>
          <span className="tabular-nums text-sm font-medium">{formatMinorToTenge(d.totalMinor)}</span>
        </div>
        <div className="text-sm text-muted-foreground">{refLabel(d.salesRep)}</div>
        <div className="flex flex-wrap items-center gap-1.5">
          <DocTypeBadge value={d.docType} />
          <SyncStatusBadge status={d.syncStatus} />
          {d.orderStatus && <OrderStatusBadge status={d.orderStatus} />}
          {d.acceptedWithoutCheckup && (
            <span
              className="inline-flex items-center gap-1 text-xs font-medium text-warning"
              title={DOC_BYPASS_HINT}
            >
              <ClipboardX className="size-3.5" aria-hidden="true" />
              Без чек-листа
            </span>
          )}
        </div>
        <div className="text-xs text-muted-foreground">{formatDateTime(d.createdAt)}</div>
      </div>
    );
  }

  return (
    <div className="space-y-4">
      <h1 className="text-xl font-semibold sm:text-2xl">Документы</h1>

      <Tabs value={docType} onValueChange={changeTab}>
        <TabsList className="flex w-full flex-wrap justify-start">
          {DOC_TYPE_TABS.map((t) => (
            <TabsTrigger key={t.value} value={t.value}>
              {t.label}
            </TabsTrigger>
          ))}
        </TabsList>
      </Tabs>

      <FilterBar
        search={search}
        onSearch={resetPageOn(setSearch)}
        searchPlaceholder="Поиск по точке или ТП"
        onReset={resetFilters}
      >
        <div className="space-y-1.5 md:w-48">
          <Label htmlFor="flt-rep" className="md:sr-only">
            ТП
          </Label>
          <Select
            value={salesRepId ?? ALL}
            onValueChange={(v) => resetPageOn(setSalesRepId)(v === ALL ? undefined : v)}
          >
            <SelectTrigger id="flt-rep">
              <SelectValue placeholder="ТП" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value={ALL}>Все ТП</SelectItem>
              {repOptions.map((o) => (
                <SelectItem key={o.id} value={o.id}>
                  {o.label}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>

        <div className="space-y-1.5 md:w-48">
          <Label htmlFor="flt-status" className="md:sr-only">
            Статус
          </Label>
          <Select
            value={status ?? ALL}
            onValueChange={(v) => resetPageOn(setStatus)(v === ALL ? undefined : v)}
          >
            <SelectTrigger id="flt-status">
              <SelectValue placeholder="Статус" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value={ALL}>Любой статус</SelectItem>
              {isOrders && (
                <>
                  <SelectItem value="new">Новый</SelectItem>
                  <SelectItem value="shipped">Отгружен</SelectItem>
                  <SelectItem value="rejected">Отклонён</SelectItem>
                </>
              )}
              {SYNC_STATUSES.map((s) => (
                <SelectItem key={s.value} value={s.value}>
                  {s.label}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>

        <div className="space-y-1.5 md:w-40">
          <Label htmlFor="flt-from" className="md:sr-only">
            С даты
          </Label>
          <Input
            id="flt-from"
            type="date"
            value={dateFrom}
            onChange={(e) => resetPageOn(setDateFrom)(e.target.value)}
          />
        </div>

        <div className="space-y-1.5 md:w-40">
          <Label htmlFor="flt-to" className="md:sr-only">
            По дату
          </Label>
          <Input
            id="flt-to"
            type="date"
            value={dateTo}
            onChange={(e) => resetPageOn(setDateTo)(e.target.value)}
          />
        </div>
      </FilterBar>

      {isLoading ? (
        <TableSkeleton rows={8} cols={5} />
      ) : isError ? (
        <ErrorState error={error} onRetry={() => refetch()} />
      ) : rows.length === 0 ? (
        <EmptyState
          icon={FileText}
          title="Документов нет"
          hint={search.trim() ? 'Измените поисковый запрос.' : 'За выбранный период документов этого типа нет.'}
        />
      ) : (
        <>
          <div aria-busy={isFetching}>
            <DataTable
              columns={columns}
              data={rows}
              renderCard={renderCard}
              onRowClick={(d) => navigate(`/documents/${d.id}`)}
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
