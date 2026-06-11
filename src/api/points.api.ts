import { http } from './http';
import {
  POINTS,
  pointById,
  pointActivate,
  pointSuspend,
  pointArchive,
  pointBlock,
  pointUnblock,
  pointLimit,
} from './endpoints';
import type { ListParams, Paginated } from './types';

/**
 * Тонкий API-слой раздела «Точки» (A7–A9, A20).
 * Детальные DTO определят фич-сессии — здесь каркас вызовов (unknown-телá).
 */
export const pointsApi = {
  list: (params?: ListParams) =>
    http.get<Paginated<unknown>>(POINTS, { params }).then((r) => r.data),
  get: (id: string) => http.get<unknown>(pointById(id)).then((r) => r.data),
  create: (dto: unknown) => http.post<unknown>(POINTS, dto).then((r) => r.data),
  update: (id: string, dto: unknown) =>
    http.patch<unknown>(pointById(id), dto).then((r) => r.data),
  activate: (id: string) => http.post<unknown>(pointActivate(id)).then((r) => r.data),
  suspend: (id: string, dto?: unknown) =>
    http.post<unknown>(pointSuspend(id), dto).then((r) => r.data),
  archive: (id: string, dto?: unknown) =>
    http.post<unknown>(pointArchive(id), dto).then((r) => r.data),
  block: (id: string, dto?: unknown) =>
    http.post<unknown>(pointBlock(id), dto).then((r) => r.data),
  unblock: (id: string, dto?: unknown) =>
    http.post<unknown>(pointUnblock(id), dto).then((r) => r.data),
  limit: (id: string, dto?: unknown) =>
    http.post<unknown>(pointLimit(id), dto).then((r) => r.data),
};
