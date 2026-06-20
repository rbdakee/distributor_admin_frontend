import { http } from './http';
import { ROUTES, routeById, routeCopy } from './endpoints';
import type { ListParams, Paginated } from './types';

/* ─────────────────────────── Доменные типы A10 (маршруты) ───────────────────────────
 * Источник: endpoints_admin.md §4 (routes get/post/patch/copy). В openapi-admin.json
 * схемы маршрута пока НЕТ — типизация ТОЛЕРАНТНАЯ ([k:string]: unknown), завязки
 * минимальны: salesRepId, date, pointIds (порядок = рекомендация).
 */

/**
 * Точка в составе маршрута. Контракт ответа (route.ts): `{ pointId, order }` —
 * id точки лежит в `pointId` (НЕ `id`), порядок обхода — в `order`. Имя/адрес бэкенд
 * в составе маршрута не отдаёт (резолвятся по справочнику точек территории) — опциональны.
 */
export interface RoutePoint {
  /** Id точки (бэкенд: `pointId`, НЕ `id`). */
  pointId: string;
  /** Порядковый номер обхода (1..N). */
  order?: number;
  name?: string;
  address?: string | null;
  region?: string | null;
  [k: string]: unknown;
}

/**
 * Маршрут ТП на дату. Состав приходит в `points: {pointId, order}[]` (упорядочен по
 * `order`). Историческое поле `pointIds[]` бэкенд в ответе НЕ шлёт — оставлено
 * опциональным для толерантности; для чтения состава используйте `routePointIds()`.
 */
export interface Route {
  id: string;
  salesRepId: string;
  /** Дата маршрута (YYYY-MM-DD). */
  date: string;
  /** Развёрнутые точки маршрута `{pointId, order}` (источник состава). */
  points?: RoutePoint[];
  /** Историческое поле — в ответе бэкенда отсутствует (см. K1 аудита). */
  pointIds?: string[];
  createdAt?: string;
  updatedAt?: string;
  [k: string]: unknown;
}

/**
 * Упорядоченный список id точек маршрута. Берёт `points` (сортирует по `order`,
 * читает `pointId`); как фолбэк — историческое `pointIds[]`, если вдруг придёт.
 */
export function routePointIds(route: Route | undefined | null): string[] {
  if (!route) return [];
  if (route.points?.length) {
    return [...route.points]
      .sort((a, b) => (a.order ?? 0) - (b.order ?? 0))
      .map((p) => p.pointId)
      .filter((id): id is string => Boolean(id));
  }
  return route.pointIds ?? [];
}

/** Параметры GET /routes — маршруты на дату конкретного ТП. */
export interface RoutesListParams extends ListParams {
  date?: string;
  salesRepId?: string;
}

/** Тело POST /routes — построить маршрут (порядок pointIds = рекомендация). */
export interface CreateRouteDto {
  salesRepId: string;
  date: string;
  pointIds: string[];
}

/** Тело PATCH /routes/:id — изменить состав/порядок. */
export interface UpdateRouteDto {
  pointIds: string[];
  [k: string]: unknown;
}

/**
 * API-слой раздела «Маршруты» (A10). Имена методов (list/create/update/copy) стабильны.
 */
export const routesApi = {
  list: (params?: RoutesListParams) =>
    http.get<Paginated<Route>>(ROUTES, { params }).then((r) => r.data),
  create: (dto: CreateRouteDto) => http.post<Route>(ROUTES, dto).then((r) => r.data),
  update: (id: string, dto: UpdateRouteDto) =>
    http.patch<Route>(routeById(id), dto).then((r) => r.data),
  /** Копировать маршрут с прошлого дня. */
  copy: (id: string, dto?: unknown) =>
    http.post<Route>(routeCopy(id), dto).then((r) => r.data),
};
