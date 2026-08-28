import { useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Plus, Store } from 'lucide-react';
import type { ColumnDef } from '@tanstack/react-table';
import { Button } from '@/components/ui/button';
import { Label } from '@/components/ui/label';
import { Input } from '@/components/ui/input';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import { Switch } from '@/components/ui/switch';
import { DataTable } from '@/components/data-table/DataTable';
import { FilterBar } from '@/components/data-table/FilterBar';
import { Pagination } from '@/components/data-table/Pagination';
import { TableSkeleton } from '@/components/feedback/TableSkeleton';
import { ErrorState } from '@/components/feedback/ErrorState';
import { EmptyState } from '@/components/feedback/EmptyState';
import { Fab } from '@/components/adaptive/Fab';
import { PointStatusBadge, BlockReasonBadge } from '@/components/status/badges';
import { useMediaQuery } from '@/hooks/useMediaQuery';
import { formatMinorToTenge } from '@/lib/money';
import { getRole, canDo } from '@/lib/scope';
import { useAuthStore } from '@/features/auth/store';
import type { Point, PointsListParams } from '@/api/points.api';
import type { PointOrigin, PointStatus } from '@/api/types';
import { usePoints, useSalesRepsLookup, useSupervisorsLookup } from './queries';
import {
  buildUserNameMap,
  POINT_STATUSES,
  pointOriginLabel,
  pointStatusLabel,
  toUserOptions,
} from './lib';
import { useFieldMode } from '@/features/settings/settingsQueries';
import { UserSelect, ALL_VALUE } from './UserSelect';

const LIMIT = 50;
const STATUS_ALL = ALL_VALUE;

/** Долг точки строкой (если бэкенд отдал в списке), иначе «—». */
function debtCell(point: Point): string {
  return point.debtMinor != null ? formatMinorToTenge(String(point.debtMinor)) : '—';
}

interface PointsPageProps {
  /**
   * A33 «Заявки с поля» — тот же список с преднастроенным `?origin=field&status=new`.
   *
   * Уведомлений о новых заявках и счётчика на дашборде в системе НЕТ (follow-up бэкенда
   * §4.1 (и)): виджеты дашборда скоупятся по `salesRepIds`, а у заявки в разделённом
   * режиме эта ось пуста, и счётчик у супервайзера всегда показывал бы 0. Поэтому этот
   * фильтр — единственный канал разбора, и пункт меню обязан быть на видном месте.
   */
  fieldRequests?: boolean;
}

/** A7 — Список точек (и A33 «Заявки с поля»). Фильтры + таблица/карточки + пагинация. */
export function PointsPage({ fieldRequests = false }: PointsPageProps = {}) {
  const navigate = useNavigate();
  const role = getRole(useAuthStore((s) => s.user));
  const canCreate = canDo('points.lifecycle', role); // создание точки — admin
  const isDesktop = useMediaQuery('(min-width: 768px)');

  /* ─── Состояние фильтров ─── */
  const [search, setSearch] = useState('');
  const [region, setRegion] = useState('');
  const [status, setStatus] = useState<PointStatus | undefined>(
    fieldRequests ? 'new' : undefined,
  );
  /* На A33 ось происхождения зафиксирована и контролом не управляется. */
  const [origin, setOrigin] = useState<PointOrigin | undefined>(undefined);
  const [supervisorId, setSupervisorId] = useState<string | undefined>(undefined);
  const [salesRepId, setSalesRepId] = useState<string | undefined>(undefined);
  const [hasDebt, setHasDebt] = useState(false);
  const [page, setPage] = useState(1);

  // Сброс страницы при смене любого фильтра.
  function resetPageOn<T>(setter: (v: T) => void) {
    return (v: T) => {
      setter(v);
      setPage(1);
    };
  }

  /* Режим компании (Wave 26): в `unified` колонки преселлера нет, «Экспедитор» снова «ТП». */
  const { isUnified } = useFieldMode();

  const reps = useSalesRepsLookup();
  const supervisors = useSupervisorsLookup();
  const repOptions = useMemo(() => toUserOptions(reps.data?.data), [reps.data]);
  const supervisorOptions = useMemo(() => toUserOptions(supervisors.data?.data), [supervisors.data]);
  const userNames = useMemo(
    () => ({ ...buildUserNameMap(reps.data?.data), ...buildUserNameMap(supervisors.data?.data) }),
    [reps.data, supervisors.data],
  );

  const params: PointsListParams = useMemo(() => {
    const p: PointsListParams = { page, limit: LIMIT };
    if (search.trim()) p.search = search.trim();
    if (region.trim()) p.region = region.trim();
    if (status) p.status = status;
    if (supervisorId) p.supervisorId = supervisorId;
    if (salesRepId) p.salesRepId = salesRepId;
    if (hasDebt) p.hasDebt = true;
    const effectiveOrigin = fieldRequests ? 'field' : origin;
    if (effectiveOrigin) p.origin = effectiveOrigin;
    return p;
  }, [page, search, region, status, supervisorId, salesRepId, hasDebt, origin, fieldRequests]);

  const { data, isLoading, isError, error, refetch, isFetching } = usePoints(params);
  const points = data?.data ?? [];

  function resetFilters() {
    setSearch('');
    setRegion('');
    setOrigin(undefined);
    setStatus(fieldRequests ? 'new' : undefined);
    setSupervisorId(undefined);
    setSalesRepId(undefined);
    setHasDebt(false);
    setPage(1);
  }

  // Имя закрепления — из вложенного объекта (бэкенд §6); фолбэк — карта по id, затем «—».
  const userName = (embedded?: { fullName: string } | null, id?: string | null) =>
    embedded?.fullName ?? (id ? userNames[id] ?? '—' : '—');

  /* ─── Колонки ─── */
  const columns: ColumnDef<Point, unknown>[] = useMemo(
    () => [
      {
        accessorKey: 'name',
        header: 'Название',
        cell: ({ row }) => {
          const p = row.original;
          return (
            <div className="min-w-0">
              <div className="truncate font-medium">{p.name}</div>
              {p.address && (
                <div className="truncate text-xs text-muted-foreground">{p.address}</div>
              )}
            </div>
          );
        },
      },
      {
        accessorKey: 'pointStatus',
        header: 'Статус',
        cell: ({ row }) => <PointStatusBadge status={row.original.pointStatus} />,
      },
      {
        id: 'salesBlocked',
        header: 'Продажи',
        cell: ({ row }) => {
          const p = row.original;
          if (!p.salesBlocked) return <span className="text-xs text-muted-foreground">—</span>;
          return p.blockReason ? (
            <BlockReasonBadge value={p.blockReason} />
          ) : (
            <span className="text-xs text-destructive">Заблокированы</span>
          );
        },
      },
      {
        id: 'salesRep',
        header: isUnified ? 'ТП' : 'Экспедитор',
        cell: ({ row }) => (
          <span className="text-sm">{userName(row.original.salesRep, row.original.salesRepId)}</span>
        ),
      },
      ...(isUnified
        ? []
        : [
            {
              id: 'preseller',
              header: 'Преселлер',
              cell: ({ row }) => (
                <span className="text-sm">
                  {userName(row.original.preseller, row.original.presellerId)}
                </span>
              ),
            } as ColumnDef<Point, unknown>,
          ]),
      {
        id: 'supervisor',
        header: 'Супервайзер',
        cell: ({ row }) => (
          <span className="text-sm">
            {userName(row.original.supervisor, row.original.supervisorId)}
          </span>
        ),
      },
      /* На A33 «кто завёл» и комментарий важнее долга: это половина решения
       * «подтвердить или отклонить». Колонку «есть ли заказ» бэкенд не отдаёт —
       * она потребовала бы запроса на каждую строку списка (W27 §2). */
      ...(fieldRequests
        ? [
            {
              id: 'fieldAuthor',
              header: 'Кто завёл',
              cell: ({ row }) => (
                <span className="text-sm">{row.original.fieldAuthor?.fullName ?? '—'}</span>
              ),
            } as ColumnDef<Point, unknown>,
            {
              id: 'fieldNote',
              header: 'Комментарий',
              cell: ({ row }) => (
                <span className="text-sm text-muted-foreground">
                  {row.original.fieldNote || '—'}
                </span>
              ),
            } as ColumnDef<Point, unknown>,
          ]
        : [
            {
              id: 'origin',
              header: 'Происхождение',
              cell: ({ row }) => (
                <span className="text-sm text-muted-foreground">
                  {pointOriginLabel(row.original.origin)}
                </span>
              ),
            } as ColumnDef<Point, unknown>,
            {
              id: 'debt',
              header: 'Долг',
              cell: ({ row }) => <span className="tabular-nums">{debtCell(row.original)}</span>,
            } as ColumnDef<Point, unknown>,
          ]),
    ],
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [userNames, isUnified, fieldRequests],
  );

  /* ─── Карточка для <md ─── */
  const renderCard = (p: Point) => (
    <div className="space-y-2">
      <div className="flex items-start justify-between gap-2">
        <div className="min-w-0">
          <div className="truncate font-medium">{p.name}</div>
          {p.address && <div className="truncate text-xs text-muted-foreground">{p.address}</div>}
        </div>
        <PointStatusBadge status={p.pointStatus} />
      </div>
      <div className="flex flex-wrap items-center gap-2 text-xs text-muted-foreground">
        {p.salesBlocked &&
          (p.blockReason ? (
            <BlockReasonBadge value={p.blockReason} />
          ) : (
            <span className="text-destructive">Продажи заблокированы</span>
          ))}
        {p.salesRepId && (
          <span>
            {isUnified ? 'ТП' : 'Экспедитор'}: {userName(p.salesRep, p.salesRepId)}
          </span>
        )}
        {!isUnified && p.presellerId && (
          <span>Преселлер: {userName(p.preseller, p.presellerId)}</span>
        )}
        {p.origin === 'field' && <span>Заведена с поля</span>}
      </div>
      {fieldRequests && (
        <div className="space-y-0.5 text-xs text-muted-foreground">
          <div>Кто завёл: {p.fieldAuthor?.fullName ?? '—'}</div>
          {p.fieldNote && <div className="whitespace-pre-line">{p.fieldNote}</div>}
        </div>
      )}
      {!fieldRequests && (
        <div className="flex items-center justify-between text-sm">
          <span className="text-muted-foreground">Долг</span>
          <span className="tabular-nums">{debtCell(p)}</span>
        </div>
      )}
    </div>
  );

  /* ─── Контролы фильтров (общие для desktop-строки и mobile-листа) ─── */
  const filterControls = (
    <>
      <div className="space-y-1.5 md:w-40">
        <Label htmlFor="flt-region" className="md:sr-only">
          Регион
        </Label>
        <Input
          id="flt-region"
          value={region}
          onChange={(e) => resetPageOn(setRegion)(e.target.value)}
          placeholder="Регион"
        />
      </div>

      <div className="space-y-1.5 md:w-44">
        <Label htmlFor="flt-status" className="md:sr-only">
          Статус
        </Label>
        <Select
          value={status ?? STATUS_ALL}
          onValueChange={(v) =>
            resetPageOn(setStatus)(v === STATUS_ALL ? undefined : (v as PointStatus))
          }
        >
          <SelectTrigger id="flt-status">
            <SelectValue placeholder="Статус" />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value={STATUS_ALL}>Все статусы</SelectItem>
            {POINT_STATUSES.map((s) => (
              <SelectItem key={s} value={s}>
                {pointStatusLabel(s)}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      </div>

      {!fieldRequests && (
        <div className="space-y-1.5 md:w-44">
          <Label htmlFor="flt-origin" className="md:sr-only">
            Происхождение
          </Label>
          <Select
            value={origin ?? STATUS_ALL}
            onValueChange={(v) =>
              resetPageOn(setOrigin)(v === STATUS_ALL ? undefined : (v as PointOrigin))
            }
          >
            <SelectTrigger id="flt-origin">
              <SelectValue placeholder="Происхождение" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value={STATUS_ALL}>Любое происхождение</SelectItem>
              <SelectItem value="office">{pointOriginLabel('office')}</SelectItem>
              <SelectItem value="field">{pointOriginLabel('field')}</SelectItem>
            </SelectContent>
          </Select>
        </div>
      )}

      <div className="space-y-1.5 md:w-48">
        <Label htmlFor="flt-rep" className="md:sr-only">
          ТП
        </Label>
        <UserSelect
          id="flt-rep"
          value={salesRepId}
          onChange={resetPageOn(setSalesRepId)}
          options={repOptions}
          placeholder="ТП"
          withAll
          allLabel="Все ТП"
          loading={reps.isLoading}
        />
      </div>

      <div className="space-y-1.5 md:w-48">
        <Label htmlFor="flt-sup" className="md:sr-only">
          Супервайзер
        </Label>
        <UserSelect
          id="flt-sup"
          value={supervisorId}
          onChange={resetPageOn(setSupervisorId)}
          options={supervisorOptions}
          placeholder="Супервайзер"
          withAll
          allLabel="Все супервайзеры"
          loading={supervisors.isLoading}
        />
      </div>

      <label className="flex items-center gap-2 text-sm md:ml-1" htmlFor="flt-debt">
        <Switch
          id="flt-debt"
          checked={hasDebt}
          onCheckedChange={(v) => resetPageOn(setHasDebt)(Boolean(v))}
        />
        С долгом
      </label>
    </>
  );

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between gap-2">
        <h1 className="text-xl font-semibold sm:text-2xl">
          {fieldRequests ? 'Заявки с поля' : 'Точки'}
        </h1>
        {canCreate && !fieldRequests && isDesktop && (
          <Button onClick={() => navigate('/points/new')}>
            <Plus />
            Создать точку
          </Button>
        )}
      </div>

      {fieldRequests && (
        <p className="text-sm text-muted-foreground">
          Точки, заведённые полевыми сотрудниками с места. Решение принимается по одной
          заявке в её карточке: подтвердить (дозаполнить и назначить экспедитора) или
          отклонить с основанием. Уведомлений о новых заявках в системе нет — этот список
          единственный канал разбора.
        </p>
      )}

      <FilterBar
        search={search}
        onSearch={resetPageOn(setSearch)}
        searchPlaceholder="Поиск по названию или адресу"
        onReset={resetFilters}
      >
        {filterControls}
      </FilterBar>

      {isLoading ? (
        <TableSkeleton rows={8} cols={6} />
      ) : isError ? (
        <ErrorState error={error} onRetry={() => refetch()} />
      ) : points.length === 0 ? (
        <EmptyState
          icon={Store}
          title={fieldRequests ? 'Заявок нет' : 'Точки не найдены'}
          hint={
            fieldRequests
              ? 'Новые заявки появятся здесь, как только полевой сотрудник заведёт точку с места.'
              : 'Измените фильтры или создайте новую точку.'
          }
          action={
            canCreate && !fieldRequests ? (
              <Button onClick={() => navigate('/points/new')}>
                <Plus />
                Создать точку
              </Button>
            ) : undefined
          }
        />
      ) : (
        <>
          <div aria-busy={isFetching}>
            <DataTable
              columns={columns}
              data={points}
              onRowClick={(p) => navigate(`/points/${p.id}`)}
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

      {/* Мобильный FAB создания (admin). */}
      {canCreate && !fieldRequests && (
        <Fab label="Создать точку" onClick={() => navigate('/points/new')} />
      )}
    </div>
  );
}
