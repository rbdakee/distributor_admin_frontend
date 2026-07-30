import { useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Wallet } from 'lucide-react';
import type { ColumnDef } from '@tanstack/react-table';
import { Badge } from '@/components/ui/badge';
import { Label } from '@/components/ui/label';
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
import { formatMinorToTenge } from '@/lib/money';
import { ExportButton } from '@/features/exports/ExportButton';
import { UserSelect } from '@/features/points/UserSelect';
import { toUserOptions } from '@/features/points/lib';
import { useSalesRepsLookup } from '@/features/points/queries';
import type { Debtor, DebtorsListParams } from '@/api/receivables.api';
import { useDebtors } from './queries';

const LIMIT = 50;

/** Значения select'а статуса (sentinel «Все» — без параметра blocked). */
const STATUS_ALL = '__all__';
const STATUS_BLOCKED = 'blocked';

/** Бейдж статуса продаж точки в реестре должников. */
function DebtorStatusBadge({ blocked }: { blocked: boolean }) {
  return blocked ? (
    <Badge tone="danger">Заблокирован</Badge>
  ) : (
    <span className="text-xs text-muted-foreground">—</span>
  );
}

/**
 * A18 — Реестр должников: фильтры (ТП, статус продаж) + таблица/карточки + пагинация.
 * Денежные поля — minor-строки; формат через formatMinorToTenge. Строка ведёт на
 * карточку сверки точки A19 (/receivables/points/:id). Контракт списка — {data,hasNextPage}
 * (без total).
 *
 * Фильтры: `salesRepId` — живой (экран сейчас admin-only по меню; бэкенд пускает и supervisor'а —
 * для него фильтр стал бы доп. сужением внутри его ТП); `blocked` — см. комментарий у состояния ниже;
 * `region` на ленте должников не заводим (решение владельца 2026-07-30: регион — свободный
 * текст без справочника, разрез по нему ненадёжен).
 */
export function DebtorsPage() {
  const navigate = useNavigate();

  /* ─── Состояние фильтров ─── */
  const [salesRepId, setSalesRepId] = useState<string | undefined>(undefined);
  // undefined → «Все»; true → только заблокированные.
  // ВНИМАНИЕ: на момент правки бэкенд `blocked` в /receivables/debtors ещё не принимает —
  // ключ молча срезается `whitelist: true`, список приходит полный. Фикс у них в работе
  // (R2 в handoffs/BACKEND_REQUEST_supervisor-limits-and-debtors-blocked.md); параметр шлём
  // заранее — экран заработает без наших правок, как только выкатят.
  const [blocked, setBlocked] = useState<boolean | undefined>(undefined);
  const [page, setPage] = useState(1);

  const reps = useSalesRepsLookup();
  const repOptions = useMemo(() => toUserOptions(reps.data?.data), [reps.data]);

  const params: DebtorsListParams = useMemo(() => {
    const p: DebtorsListParams = { page, limit: LIMIT };
    if (salesRepId) p.salesRepId = salesRepId;
    if (blocked) p.blocked = true;
    return p;
  }, [page, salesRepId, blocked]);

  const { data, isLoading, isError, error, refetch, isFetching } = useDebtors(params);
  const debtors = data?.data ?? [];

  function changeSalesRep(value: string | undefined) {
    setSalesRepId(value);
    setPage(1);
  }

  function changeStatus(value: string) {
    setBlocked(value === STATUS_BLOCKED ? true : undefined);
    setPage(1);
  }

  function resetFilters() {
    setSalesRepId(undefined);
    setBlocked(undefined);
    setPage(1);
  }

  /* ─── Колонки ─── */
  const columns: ColumnDef<Debtor, unknown>[] = useMemo(
    () => [
      {
        id: 'point',
        header: 'Точка',
        cell: ({ row }) => (
          <span className="text-sm font-medium">{row.original.point.name}</span>
        ),
      },
      {
        id: 'salesRep',
        header: 'ТП',
        cell: ({ row }) => (
          <span className="text-sm text-muted-foreground">{row.original.salesRep.fullName}</span>
        ),
      },
      {
        id: 'total',
        header: 'Долг',
        cell: ({ row }) => (
          <span className="tabular-nums text-sm font-medium">
            {formatMinorToTenge(row.original.totalMinor)}
          </span>
        ),
      },
      {
        id: 'overdue',
        header: 'Просрочка',
        cell: ({ row }) => (
          <span className="tabular-nums text-sm font-medium text-destructive">
            {formatMinorToTenge(row.original.overdueMinor)}
          </span>
        ),
      },
      {
        id: 'oldest',
        header: 'Дней просрочки',
        cell: ({ row }) => (
          <span className="tabular-nums text-sm">{`${row.original.oldestOverdueDays} дн.`}</span>
        ),
      },
      {
        id: 'status',
        header: 'Статус',
        cell: ({ row }) => <DebtorStatusBadge blocked={row.original.blocked} />,
      },
    ],
    [],
  );

  /* ─── Карточка для <md ─── */
  function renderCard(d: Debtor) {
    return (
      <div className="space-y-1.5">
        <div className="flex items-start justify-between gap-2">
          <span className="font-medium">{d.point.name}</span>
          <DebtorStatusBadge blocked={d.blocked} />
        </div>
        <div className="text-sm text-muted-foreground">{d.salesRep.fullName}</div>
        <div className="flex items-center justify-between text-sm">
          <span className="text-muted-foreground">Долг</span>
          <span className="tabular-nums font-medium">{formatMinorToTenge(d.totalMinor)}</span>
        </div>
        <div className="flex items-center justify-between text-sm">
          <span className="text-muted-foreground">Просрочка</span>
          <span className="tabular-nums font-medium text-destructive">
            {formatMinorToTenge(d.overdueMinor)}
          </span>
        </div>
        <div className="text-xs text-muted-foreground">
          Дней просрочки: {d.oldestOverdueDays}
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center gap-2">
        <h1 className="min-w-0 flex-1 text-xl font-semibold sm:text-2xl">Должники</h1>
        {/* `salesRepId` выгрузка учитывает; `blocked` пока игнорирует — бэкенд доводит паритет
            экрана и файла (R2), шлём заранее. */}
        <ExportButton
          report="debtors"
          filters={{ salesRepId, blocked: blocked || undefined }}
        />
      </div>

      <FilterBar onReset={resetFilters}>
        <div className="space-y-1.5 md:w-48">
          <Label htmlFor="flt-rep" className="md:sr-only">
            ТП
          </Label>
          <UserSelect
            id="flt-rep"
            value={salesRepId}
            onChange={changeSalesRep}
            options={repOptions}
            placeholder="ТП"
            withAll
            allLabel="Все ТП"
            loading={reps.isLoading}
          />
        </div>

        <div className="space-y-1.5 md:w-56">
          <Label htmlFor="flt-status" className="md:sr-only">
            Статус
          </Label>
          <Select value={blocked ? STATUS_BLOCKED : STATUS_ALL} onValueChange={changeStatus}>
            <SelectTrigger id="flt-status">
              <SelectValue placeholder="Статус" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value={STATUS_ALL}>Все</SelectItem>
              <SelectItem value={STATUS_BLOCKED}>Только заблокированные</SelectItem>
            </SelectContent>
          </Select>
        </div>
      </FilterBar>

      {isLoading ? (
        <TableSkeleton rows={8} cols={6} />
      ) : isError ? (
        <ErrorState error={error} onRetry={() => refetch()} />
      ) : debtors.length === 0 ? (
        <EmptyState
          icon={Wallet}
          title="Должников нет"
          hint={
            salesRepId || blocked
              ? 'Измените фильтры — по текущему запросу должников нет.'
              : 'По текущим данным задолженностей нет.'
          }
        />
      ) : (
        <>
          <div aria-busy={isFetching}>
            <DataTable
              columns={columns}
              data={debtors}
              renderCard={renderCard}
              onRowClick={(d) => navigate(`/receivables/points/${d.point.id}`)}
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
