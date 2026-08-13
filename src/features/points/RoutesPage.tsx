import { useEffect, useMemo, useState } from 'react';
import { toast } from 'sonner';
import {
  DndContext,
  KeyboardSensor,
  PointerSensor,
  TouchSensor,
  closestCenter,
  useSensor,
  useSensors,
  type DragEndEvent,
} from '@dnd-kit/core';
import {
  SortableContext,
  arrayMove,
  sortableKeyboardCoordinates,
  verticalListSortingStrategy,
} from '@dnd-kit/sortable';
import { AlertTriangle, CalendarDays, Copy, MapPinPlus, Route as RouteIcon, Save } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Label } from '@/components/ui/label';
import { DatePicker } from '@/components/form/DatePicker';
import { ResponsiveDialog } from '@/components/adaptive/ResponsiveDialog';
import { EmptyState } from '@/components/feedback/EmptyState';
import { ErrorState } from '@/components/feedback/ErrorState';
import { TableSkeleton } from '@/components/feedback/TableSkeleton';
import { getRole } from '@/lib/scope';
import { parseApiError } from '@/lib/errors';
import { useAuthStore } from '@/features/auth/store';
import { routePointIds } from '@/api/routes.api';
import {
  useRoutes,
  useCreateRoute,
  useUpdateRoute,
  useCopyRoute,
  useRepPoints,
  useSalesRepsLookup,
} from './queries';
import { toUserOptions } from './lib';
import { UserSelect } from './UserSelect';
import { SortableRouteItem, type RouteItemData } from './routeItems';

/** Локальная дата → 'YYYY-MM-DD' (без UTC-сдвига). */
function toISODate(d: Date): string {
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

/** Дата 'YYYY-MM-DD' минус один день (источник для копирования состава). */
function prevISODate(iso: string): string {
  const [y, m, d] = iso.split('-').map(Number);
  return toISODate(new Date(y, m - 1, d - 1));
}

/** Склонение «точка» для счётчика в предупреждении. */
function pluralPoints(n: number): string {
  const mod10 = n % 10;
  const mod100 = n % 100;
  if (mod10 === 1 && mod100 !== 11) return `${n} точка`;
  if (mod10 >= 2 && mod10 <= 4 && (mod100 < 12 || mod100 > 14)) return `${n} точки`;
  return `${n} точек`;
}

/** A10 — Маршруты: выбор ТП + дата, drag-упорядочивание точек, сохранение/копирование. */
export function RoutesPage() {
  const role = getRole(useAuthStore((s) => s.user));
  const allowed = role === 'admin' || role === 'supervisor';

  const [salesRepId, setSalesRepId] = useState<string | undefined>(undefined);
  const [date, setDate] = useState<Date | undefined>(() => new Date());
  /** Текущий порядок точек маршрута (id). */
  const [order, setOrder] = useState<string[]>([]);
  const [addOpen, setAddOpen] = useState(false);

  const reps = useSalesRepsLookup();
  const repOptions = useMemo(() => toUserOptions(reps.data?.data), [reps.data]);

  const isoDate = date ? toISODate(date) : undefined;
  const queryEnabled = Boolean(allowed && salesRepId && isoDate);

  const routesQuery = useRoutes(
    { salesRepId, date: isoDate, limit: 100 },
    queryEnabled,
  );

  // Существующий маршрут на дату (первый из списка).
  const existingRoute = routesQuery.data?.data?.[0];

  /**
   * Точки, закреплённые за ТП: и справочник добавления, и эталон для проверки состава
   * (гард W17 `ROUTE_POINT_OUT_OF_SCOPE`). Статус тут НЕ фильтруем — бэк смотрит только
   * на закрепление; `active` отбираем ниже, в списке добавления.
   */
  const repPointsQuery = useRepPoints(salesRepId, allowed);
  const repPoints = useMemo(() => repPointsQuery.data ?? [], [repPointsQuery.data]);

  /**
   * Маршрут прошлого дня — источник копирования: `POST /routes/:id/copy` дублирует состав
   * ИСХОДНОГО маршрута на дату + 1 день (A10), поэтому копировать нужно вчерашний маршрут,
   * а спрашивать об этом — когда на выбранную дату маршрута ещё нет.
   */
  const prevIsoDate = isoDate ? prevISODate(isoDate) : undefined;
  const prevRouteQuery = useRoutes(
    { salesRepId, date: prevIsoDate, limit: 100 },
    Boolean(queryEnabled && routesQuery.isSuccess && !existingRoute),
  );
  const prevRoute = prevRouteQuery.data?.data?.[0];

  const createMut = useCreateRoute();
  const updateMut = useUpdateRoute();
  const copyMut = useCopyRoute();

  const pointById = useMemo(() => {
    const map = new Map<string, { name: string; address?: string | null }>();
    for (const p of repPoints) map.set(p.id, { name: p.name, address: p.address });
    // Толерантность: имя/адрес внутри состава маршрута бэк не шлёт (K1), но если придут — берём.
    for (const rp of existingRoute?.points ?? []) {
      if (!map.has(rp.pointId) && rp.name) {
        map.set(rp.pointId, { name: rp.name, address: rp.address });
      }
    }
    return map;
  }, [repPoints, existingRoute]);

  const repPointIdSet = useMemo(() => new Set(repPoints.map((p) => p.id)), [repPoints]);

  /**
   * Судить о «чужих» точках можно, только когда справочник ТП реально загружен и непуст.
   * Пустой ответ неотличим от суженного скоупа (supervisor видит не всех ТП), а ложно
   * помеченный состав заблокировал бы легальное сохранение — в этом случае молчим и
   * оставляем последнее слово за 422 бэкенда.
   */
  const scopeKnown = repPointsQuery.isSuccess && repPoints.length > 0;

  // Синхронизируем порядок из загруженного маршрута (points → pointId, упорядоченные по order).
  // Зависимости — примитивы: рефетч с тем же составом не должен затирать несохранённые правки.
  const serverOrderKey = existingRoute ? routePointIds(existingRoute).join(',') : '';
  useEffect(() => {
    if (!queryEnabled) {
      setOrder([]);
      return;
    }
    if (routesQuery.isSuccess) {
      setOrder(serverOrderKey ? serverOrderKey.split(',') : []);
    }
  }, [routesQuery.isSuccess, serverOrderKey, queryEnabled]);

  const sensors = useSensors(
    useSensor(PointerSensor, { activationConstraint: { distance: 6 } }),
    useSensor(TouchSensor, { activationConstraint: { delay: 200, tolerance: 6 } }),
    useSensor(KeyboardSensor, { coordinateGetter: sortableKeyboardCoordinates }),
  );

  const items: RouteItemData[] = useMemo(
    () =>
      order.map((id) => {
        const p = pointById.get(id);
        return {
          id,
          name: p?.name ?? id,
          address: p?.address ?? undefined,
          stale: scopeKnown && !repPointIdSet.has(id),
        };
      }),
    [order, pointById, scopeKnown, repPointIdSet],
  );

  /** Точки, потерявшие закрепление за ТП, — бэк отвергнет такой состав (W17). */
  const staleCount = useMemo(() => items.filter((i) => i.stale).length, [items]);

  /** Активные точки ТП, ещё не добавленные в маршрут. */
  const availableToAdd = useMemo(
    () => repPoints.filter((p) => p.pointStatus === 'active' && !order.includes(p.id)),
    [repPoints, order],
  );

  function handleDragEnd(event: DragEndEvent) {
    const { active, over } = event;
    if (!over || active.id === over.id) return;
    setOrder((prev) => {
      const oldIndex = prev.indexOf(String(active.id));
      const newIndex = prev.indexOf(String(over.id));
      if (oldIndex < 0 || newIndex < 0) return prev;
      return arrayMove(prev, oldIndex, newIndex);
    });
  }

  function move(index: number, dir: -1 | 1) {
    setOrder((prev) => {
      const target = index + dir;
      if (target < 0 || target >= prev.length) return prev;
      return arrayMove(prev, index, target);
    });
  }

  const busy = createMut.isPending || updateMut.isPending || copyMut.isPending;

  /**
   * Отказ ручек маршрута. На `ROUTE_POINT_OUT_OF_SCOPE` (W17) проверка идёт ДО записи —
   * состав не изменился, форму оставляем как есть и перечитываем справочник точек ТП:
   * типовая причина отказа в том, что закрепление точки поменялось при открытой форме.
   */
  function handleRouteError(err: unknown, outOfScopeHint?: string) {
    const apiError = parseApiError(err);
    if (apiError.code === 'ROUTE_POINT_OUT_OF_SCOPE') {
      void repPointsQuery.refetch();
      toast.error(outOfScopeHint ?? apiError.message);
      return;
    }
    toast.error(apiError.message);
  }

  async function handleSave() {
    if (!salesRepId || !isoDate) return;
    if (staleCount > 0) {
      toast.error('Уберите точки, не закреплённые за ТП, — бэкенд отклонит такой состав');
      return;
    }
    try {
      if (existingRoute) {
        await updateMut.mutateAsync({ id: existingRoute.id, dto: { pointIds: order } });
      } else {
        await createMut.mutateAsync({ salesRepId, date: isoDate, pointIds: order });
      }
      toast.success('Маршрут сохранён');
      void routesQuery.refetch();
    } catch (err) {
      handleRouteError(err);
    }
  }

  /** Копирует состав маршрута прошлого дня на выбранную дату (`copy` пишет на дату + 1). */
  async function handleCopy() {
    if (!prevRoute) return;
    try {
      await copyMut.mutateAsync({ id: prevRoute.id });
      toast.success('Маршрут скопирован с прошлого дня');
      void routesQuery.refetch();
    } catch (err) {
      handleRouteError(
        err,
        'В маршруте прошлого дня есть точка, не закреплённая за этим ТП, — поправьте закрепление точки или соберите маршрут заново',
      );
    }
  }

  function addPoint(id: string) {
    setOrder((prev) => (prev.includes(id) ? prev : [...prev, id]));
  }

  if (!allowed) {
    return <ErrorState message="Маршруты доступны администратору и супервайзеру." />;
  }

  return (
    <div className="space-y-4">
      <h1 className="text-xl font-semibold sm:text-2xl">Маршруты</h1>

      {/* Выбор ТП + дата */}
      <div className="grid gap-3 rounded-lg border bg-card p-4 sm:grid-cols-2">
        <div className="space-y-1.5">
          <Label htmlFor="route-rep">Торговый представитель</Label>
          <UserSelect
            id="route-rep"
            value={salesRepId}
            onChange={setSalesRepId}
            options={repOptions}
            placeholder="Выберите ТП"
            loading={reps.isLoading}
          />
        </div>
        <div className="space-y-1.5">
          <Label htmlFor="route-date">Дата</Label>
          <DatePicker id="route-date" value={date} onChange={setDate} placeholder="Выберите дату" />
        </div>
      </div>

      {!salesRepId ? (
        <EmptyState
          icon={RouteIcon}
          title="Выберите ТП и дату"
          hint="Маршрут строится на конкретного представителя и день."
        />
      ) : routesQuery.isLoading ? (
        <TableSkeleton rows={5} cols={1} />
      ) : routesQuery.isError ? (
        <ErrorState error={routesQuery.error} onRetry={() => routesQuery.refetch()} />
      ) : (
        <>
          {/* Тулбар маршрута */}
          <div className="flex flex-wrap items-center gap-2">
            <Button
              variant="outline"
              size="sm"
              onClick={() => setAddOpen(true)}
              disabled={busy || repPointsQuery.isLoading}
            >
              <MapPinPlus />
              Добавить точки
            </Button>
            {!existingRoute && prevRoute && (
              <Button
                variant="outline"
                size="sm"
                onClick={handleCopy}
                disabled={busy || prevRouteQuery.isFetching}
              >
                <Copy />
                Копировать с прошлого дня
              </Button>
            )}
            <Button
              size="sm"
              onClick={handleSave}
              disabled={busy || staleCount > 0}
              className="ml-auto"
              loading={busy}
            >
              <Save />
              Сохранить маршрут
            </Button>
          </div>

          {/* Состав содержит точки, потерявшие закрепление за ТП (W17, ADR D65). */}
          {staleCount > 0 && (
            <div
              className="flex items-start gap-3 rounded-lg border border-destructive/40 bg-destructive/10 p-4 text-destructive"
              role="alert"
            >
              <AlertTriangle className="mt-0.5 size-5 shrink-0" aria-hidden="true" />
              <div className="space-y-0.5">
                <p className="text-sm font-semibold">Состав маршрута устарел</p>
                <p className="text-sm">
                  {pluralPoints(staleCount)} в маршруте больше не закреплены за этим ТП. Уберите их
                  из состава — иначе сохранение будет отклонено.
                </p>
              </div>
            </div>
          )}

          {!existingRoute && (
            <p className="flex items-center gap-1.5 text-sm text-muted-foreground">
              <CalendarDays className="size-4" aria-hidden="true" />
              Маршрут на эту дату ещё не построен — добавьте точки территории и сохраните
              {prevRoute ? ' или скопируйте состав с прошлого дня' : ''}.
            </p>
          )}

          {/* Список точек маршрута (drag) */}
          {items.length === 0 ? (
            <EmptyState
              icon={MapPinPlus}
              title="В маршруте нет точек"
              hint="Добавьте точки территории и расставьте их в порядке обхода."
              action={
                <Button onClick={() => setAddOpen(true)} disabled={repPointsQuery.isLoading}>
                  <MapPinPlus />
                  Добавить точки
                </Button>
              }
            />
          ) : (
            <DndContext
              sensors={sensors}
              collisionDetection={closestCenter}
              onDragEnd={handleDragEnd}
            >
              <SortableContext items={order} strategy={verticalListSortingStrategy}>
                <ul className="space-y-2">
                  {items.map((item, index) => (
                    <SortableRouteItem
                      key={item.id}
                      item={item}
                      index={index}
                      total={items.length}
                      disabled={busy}
                      onMoveUp={() => move(index, -1)}
                      onMoveDown={() => move(index, 1)}
                      onRemove={() => setOrder((prev) => prev.filter((id) => id !== item.id))}
                    />
                  ))}
                </ul>
              </SortableContext>
            </DndContext>
          )}
        </>
      )}

      {/* Диалог добавления точек территории */}
      <ResponsiveDialog
        open={addOpen}
        onOpenChange={setAddOpen}
        title="Добавить точки в маршрут"
        description="Активные точки, закреплённые за выбранным ТП."
        footer={
          <Button type="button" onClick={() => setAddOpen(false)}>
            Готово
          </Button>
        }
      >
        {repPointsQuery.isLoading ? (
          <TableSkeleton rows={5} cols={1} />
        ) : availableToAdd.length === 0 ? (
          <p className="py-6 text-center text-sm text-muted-foreground">
            {repPoints.length === 0
              ? 'За этим ТП не закреплено ни одной точки — закрепите точки в разделе «Точки».'
              : 'Все доступные точки уже в маршруте.'}
          </p>
        ) : (
          <ul className="max-h-[50vh] space-y-2 overflow-y-auto">
            {availableToAdd.map((p) => (
              <li key={p.id}>
                <button
                  type="button"
                  onClick={() => addPoint(p.id)}
                  className="flex min-h-[44px] w-full items-center justify-between gap-2 rounded-lg border bg-card p-3 text-left hover:bg-secondary"
                >
                  <span className="min-w-0">
                    <span className="block truncate text-sm font-medium">{p.name}</span>
                    {p.address && (
                      <span className="block truncate text-xs text-muted-foreground">{p.address}</span>
                    )}
                  </span>
                  <MapPinPlus className="size-4 shrink-0 text-muted-foreground" aria-hidden="true" />
                </button>
              </li>
            ))}
          </ul>
        )}
      </ResponsiveDialog>
    </div>
  );
}
