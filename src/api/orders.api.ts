import { http } from './http';
import {
  orderShip,
  orderAssignRep,
  orderUnassignRep,
  orderReject,
} from './endpoints';

/** Тонкий API-слой действий над заказами (A15). Детальные DTO — за фич-сессиями. */
export const ordersApi = {
  ship: (id: string, dto?: unknown) =>
    http.post<unknown>(orderShip(id), dto).then((r) => r.data),
  assignRep: (id: string, dto: unknown) =>
    http.post<unknown>(orderAssignRep(id), dto).then((r) => r.data),
  unassignRep: (id: string, dto?: unknown) =>
    http.post<unknown>(orderUnassignRep(id), dto).then((r) => r.data),
  reject: (id: string, dto?: unknown) =>
    http.post<unknown>(orderReject(id), dto).then((r) => r.data),
};
