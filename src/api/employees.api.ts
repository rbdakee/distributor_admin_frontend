import { http } from './http';
import { EMPLOYEES, employeeById } from './endpoints';
import type { ListParams, Paginated } from './types';

/** Тонкий API-слой раздела «Сотрудники» (A11–A12). Детальные DTO — за фич-сессиями. */
export const employeesApi = {
  list: (params?: ListParams) =>
    http.get<Paginated<unknown>>(EMPLOYEES, { params }).then((r) => r.data),
  get: (id: string) => http.get<unknown>(employeeById(id)).then((r) => r.data),
};
