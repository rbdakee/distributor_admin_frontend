import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  pointsApi,
  type CreatePointDto,
  type Point,
  type PointLimitDto,
  type PointsListParams,
  type UpdatePointDto,
} from '@/api/points.api';
import {
  routesApi,
  type CreateRouteDto,
  type Route,
  type RoutesListParams,
  type UpdateRouteDto,
} from '@/api/routes.api';
import { usersApi, ROLE_IDS, type User } from '@/api/users.api';
import { checklistsApi } from '@/api/checklists.api';
import type { ListParams, Paginated } from '@/api/types';
import { documentKeys } from '@/features/documents/queries';

/* ─────────────────────────── Ключи запросов ─────────────────────────── */

export const pointsKeys = {
  all: ['points'] as const,
  lists: () => [...pointsKeys.all, 'list'] as const,
  list: (params: PointsListParams) => [...pointsKeys.lists(), params] as const,
  details: () => [...pointsKeys.all, 'detail'] as const,
  detail: (id: string) => [...pointsKeys.details(), id] as const,
};

export const routesKeys = {
  all: ['routes'] as const,
  lists: () => [...routesKeys.all, 'list'] as const,
  list: (params: RoutesListParams) => [...routesKeys.lists(), params] as const,
};

/* ─────────────────────────── Точки: чтение ─────────────────────────── */

/** A7 — список точек (пагинация {data,hasNextPage}; фильтры в params). */
export function usePoints(params: PointsListParams) {
  return useQuery<Paginated<Point>>({
    queryKey: pointsKeys.list(params),
    queryFn: () => pointsApi.list(params),
    placeholderData: (prev) => prev,
  });
}

/** A8 — карточка точки. */
export function usePoint(id: string | undefined) {
  return useQuery<Point>({
    queryKey: pointsKeys.detail(id ?? ''),
    queryFn: () => pointsApi.get(id as string),
    enabled: Boolean(id),
  });
}

/**
 * Свежая карточка точки для диалога лимитов (Wave 20 §0).
 *
 * `PATCH /points/:id/limit` — одна ручка на ОБА лимита, и `creditLimitMinor` в ней
 * обязателен всегда. Значит форма изменения лимита просрочки обязана отправить актуальный
 * кредитный лимит; предзаполнение из строки ленты A20 (или из карточки, залежавшейся
 * в кэше) рискует затереть живой лимит устаревшим числом. Поэтому здесь `staleTime: 0`
 * и рефетч на каждое открытие — в отличие от `usePoint` (30 с из query-client).
 */
export function usePointFresh(id: string | undefined, enabled: boolean) {
  return useQuery<Point>({
    queryKey: pointsKeys.detail(id ?? ''),
    queryFn: () => pointsApi.get(id as string),
    enabled: Boolean(id) && enabled,
    staleTime: 0,
    refetchOnMount: 'always',
  });
}

/* ─────────────────────── Справочники для селектов ─────────────────────── */

/** Лёгкий список ТП (sales_rep) — для селекта salesRepId. */
export function useSalesRepsLookup(enabled = true) {
  const params: ListParams = { roleId: ROLE_IDS.sales_rep, limit: 100 };
  return useQuery<Paginated<User>>({
    queryKey: ['users', 'list', params] as const,
    queryFn: () => usersApi.list(params),
    enabled,
    staleTime: 60_000,
  });
}

/** Лёгкий список супервайзеров — для селекта supervisorId. */
export function useSupervisorsLookup(enabled = true) {
  const params: ListParams = { roleId: ROLE_IDS.supervisor, limit: 100 };
  return useQuery<Paginated<User>>({
    queryKey: ['users', 'list', params] as const,
    queryFn: () => usersApi.list(params),
    enabled,
    staleTime: 60_000,
  });
}

/** Потолок догрузки справочника точек ТП (бэк капает limit на 100 — common §3.2). */
const REP_POINTS_MAX_PAGES = 10;

/**
 * Все точки, закреплённые за ТП — справочник билдера маршрута (A10).
 *
 * Без фильтра `status`: гард W17 (`ROUTE_POINT_OUT_OF_SCOPE`, D65) проверяет ТОЛЬКО
 * закрепление точки за ТП, а не её жизненный цикл, поэтому приостановленная, но
 * закреплённая точка для маршрута легальна — фильтровать `active` нужно на клиенте
 * и только в списке добавления. Страницы догружаются: с одной страницей (limit 100)
 * точки за первой сотней выглядели бы «чужими» и не попадали бы в маршрут.
 */
export function useRepPoints(salesRepId: string | undefined, enabled = true) {
  return useQuery<Point[]>({
    queryKey: [...pointsKeys.lists(), 'byRep', salesRepId ?? ''] as const,
    queryFn: async () => {
      const acc: Point[] = [];
      for (let page = 1; page <= REP_POINTS_MAX_PAGES; page += 1) {
        const res = await pointsApi.list({ salesRepId, page, limit: 100 });
        acc.push(...(res.data ?? []));
        if (!res.hasNextPage) break;
      }
      return acc;
    },
    enabled: Boolean(enabled && salesRepId),
    staleTime: 60_000,
  });
}

/** Лёгкий список чек-листов — для селекта checklistId (read-only A27). */
export function useChecklistsLookup(enabled = true) {
  const params: ListParams = { limit: 100 };
  return useQuery<Paginated<unknown>>({
    queryKey: ['checklists', 'lookup', params] as const,
    queryFn: () => checklistsApi.list(params),
    enabled,
    staleTime: 60_000,
  });
}

/* ─────────────────────────── Точки: мутации ─────────────────────────── */

/** Инвалидация всех списков + (опц.) карточки конкретной точки. */
function useInvalidatePoints() {
  const qc = useQueryClient();
  return (id?: string) => {
    void qc.invalidateQueries({ queryKey: pointsKeys.lists() });
    if (id) void qc.invalidateQueries({ queryKey: pointsKeys.detail(id) });
  };
}

export function useCreatePoint() {
  const invalidate = useInvalidatePoints();
  return useMutation<Point, unknown, CreatePointDto>({
    mutationFn: (dto) => pointsApi.create(dto),
    onSuccess: () => invalidate(),
  });
}

export function useUpdatePoint() {
  const invalidate = useInvalidatePoints();
  return useMutation<Point, unknown, { id: string; dto: UpdatePointDto }>({
    mutationFn: ({ id, dto }) => pointsApi.update(id, dto),
    onSuccess: (_data, { id }) => invalidate(id),
  });
}

/**
 * A8/A9 — действия жизненного цикла точки.
 * Один хук на семейство (activate/suspend/archive/block/unblock/limit), типобезопасно
 * через дискриминированный union. Каждое успешное действие инвалидирует точку и списки.
 */
type LifecycleVars =
  | { id: string; action: 'activate' }
  | { id: string; action: 'suspend'; reason?: string }
  | { id: string; action: 'archive'; reason?: string }
  | { id: string; action: 'block'; reason: string }
  | { id: string; action: 'unblock'; reason: string }
  // K7: домен требует непустой reason у установки лимита — делаем обязательным.
  // `overdueLimitMinor` (Wave 20): `null` — сброс на лимит компании, строка — свой лимит точки.
  | {
      id: string;
      action: 'limit';
      creditLimitMinor: string;
      overdueLimitMinor: string | null;
      reason: string;
    };

export function usePointLifecycle() {
  const invalidate = useInvalidatePoints();
  return useMutation<Point, unknown, LifecycleVars>({
    mutationFn: (vars) => {
      switch (vars.action) {
        case 'activate':
          return pointsApi.activate(vars.id);
        case 'suspend':
          return pointsApi.suspend(vars.id, vars.reason ? { reason: vars.reason } : undefined);
        case 'archive':
          return pointsApi.archive(vars.id, vars.reason ? { reason: vars.reason } : undefined);
        case 'block':
          return pointsApi.block(vars.id, { reason: vars.reason });
        case 'unblock':
          return pointsApi.unblock(vars.id, { reason: vars.reason });
        case 'limit': {
          // K7: reason обязателен и непуст (UI блокирует пустой ввод) — шлём как есть.
          const dto: PointLimitDto = {
            creditLimitMinor: vars.creditLimitMinor,
            overdueLimitMinor: vars.overdueLimitMinor,
            reason: vars.reason,
          };
          return pointsApi.limit(vars.id, dto);
        }
      }
    },
    onSuccess: (_data, vars) => invalidate(vars.id),
  });
}

/**
 * A8/A33 — отказ по заявке с поля (Wave 27, D91). ТОЛЬКО admin, `reason` обязателен.
 *
 * Отдельно от `usePointLifecycle` намеренно: у остальных действий семейства нет каскада
 * по чужим сущностям, а это одной транзакцией отклоняет ВСЕ открытые заказы точки —
 * поэтому инвалидируем ещё и документы, иначе лента заказов покажет их «Новыми».
 */
export function useRejectPoint() {
  const qc = useQueryClient();
  const invalidate = useInvalidatePoints();
  return useMutation<Point, unknown, { id: string; reason: string }>({
    mutationFn: ({ id, reason }) => pointsApi.reject(id, { reason }),
    onSuccess: (_data, { id }) => {
      invalidate(id);
      void qc.invalidateQueries({ queryKey: documentKeys.all });
    },
  });
}

/* ─────────────────────────── Маршруты (A10) ─────────────────────────── */

/** Маршруты на дату для ТП. Активен только при заданных salesRepId+date. */
export function useRoutes(params: RoutesListParams, enabled: boolean) {
  return useQuery<Paginated<Route>>({
    queryKey: routesKeys.list(params),
    queryFn: () => routesApi.list(params),
    enabled,
  });
}

function useInvalidateRoutes() {
  const qc = useQueryClient();
  return () => qc.invalidateQueries({ queryKey: routesKeys.all });
}

export function useCreateRoute() {
  const invalidate = useInvalidateRoutes();
  return useMutation<Route, unknown, CreateRouteDto>({
    mutationFn: (dto) => routesApi.create(dto),
    onSuccess: () => invalidate(),
  });
}

export function useUpdateRoute() {
  const invalidate = useInvalidateRoutes();
  return useMutation<Route, unknown, { id: string; dto: UpdateRouteDto }>({
    mutationFn: ({ id, dto }) => routesApi.update(id, dto),
    onSuccess: () => invalidate(),
  });
}

export function useCopyRoute() {
  const invalidate = useInvalidateRoutes();
  return useMutation<Route, unknown, { id: string }>({
    mutationFn: ({ id }) => routesApi.copy(id),
    onSuccess: () => invalidate(),
  });
}
