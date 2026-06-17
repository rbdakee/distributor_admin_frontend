import { useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Users } from 'lucide-react';
import type { ColumnDef } from '@tanstack/react-table';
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
import { UserStatusBadge, TrainingStatusBadge } from '@/components/status/badges';
import { formatMinorToTenge } from '@/lib/money';
import { cn } from '@/lib/cn';
import type { UserStatus } from '@/api/types';
import type { EmployeeListItem, EmployeesListParams } from '@/api/employees.api';
import { useEmployees } from './queries';
import { EMPLOYEE_STATUSES, employeeStatusLabel, getTrainingStatus, isPositiveMinor } from './lib';

const LIMIT = 50;
const STATUS_ALL = '__all__';

/** Деактивирован ли сотрудник (приглушаем в списке, но НЕ прячем). */
function isInactive(e: EmployeeListItem): boolean {
  return e.status === 'inactive';
}

/**
 * A11 — Список сотрудников (ТП). Доступен admin + supervisor (скоуп сужает бэкенд).
 * Фильтр статуса — серверный (мок поддерживает ?status=). Поиск по ФИО — клиентский
 * в пределах страницы. Деактивированные приглушены (opacity), строка → карточка A12.
 */
export function EmployeesPage() {
  const navigate = useNavigate();

  const [search, setSearch] = useState('');
  const [status, setStatus] = useState<UserStatus | undefined>(undefined);
  const [page, setPage] = useState(1);

  function resetPageOn<T>(setter: (v: T) => void) {
    return (v: T) => {
      setter(v);
      setPage(1);
    };
  }

  const params: EmployeesListParams = useMemo(() => {
    const p: EmployeesListParams = { page, limit: LIMIT };
    if (status) p.status = status;
    return p;
  }, [page, status]);

  const { data, isLoading, isError, error, refetch, isFetching } = useEmployees(params);

  // Клиентский поиск по ФИО в пределах страницы.
  const rows = useMemo(() => {
    const all = data?.data ?? [];
    const q = search.trim().toLowerCase();
    if (!q) return all;
    return all.filter((e) => (e.fullName ?? '').toLowerCase().includes(q));
  }, [data, search]);

  function resetFilters() {
    setSearch('');
    setStatus(undefined);
    setPage(1);
  }

  /* ─── Колонки ─── */
  const columns: ColumnDef<EmployeeListItem, unknown>[] = useMemo(
    () => [
      {
        id: 'fullName',
        header: 'ФИО',
        cell: ({ row }) => {
          const e = row.original;
          return (
            <div className={cn('flex items-center gap-2', isInactive(e) && 'opacity-60')}>
              <span className="font-medium">{e.fullName}</span>
              <UserStatusBadge status={e.status} />
            </div>
          );
        },
      },
      {
        id: 'supervisor',
        header: 'Супервайзер',
        cell: ({ row }) => (
          <span className={cn('text-sm', isInactive(row.original) && 'text-muted-foreground')}>
            {row.original.supervisorName || '—'}
          </span>
        ),
      },
      {
        id: 'points',
        header: 'Точек',
        cell: ({ row }) => <span className="tabular-nums">{row.original.pointsCount}</span>,
      },
      {
        id: 'visits',
        header: 'Визиты (факт)',
        cell: ({ row }) => (
          <span className="tabular-nums">{row.original.stats.visitsActual}</span>
        ),
      },
      {
        id: 'photo',
        header: '% фото',
        cell: ({ row }) => (
          <span className="tabular-nums">{row.original.stats.withPhotoPct}%</span>
        ),
      },
      {
        id: 'sales',
        header: 'Продажи',
        cell: ({ row }) => (
          <span className="tabular-nums">{formatMinorToTenge(row.original.stats.salesMinor)}</span>
        ),
      },
      {
        id: 'overdue',
        header: 'Просрочка',
        cell: ({ row }) => {
          const warn = isPositiveMinor(row.original.stats.overdueMinor);
          return (
            <span className={cn('tabular-nums', warn && 'font-medium text-destructive')}>
              {formatMinorToTenge(row.original.stats.overdueMinor)}
            </span>
          );
        },
      },
      {
        id: 'training',
        header: 'Обучение',
        cell: ({ row }) => <TrainingStatusBadge status={getTrainingStatus(row.original.training.status)} />,
      },
    ],
    [],
  );

  /* ─── Карточка для <md ─── */
  const renderCard = (e: EmployeeListItem) => {
    const warn = isPositiveMinor(e.stats.overdueMinor);
    return (
      <div className={cn('space-y-2', isInactive(e) && 'opacity-60')}>
        <div className="flex items-start justify-between gap-2">
          <div className="min-w-0 font-medium">{e.fullName}</div>
          <UserStatusBadge status={e.status} />
        </div>
        <div className="flex flex-wrap items-center gap-2 text-xs text-muted-foreground">
          <span>Супервайзер: {e.supervisorName || '—'}</span>
          <span>· Точек: {e.pointsCount}</span>
        </div>
        <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-sm">
          <span className="text-muted-foreground">
            Визиты: <span className="tabular-nums text-foreground">{e.stats.visitsActual}</span>
          </span>
          <span className="text-muted-foreground">
            Фото: <span className="tabular-nums text-foreground">{e.stats.withPhotoPct}%</span>
          </span>
        </div>
        <div className="flex items-center justify-between text-sm">
          <span className="text-muted-foreground">Продажи</span>
          <span className="tabular-nums">{formatMinorToTenge(e.stats.salesMinor)}</span>
        </div>
        <div className="flex items-center justify-between text-sm">
          <span className="text-muted-foreground">Просрочка</span>
          <span className={cn('tabular-nums', warn && 'font-medium text-destructive')}>
            {formatMinorToTenge(e.stats.overdueMinor)}
          </span>
        </div>
        <div>
          <TrainingStatusBadge status={getTrainingStatus(e.training.status)} />
        </div>
      </div>
    );
  };

  /* ─── Контрол фильтра статуса ─── */
  const filterControls = (
    <div className="space-y-1.5 md:w-48">
      <Label htmlFor="flt-emp-status" className="md:sr-only">
        Статус
      </Label>
      <Select
        value={status ?? STATUS_ALL}
        onValueChange={(v) =>
          resetPageOn(setStatus)(v === STATUS_ALL ? undefined : (v as UserStatus))
        }
      >
        <SelectTrigger id="flt-emp-status">
          <SelectValue placeholder="Статус" />
        </SelectTrigger>
        <SelectContent>
          <SelectItem value={STATUS_ALL}>Все</SelectItem>
          {EMPLOYEE_STATUSES.map((s) => (
            <SelectItem key={s} value={s}>
              {employeeStatusLabel(s)}
            </SelectItem>
          ))}
        </SelectContent>
      </Select>
    </div>
  );

  return (
    <div className="space-y-4">
      <h1 className="text-xl font-semibold sm:text-2xl">Сотрудники</h1>

      <FilterBar
        search={search}
        onSearch={resetPageOn(setSearch)}
        searchPlaceholder="Поиск по ФИО"
        onReset={resetFilters}
      >
        {filterControls}
      </FilterBar>

      {isLoading ? (
        <TableSkeleton rows={8} cols={8} />
      ) : isError ? (
        <ErrorState error={error} onRetry={() => refetch()} />
      ) : rows.length === 0 ? (
        <EmptyState
          icon={Users}
          title="Сотрудники не найдены"
          hint={search.trim() ? 'Измените поисковый запрос.' : 'Измените фильтр статуса.'}
        />
      ) : (
        <>
          <div aria-busy={isFetching}>
            <DataTable
              columns={columns}
              data={rows}
              onRowClick={(e) => navigate(`/employees/${e.id}`)}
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
