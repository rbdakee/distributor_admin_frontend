import { useMemo, useState } from 'react';
import { Loader2, MapPin, Route } from 'lucide-react';
import { Label } from '@/components/ui/label';
import { Input } from '@/components/ui/input';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { ErrorState } from '@/components/feedback/ErrorState';
import { EmptyState } from '@/components/feedback/EmptyState';
import { PointsMap } from '@/components/map/PointsMap';
import { TrackMap } from '@/components/map/TrackMap';
import type { PointStatus } from '@/api/types';
import type { MapParams, ShiftsListParams } from '@/api/visits.api';
import { POINT_STATUSES, pointStatusLabel } from '@/features/points/lib';
import { useMapPoints, useShifts, useShiftTrack } from './queries';
import { formatDuration } from './lib';

const ALL = '__all__';

import { refLabel } from '@/lib/ref';
import type { SalesRepRef } from '@/api/visits.api';

/** Селект ТП из списка смен (имя ТП встроено). */
function repOptionsFromShifts(shifts: Array<{ salesRep: SalesRepRef | null }> | undefined) {
  if (!shifts) return [] as Array<{ id: string; label: string }>;
  const map = new Map<string, string>();
  for (const s of shifts) {
    if (s.salesRep && !map.has(s.salesRep.id)) map.set(s.salesRep.id, refLabel(s.salesRep));
  }
  return [...map].map(([id, label]) => ({ id, label }));
}

/** A6 — Карта точек + (вкладка) трек смены. Фильтры дата/ТП/регион/статус над картой. */
export function MapPage() {
  /* ─── Фильтры карты ─── */
  const [date, setDate] = useState('');
  const [salesRepId, setSalesRepId] = useState<string | undefined>(undefined);
  const [region, setRegion] = useState('');
  const [status, setStatus] = useState<PointStatus | undefined>(undefined);

  const mapParams: MapParams = useMemo(() => {
    const p: MapParams = {};
    if (date) p.date = date;
    if (salesRepId) p.salesRepId = salesRepId;
    if (region.trim()) p.region = region.trim();
    if (status) p.status = status;
    return p;
  }, [date, salesRepId, region, status]);

  const { data, isLoading, isError, error, refetch, isFetching } = useMapPoints(mapParams);

  // Смены — для селекта ТП (фильтр) и выбора трека.
  const shiftsParams: ShiftsListParams = useMemo(
    () => ({ limit: 50, ...(date ? { date } : {}) }),
    [date],
  );
  const shiftsQuery = useShifts(shiftsParams);
  const repOptions = useMemo(
    () => repOptionsFromShifts(shiftsQuery.data?.data),
    [shiftsQuery.data],
  );

  const [trackShiftId, setTrackShiftId] = useState<string | undefined>(undefined);
  const trackQuery = useShiftTrack(trackShiftId);

  const shiftItems = shiftsQuery.data?.data ?? [];

  const filterControls = (
    <div className="flex flex-wrap items-end gap-2">
      <div className="space-y-1.5 md:w-40">
        <Label htmlFor="flt-date">Дата</Label>
        <Input id="flt-date" type="date" value={date} onChange={(e) => setDate(e.target.value)} />
      </div>

      <div className="space-y-1.5 md:w-48">
        <Label htmlFor="flt-rep">ТП</Label>
        <Select
          value={salesRepId ?? ALL}
          onValueChange={(v) => setSalesRepId(v === ALL ? undefined : v)}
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

      <div className="space-y-1.5 md:w-40">
        <Label htmlFor="flt-region">Регион</Label>
        <Input
          id="flt-region"
          value={region}
          onChange={(e) => setRegion(e.target.value)}
          placeholder="Регион"
        />
      </div>

      <div className="space-y-1.5 md:w-44">
        <Label htmlFor="flt-status">Статус точки</Label>
        <Select
          value={status ?? ALL}
          onValueChange={(v) => setStatus(v === ALL ? undefined : (v as PointStatus))}
        >
          <SelectTrigger id="flt-status">
            <SelectValue placeholder="Статус" />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value={ALL}>Все статусы</SelectItem>
            {POINT_STATUSES.map((s) => (
              <SelectItem key={s} value={s}>
                {pointStatusLabel(s)}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      </div>
    </div>
  );

  return (
    <div className="space-y-4">
      <h1 className="text-xl font-semibold sm:text-2xl">Карта</h1>

      <Tabs defaultValue="points" className="space-y-2">
        <TabsList>
          <TabsTrigger value="points">
            <MapPin className="mr-1.5 size-4" aria-hidden="true" />
            Точки
          </TabsTrigger>
          <TabsTrigger value="track">
            <Route className="mr-1.5 size-4" aria-hidden="true" />
            Трек смены
          </TabsTrigger>
        </TabsList>

        {/* ─── Карта точек ─── */}
        <TabsContent value="points" className="space-y-4">
          {filterControls}

          {isError ? (
            <ErrorState error={error} onRetry={() => refetch()} />
          ) : (
            <div aria-busy={isLoading || isFetching} className="relative">
              {isLoading && (
                <div className="absolute inset-0 z-[1100] flex items-center justify-center rounded-lg bg-background/60">
                  <Loader2 className="size-6 animate-spin text-muted-foreground" />
                </div>
              )}
              <PointsMap
                points={data?.points ?? []}
                visitMarkers={data?.visitMarkers ?? []}
                className="h-[70vh] min-h-[420px]"
              />
            </div>
          )}
        </TabsContent>

        {/* ─── Трек смены ─── */}
        <TabsContent value="track" className="space-y-4">
          <div className="space-y-1.5 md:w-72">
            <Label htmlFor="flt-shift">Смена</Label>
            <Select
              value={trackShiftId ?? ALL}
              onValueChange={(v) => setTrackShiftId(v === ALL ? undefined : v)}
              disabled={shiftsQuery.isLoading}
            >
              <SelectTrigger id="flt-shift">
                <SelectValue
                  placeholder={shiftsQuery.isLoading ? 'Загрузка…' : 'Выберите смену'}
                />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value={ALL}>Не выбрано</SelectItem>
                {shiftItems.map((s) => (
                  <SelectItem key={s.id} value={s.id}>
                    {refLabel(s.salesRep)} · {s.status === 'active' ? 'активна' : 'закрыта'}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>

          {!trackShiftId ? (
            <EmptyState
              icon={Route}
              title="Выберите смену"
              hint="Чтобы увидеть геотрек, выберите смену из списка."
            />
          ) : trackQuery.isLoading ? (
            <div className="flex h-[480px] items-center justify-center rounded-lg border bg-muted">
              <Loader2 className="size-6 animate-spin text-muted-foreground" />
            </div>
          ) : trackQuery.isError ? (
            <ErrorState error={trackQuery.error} onRetry={() => trackQuery.refetch()} />
          ) : (
            <>
              <TrackMap track={trackQuery.data?.points ?? []} className="h-[480px]" />
              <p className="text-sm text-muted-foreground">
                Точек трека: {trackQuery.data?.points.length ?? 0}
                {trackQuery.data && trackQuery.data.points.length > 0 && (
                  <>
                    {' · длительность ходьбы ≈ '}
                    {formatDuration(estimateTrackDurationSec(trackQuery.data.points))}
                  </>
                )}
              </p>
            </>
          )}
        </TabsContent>
      </Tabs>
    </div>
  );
}

/** Грубая оценка продолжительности трека по меткам времени (первая→последняя). */
function estimateTrackDurationSec(points: Array<{ at: string }>): number {
  if (points.length < 2) return 0;
  const first = new Date(points[0].at).getTime();
  const last = new Date(points[points.length - 1].at).getTime();
  if (Number.isNaN(first) || Number.isNaN(last)) return 0;
  return Math.max(0, Math.round((last - first) / 1000));
}
