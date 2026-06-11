import { http } from './http';
import { ROUTES, routeById, routeCopy } from './endpoints';
import type { ListParams, Paginated } from './types';

/* ─────────────────────────── Доменные типы A10 (маршруты) ───────────────────────────
 * Источник: endpoints_admin.md §4 (routes get/post/patch/copy). В openapi-admin.json
 * схемы маршрута пока НЕТ — типизация ТОЛЕРАНТНАЯ ([k:string]: unknown), завязки
 * минимальны: salesRepId, date, pointIds (порядок = рекомендация).
 */

/** Точка в составе маршрута (если бэкенд развернёт pointIds в объекты). */
export interface RoutePoint {
  id: string;
  name?: string;
  address?: string | null;
  region?: string | null;
  [k: string]: unknown;
}

/**
 * Маршрут ТП на дату. `pointIds` — упорядоченный набор точек (порядок = рекомендация
 * обхода). Часть полей опциональна: бэкенд может вернуть только id/salesRepId/date/
 * pointIds, либо дополнительно развёрнутые `points[]`.
 */
export interface Route {
  id: string;
  salesRepId: string;
  /** Дата маршрута (YYYY-MM-DD). */
  date: string;
  /** Упорядоченный список id точек. */
  pointIds: string[];
  /** Опционально — развёрнутые точки маршрута. */
  points?: RoutePoint[];
  createdAt?: string;
  updatedAt?: string;
  [k: string]: unknown;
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
