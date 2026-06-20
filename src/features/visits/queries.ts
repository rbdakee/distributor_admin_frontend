import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  visitsApi,
  photosApi,
  mapApi,
  shiftsApi,
  type VisitsListParams,
  type VisitListItem,
  type VisitDetail,
  type PhotosListParams,
  type PhotoFeedItem,
  type MapParams,
  type MapData,
  type ShiftsListParams,
  type ShiftListItem,
  type ShiftTrack,
  type UnflagDto,
} from '@/api/visits.api';
import type { Paginated } from '@/api/types';

/* ─────────────────────────── Ключи запросов ─────────────────────────── */

export const visitKeys = {
  all: ['visits'] as const,
  lists: () => [...visitKeys.all, 'list'] as const,
  list: (params: VisitsListParams) => [...visitKeys.lists(), params] as const,
  details: () => [...visitKeys.all, 'detail'] as const,
  detail: (id: string) => [...visitKeys.details(), id] as const,
};

export const photoKeys = {
  all: ['photos'] as const,
  lists: () => [...photoKeys.all, 'list'] as const,
  list: (params: PhotosListParams) => [...photoKeys.lists(), params] as const,
};

export const mapKeys = {
  all: ['map'] as const,
  points: (params: MapParams) => [...mapKeys.all, 'points', params] as const,
};

export const shiftKeys = {
  all: ['shifts'] as const,
  lists: () => [...shiftKeys.all, 'list'] as const,
  list: (params: ShiftsListParams) => [...shiftKeys.lists(), params] as const,
  tracks: () => [...shiftKeys.all, 'track'] as const,
  track: (id: string) => [...shiftKeys.tracks(), id] as const,
};

/* ─────────────────────────── Визиты (A3/A4) ─────────────────────────── */

/** A3 — лента визитов (пагинация {data,hasNextPage}). */
export function useVisits(params: VisitsListParams) {
  return useQuery<Paginated<VisitListItem>>({
    queryKey: visitKeys.list(params),
    queryFn: () => visitsApi.list(params),
    placeholderData: (prev) => prev,
  });
}

/** A4 — карточка визита (404 VISIT_NOT_FOUND отдаётся вызывающему). */
export function useVisit(id: string | undefined) {
  return useQuery<VisitDetail>({
    queryKey: visitKeys.detail(id ?? ''),
    queryFn: () => visitsApi.get(id as string),
    enabled: Boolean(id),
    retry: false,
  });
}

/** Инвалидация карточки визита + всех лент (после flag/unflag). */
function useInvalidateVisit() {
  const qc = useQueryClient();
  return (id: string) => {
    void qc.invalidateQueries({ queryKey: visitKeys.detail(id) });
    void qc.invalidateQueries({ queryKey: visitKeys.lists() });
  };
}

/** Пометить визит подозрительным (без reason). Бэкенд возвращает элемент ленты. */
export function useFlagVisit() {
  const invalidate = useInvalidateVisit();
  return useMutation<VisitListItem, unknown, { id: string }>({
    mutationFn: ({ id }) => visitsApi.flag(id),
    onSuccess: (_data, { id }) => invalidate(id),
  });
}

/** Снять пометку «подозрительный». reason ОБЯЗАТЕЛЕН (422 REASON_REQUIRED — у вызывающего). */
export function useUnflagVisit() {
  const invalidate = useInvalidateVisit();
  return useMutation<VisitListItem, unknown, { id: string; dto: UnflagDto }>({
    mutationFn: ({ id, dto }) => visitsApi.unflag(id, dto),
    onSuccess: (_data, { id }) => invalidate(id),
  });
}

/* ─────────────────────────── Фото-лента (A5) ─────────────────────────── */

/** A5 — плоская лента фото (пагинация). */
export function usePhotos(params: PhotosListParams) {
  return useQuery<Paginated<PhotoFeedItem>>({
    queryKey: photoKeys.list(params),
    queryFn: () => photosApi.list(params),
    placeholderData: (prev) => prev,
  });
}

/* ─────────────────────────── Карта (A6) ─────────────────────────── */

/** A6 — точки карты + координаты визитов (НЕ пагинирован). */
export function useMapPoints(params: MapParams) {
  return useQuery<MapData>({
    queryKey: mapKeys.points(params),
    queryFn: () => mapApi.points(params),
    placeholderData: (prev) => prev,
  });
}

/* ─────────────────────────── Смены и геотрек (A6 — трек) ─────────────────────────── */

/** A6 — список смен (для выбора смены под трек). */
export function useShifts(params: ShiftsListParams) {
  return useQuery<Paginated<ShiftListItem>>({
    queryKey: shiftKeys.list(params),
    queryFn: () => shiftsApi.list(params),
    placeholderData: (prev) => prev,
  });
}

/** A6 — геотрек выбранной смены. */
export function useShiftTrack(id: string | undefined) {
  return useQuery<ShiftTrack>({
    queryKey: shiftKeys.track(id ?? ''),
    queryFn: () => shiftsApi.track(id as string),
    enabled: Boolean(id),
  });
}
