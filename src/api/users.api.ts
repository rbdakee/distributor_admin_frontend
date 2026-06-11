import { http } from './http';
import {
  USERS,
  userById,
  userResetPassword,
  userDeactivate,
  userActivate,
  userAssignments,
} from './endpoints';
import type { ListParams, Paginated } from './types';

/** Тонкий API-слой раздела «Пользователи и роли» (A28). Детальные DTO — за фич-сессиями. */
export const usersApi = {
  list: (params?: ListParams) =>
    http.get<Paginated<unknown>>(USERS, { params }).then((r) => r.data),
  get: (id: string) => http.get<unknown>(userById(id)).then((r) => r.data),
  create: (dto: unknown) => http.post<unknown>(USERS, dto).then((r) => r.data),
  update: (id: string, dto: unknown) =>
    http.patch<unknown>(userById(id), dto).then((r) => r.data),
  resetPassword: (id: string, dto?: unknown) =>
    http.post<unknown>(userResetPassword(id), dto).then((r) => r.data),
  deactivate: (id: string, dto?: unknown) =>
    http.post<unknown>(userDeactivate(id), dto).then((r) => r.data),
  activate: (id: string, dto?: unknown) =>
    http.post<unknown>(userActivate(id), dto).then((r) => r.data),
  assignments: (id: string, dto?: unknown) =>
    http.put<unknown>(userAssignments(id), dto).then((r) => r.data),
};
