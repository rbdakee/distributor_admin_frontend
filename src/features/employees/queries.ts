import { useQuery } from '@tanstack/react-query';
import {
  employeesApi,
  type EmployeeCard,
  type EmployeeListItem,
  type EmployeesListParams,
} from '@/api/employees.api';
import {
  trainingApi,
  type TrainingProgressItem,
  type TrainingProgressParams,
} from '@/api/training.api';
import type { Paginated } from '@/api/types';

/* ─────────────────────────── Ключи запросов ─────────────────────────── */

export const employeeKeys = {
  all: ['employees'] as const,
  lists: () => [...employeeKeys.all, 'list'] as const,
  list: (params: EmployeesListParams) => [...employeeKeys.lists(), params] as const,
  details: () => [...employeeKeys.all, 'detail'] as const,
  detail: (id: string) => [...employeeKeys.details(), id] as const,
};

export const trainingKeys = {
  all: ['training'] as const,
  progresses: () => [...trainingKeys.all, 'progress'] as const,
  progress: (params: TrainingProgressParams) => [...trainingKeys.progresses(), params] as const,
};

/* ─────────────────────────── Чтение ─────────────────────────── */

/** A11 — список сотрудников (пагинация {data,hasNextPage}, фильтр status — серверный). */
export function useEmployees(params: EmployeesListParams) {
  return useQuery<Paginated<EmployeeListItem>>({
    queryKey: employeeKeys.list(params),
    queryFn: () => employeesApi.list(params),
    placeholderData: (prev) => prev,
  });
}

/** A12 — полная карточка сотрудника. 404 EMPLOYEE_NOT_FOUND обрабатывает страница. */
export function useEmployee(id: string | undefined) {
  return useQuery<EmployeeCard>({
    queryKey: employeeKeys.detail(id ?? ''),
    queryFn: () => employeesApi.get(id as string),
    enabled: Boolean(id),
  });
}

/**
 * Прогресс обучения ТП (§11). Источник истины для блоков карточка уже несёт в
 * `training.blocks`, поэтому этот хук — на случай, если понадобится отдельный список
 * прогресса; в A12 он опционален.
 */
export function useTrainingProgress(params: TrainingProgressParams = {}, enabled = true) {
  return useQuery<Paginated<TrainingProgressItem>>({
    queryKey: trainingKeys.progress(params),
    queryFn: () => trainingApi.progress(params),
    enabled,
    placeholderData: (prev) => prev,
  });
}
