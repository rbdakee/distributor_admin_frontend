import { useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Camera, ClipboardX, FileText, Footprints, MapPinOff, ShieldAlert } from 'lucide-react';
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
import { DataTable } from '@/components/data-table/DataTable';
import { FilterBar } from '@/components/data-table/FilterBar';
import { Pagination } from '@/components/data-table/Pagination';
import { TableSkeleton } from '@/components/feedback/TableSkeleton';
import { ErrorState } from '@/components/feedback/ErrorState';
import { EmptyState } from '@/components/feedback/EmptyState';
import { VisitTypeBadge, SyncStatusBadge } from '@/components/status/badges';
import type { VisitType } from '@/api/types';
import type { VisitListItem, VisitsListParams } from '@/api/visits.api';
import { formatDateTime } from '@/lib/date';
import { refLabel } from '@/lib/ref';
import { useVisits } from './queries';
import { VisitsList } from './components/VisitsList';
import {
  CHECKUP_BYPASSED_HINT,
  formatDuration,
  repOptionsFrom,
  VISIT_TYPES,
  visitTypeLabel,
} from './lib';
import { useMediaQuery } from '@/hooks/useMediaQuery';

const LIMIT = 50;
const ALL = '__all__';

/** A3 — Лента визитов. Фильтры (дата/ТП/тип/подозрительные/без чек-листа) + таблица/карточки + пагинация. */
export function VisitsPage() {
  const navigate = useNavigate();
  const isDesktop = useMediaQuery('(min-width: 768px)');

  /* ─── Состояние фильтров ─── */
  const [search, setSearch] = useState('');
  const [date, setDate] = useState('');
  const [salesRepId, setSalesRepId] = useState<string | undefined>(undefined);
  const [visitType, setVisitType] = useState<VisitType | undefined>(undefined);
  const [suspicious, setSuspicious] = useState<'true' | 'false' | undefined>(undefined);
  const [checkupBypassed, setCheckupBypassed] = useState<'true' | 'false' | undefined>(undefined);
  const [page, setPage] = useState(1);

  function resetPageOn<T>(setter: (v: T) => void) {
    return (v: T) => {
      setter(v);
      setPage(1);
    };
  }

  const params: VisitsListParams = useMemo(() => {
    const p: VisitsListParams = { page, limit: LIMIT };
    if (date) p.date = date;
    if (salesRepId) p.salesRepId = salesRepId;
    if (visitType) p.visitType = visitType;
    if (suspicious) p.suspicious = suspicious;
    if (checkupBypassed) p.checkupBypassed = checkupBypassed;
    return p;
  }, [page, date, salesRepId, visitType, suspicious, checkupBypassed]);

  const { data, isLoading, isError, error, refetch, isFetching } = useVisits(params);

  // Опции ТП — уникальные из загруженной страницы (имя встроено).
  const repOptions = useMemo(() => repOptionsFrom(data?.data), [data]);

  // Клиентский поиск по имени ТП/точки в пределах страницы.
  const rows = useMemo(() => {
    const all = data?.data ?? [];
    const q = search.trim().toLowerCase();
    if (!q) return all;
    return all.filter(
      (v) =>
        refLabel(v.salesRep).toLowerCase().includes(q) ||
        refLabel(v.point).toLowerCase().includes(q),
    );
  }, [data, search]);

  function resetFilters() {
    setSearch('');
    setDate('');
    setSalesRepId(undefined);
    setVisitType(undefined);
    setSuspicious(undefined);
    setCheckupBypassed(undefined);
    setPage(1);
  }

  const columns: ColumnDef<VisitListItem, unknown>[] = useMemo(
    () => [
      {
        id: 'time',
        header: 'Время',
        cell: ({ row }) => (
          <span className="whitespace-nowrap text-sm">{formatDateTime(row.original.startedAt)}</span>
        ),
      },
      {
        id: 'rep',
        header: 'ТП',
        cell: ({ row }) => <span className="text-sm">{refLabel(row.original.salesRep)}</span>,
      },
      {
        id: 'point',
        header: 'Точка',
        cell: ({ row }) => <span className="text-sm font-medium">{refLabel(row.original.point)}</span>,
      },
      {
        id: 'type',
        header: 'Тип',
        cell: ({ row }) => row.original.visitType ? <VisitTypeBadge value={row.original.visitType} /> : null,
      },
      {
        id: 'duration',
        header: 'Длит.',
        cell: ({ row }) => (
          <span className="tabular-nums text-sm">{formatDuration(row.original.durationSec)}</span>
        ),
      },
      {
        id: 'photos',
        header: 'Фото',
        cell: ({ row }) => (
          <span className="inline-flex items-center gap-1 tabular-nums text-sm text-muted-foreground">
            <Camera className="size-3.5" aria-hidden="true" />
            {row.original.photoCount}
          </span>
        ),
      },
      {
        id: 'docs',
        header: 'Док.',
        cell: ({ row }) => (
          <span className="inline-flex items-center gap-1 tabular-nums text-sm text-muted-foreground">
            <FileText className="size-3.5" aria-hidden="true" />
            {row.original.docCount}
          </span>
        ),
      },
      {
        id: 'sync',
        header: 'Синхр.',
        cell: ({ row }) => <SyncStatusBadge status={row.original.syncStatus} />,
      },
      {
        id: 'flags',
        header: 'Пометки',
        cell: ({ row }) => {
          const v = row.original;
          if (!v.suspicious && !v.geoWarning && !v.checkupBypassed) {
            return <span className="text-xs text-muted-foreground">—</span>;
          }
          return (
            <div className="flex flex-wrap items-center gap-2">
              {v.checkupBypassed && (
                <span
                  className="inline-flex items-center gap-1 text-xs font-medium text-warning"
                  title={CHECKUP_BYPASSED_HINT}
                >
                  <ClipboardX className="size-3.5" aria-hidden="true" />
                  Без чек-листа
                </span>
              )}
              {v.suspicious && (
                <span className="inline-flex items-center gap-1 text-xs font-medium text-destructive">
                  <ShieldAlert className="size-3.5" aria-hidden="true" />
                  Подозрительный
                </span>
              )}
              {v.geoWarning && (
                <span className="inline-flex items-center gap-1 text-xs text-warning">
                  <MapPinOff className="size-3.5" aria-hidden="true" />
                  Гео
                </span>
              )}
            </div>
          );
        },
      },
    ],
    [],
  );

  /* ─── Контролы фильтров (общие для desktop-строки и mobile-листа) ─── */
  const filterControls = (
    <>
      <div className="space-y-1.5 md:w-40">
        <Label htmlFor="flt-date" className="md:sr-only">
          Дата
        </Label>
        <Input
          id="flt-date"
          type="date"
          value={date}
          onChange={(e) => resetPageOn(setDate)(e.target.value)}
        />
      </div>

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

      <div className="space-y-1.5 md:w-44">
        <Label htmlFor="flt-type" className="md:sr-only">
          Тип визита
        </Label>
        <Select
          value={visitType ?? ALL}
          onValueChange={(v) =>
            resetPageOn(setVisitType)(v === ALL ? undefined : (v as VisitType))
          }
        >
          <SelectTrigger id="flt-type">
            <SelectValue placeholder="Тип визита" />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value={ALL}>Все типы</SelectItem>
            {VISIT_TYPES.map((t) => (
              <SelectItem key={t} value={t}>
                {visitTypeLabel(t)}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      </div>

      <div className="space-y-1.5 md:w-44">
        <Label htmlFor="flt-susp" className="md:sr-only">
          Подозрительные
        </Label>
        <Select
          value={suspicious ?? ALL}
          onValueChange={(v) =>
            resetPageOn(setSuspicious)(v === ALL ? undefined : (v as 'true' | 'false'))
          }
        >
          <SelectTrigger id="flt-susp">
            <SelectValue placeholder="Подозрительные" />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value={ALL}>Все визиты</SelectItem>
            <SelectItem value="true">Только подозрительные</SelectItem>
            <SelectItem value="false">Без пометки</SelectItem>
          </SelectContent>
        </Select>
      </div>

      <div className="space-y-1.5 md:w-44">
        <Label htmlFor="flt-bypass" className="md:sr-only">
          Чек-лист
        </Label>
        <Select
          value={checkupBypassed ?? ALL}
          onValueChange={(v) =>
            resetPageOn(setCheckupBypassed)(v === ALL ? undefined : (v as 'true' | 'false'))
          }
        >
          <SelectTrigger id="flt-bypass">
            <SelectValue placeholder="Чек-лист" />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value={ALL}>Чек-лист: все</SelectItem>
            <SelectItem value="true">Только без чек-листа</SelectItem>
            <SelectItem value="false">Только с чек-листом</SelectItem>
          </SelectContent>
        </Select>
      </div>
    </>
  );

  return (
    <div className="space-y-4">
      <h1 className="text-xl font-semibold sm:text-2xl">Визиты</h1>

      <FilterBar
        search={search}
        onSearch={resetPageOn(setSearch)}
        searchPlaceholder="Поиск по ТП или точке"
        onReset={resetFilters}
      >
        {filterControls}
      </FilterBar>

      {isLoading ? (
        <TableSkeleton rows={8} cols={9} />
      ) : isError ? (
        <ErrorState error={error} onRetry={() => refetch()} />
      ) : rows.length === 0 ? (
        <EmptyState
          icon={Footprints}
          title="Визиты не найдены"
          hint={
            search.trim() ? 'Измените поисковый запрос.' : 'Измените фильтры — за выбранный период визитов нет.'
          }
        />
      ) : (
        <>
          <div aria-busy={isFetching}>
            {isDesktop ? (
              <DataTable
                columns={columns}
                data={rows}
                onRowClick={(v) => navigate(`/visits/${v.id}`)}
              />
            ) : (
              <VisitsList visits={rows} />
            )}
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
