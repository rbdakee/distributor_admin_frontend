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
import { CalendarDays, Copy, MapPinPlus, Route as RouteIcon, Save } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Label } from '@/components/ui/label';
import { DatePicker } from '@/components/form/DatePicker';
import { ResponsiveDialog } from '@/components/adaptive/ResponsiveDialog';
import { EmptyState } from '@/components/feedback/EmptyState';
import { ErrorState } from '@/components/feedback/ErrorState';
import { TableSkeleton } from '@/components/feedback/TableSkeleton';
import { getRole } from '@/lib/scope';
import { toastApiError } from '@/lib/errors';
import { useAuthStore } from '@/features/auth/store';
import { pointsApi, type Point } from '@/api/points.api';
import { routePointIds } from '@/api/routes.api';
import { useQuery } from '@tanstack/react-query';
import {
  useRoutes,
  useCreateRoute,
  useUpdateRoute,
  useCopyRoute,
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

  // Точки территории выбранного ТП (для добавления в маршрут).
  const territoryQuery = useQuery({
    queryKey: ['points', 'territory', salesRepId] as const,
    queryFn: () => pointsApi.list({ salesRepId, status: 'active', limit: 100 }),
    enabled: Boolean(allowed && salesRepId),
    staleTime: 60_000,
  });

  const createMut = useCreateRoute();
  const updateMut = useUpdateRoute();
  const copyMut = useCopyRoute();

  // Существующий маршрут на дату (первый из списка).
  const existingRoute = routesQuery.data?.data?.[0];
  const territoryPoints = useMemo(
    () => (territoryQuery.data?.data ?? []) as Point[],
    [territoryQuery.data],
  );
  const pointById = useMemo(() => {
    const map = new Map<string, Point>();
    for (const p of territoryPoints) map.set(p.id, p);
    // Маршрут содержит точки как {pointId, order} — id берём из pointId.
    for (const rp of existingRoute?.points ?? []) {
      if (!map.has(rp.pointId)) {
        map.set(rp.pointId, { id: rp.pointId, name: rp.name ?? rp.pointId, address: rp.address, pointStatus: 'active', salesBlocked: false } as Point);
      }
    }
    return map;
  }, [territoryPoints, existingRoute]);

  // Синхронизируем порядок из загруженного маршрута (points → pointId, упорядоченные по order).
  useEffect(() => {
    if (!queryEnabled) {
      setOrder([]);
      return;
    }
    if (routesQuery.isSuccess) {
      setOrder(routePointIds(existingRoute));
    }
  }, [routesQuery.isSuccess, existingRoute, queryEnabled]);

  const sensors = useSensors(
    useSensor(PointerSensor, { activationConstraint: { distance: 6 } }),
    useSensor(TouchSensor, { activationConstraint: { delay: 200, tolerance: 6 } }),
    useSensor(KeyboardSensor, { coordinateGetter: sortableKeyboardCoordinates }),
  );

  const items: RouteItemData[] = useMemo(
    () =>
      order.map((id) => {
        const p = pointById.get(id);
        return { id, name: p?.name ?? id, address: p?.address ?? undefined };
      }),
    [order, pointById],
  );

  /** Точки территории, ещё не добавленные в маршрут. */
  const availableToAdd = useMemo(
    () => territoryPoints.filter((p) => !order.includes(p.id)),
    [territoryPoints, order],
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

  async function handleSave() {
    if (!salesRepId || !isoDate) return;
    try {
      if (existingRoute) {
        await updateMut.mutateAsync({ id: existingRoute.id, dto: { pointIds: order } });
      } else {
        await createMut.mutateAsync({ salesRepId, date: isoDate, pointIds: order });
      }
      toast.success('Маршрут сохранён');
      void routesQuery.refetch();
    } catch (err) {
      toastApiError(err);
    }
  }

  async function handleCopy() {
    if (!existingRoute) return;
    try {
      await copyMut.mutateAsync({ id: existingRoute.id });
      toast.success('Маршрут скопирован');
      void routesQuery.refetch();
    } catch (err) {
      toastApiError(err);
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
              disabled={busy || territoryQuery.isLoading}
            >
              <MapPinPlus />
              Добавить точки
            </Button>
            {existingRoute && (
              <Button variant="outline" size="sm" onClick={handleCopy} disabled={busy}>
                <Copy />
                Копировать с прошлого дня
              </Button>
            )}
            <Button size="sm" onClick={handleSave} disabled={busy} className="ml-auto" loading={busy}>
              <Save />
              Сохранить маршрут
            </Button>
          </div>

          {!existingRoute && (
            <p className="flex items-center gap-1.5 text-sm text-muted-foreground">
              <CalendarDays className="size-4" aria-hidden="true" />
              Маршрут на эту дату ещё не построен — добавьте точки территории и сохраните.
            </p>
          )}

          {/* Список точек маршрута (drag) */}
          {items.length === 0 ? (
            <EmptyState
              icon={MapPinPlus}
              title="В маршруте нет точек"
              hint="Добавьте точки территории и расставьте их в порядке обхода."
              action={
                <Button onClick={() => setAddOpen(true)} disabled={territoryQuery.isLoading}>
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
        description="Точки активной территории выбранного ТП."
        footer={
          <Button type="button" onClick={() => setAddOpen(false)}>
            Готово
          </Button>
        }
      >
        {territoryQuery.isLoading ? (
          <TableSkeleton rows={5} cols={1} />
        ) : availableToAdd.length === 0 ? (
          <p className="py-6 text-center text-sm text-muted-foreground">
            Все доступные точки уже в маршруте.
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
