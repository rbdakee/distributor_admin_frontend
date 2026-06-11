import { http } from './http';
import { EMPLOYEES, employeeById } from './endpoints';
import type { ListParams, Paginated, PointStatus, TrainingStatus, UserStatus } from './types';

/* ─────────────────────────── Доменные типы A11–A12 ───────────────────────────
 * Источник форм — endpoints_admin.md §5 (список + карточка: закрепления, статистика,
 * обучение, текущий товар/наличные). Полевые эндпоинты Wave 3 (read-only, на MSW-моках).
 * Все *Minor — СТРОКИ в minor-units (тиыны/штуки), форматируем через '@/lib/money'.
 * Типизация толерантная — бэкенд может вернуть доп-поля (`[k:string]: unknown`).
 */

/** Блок обучения сотрудника (название + статус + балл). */
export interface TrainingBlock {
  name: string;
  status: TrainingStatus;
  /** Балл 0..100 или null (блок не пройден/не начат). */
  score: number | null;
  [k: string]: unknown;
}

/** Сводка обучения сотрудника. В списке — только `status`; в карточке — ещё `blocks`. */
export interface EmployeeTraining {
  status: TrainingStatus;
  blocks?: TrainingBlock[];
  [k: string]: unknown;
}

/** Статистика по сотруднику (визиты, фото, продажи, дебиторка). */
export interface EmployeeStats {
  /** План визитов (только карточка). */
  visitsPlanned?: number;
  visitsActual: number;
  withPhotoPct: number;
  /** Средняя длительность визита, сек (только карточка). */
  avgDurationSec?: number;
  salesMinor: string;
  /** Собрано (оплачено), minor (только карточка). */
  collectedMinor?: string;
  overdueMinor: string;
  [k: string]: unknown;
}

/** Закрепление точки за сотрудником (для карточки A12). */
export interface EmployeeAssignment {
  id: string;
  name: string;
  region: string;
  status: PointStatus;
  hasDebt: boolean;
  [k: string]: unknown;
}

/** Текущий товар у ТП (агрегат, карточка A12). */
export interface EmployeeCurrentVan {
  totalMinor: string;
  toReturnMinor: string;
  [k: string]: unknown;
}

/** Текущие наличные у ТП (агрегат, карточка A12). */
export interface EmployeeCurrentCash {
  cashMinor: string;
  toDepositMinor: string;
  [k: string]: unknown;
}

/** Элемент списка сотрудников (A11). */
export interface EmployeeListItem {
  id: string;
  fullName: string;
  status: UserStatus;
  supervisorName: string;
  pointsCount: number;
  stats: EmployeeStats;
  training: EmployeeTraining;
  [k: string]: unknown;
}

/** Полная карточка сотрудника (A12). */
export interface EmployeeCard {
  id: string;
  fullName: string;
  status: UserStatus;
  supervisorName: string;
  pointsCount: number;
  assignments: EmployeeAssignment[];
  stats: EmployeeStats;
  training: EmployeeTraining;
  currentVan: EmployeeCurrentVan;
  currentCash: EmployeeCurrentCash;
  [k: string]: unknown;
}

/** Параметры списка сотрудников: пагинация + фильтр по статусу (поиск — клиентский). */
export interface EmployeesListParams extends ListParams {
  status?: UserStatus;
}

/** Тонкий API-слой раздела «Сотрудники» (A11–A12). Имена методов (list/get) стабильны. */
export const employeesApi = {
  list: (params?: EmployeesListParams) =>
    http.get<Paginated<EmployeeListItem>>(EMPLOYEES, { params }).then((r) => r.data),
  get: (id: string) => http.get<EmployeeCard>(employeeById(id)).then((r) => r.data),
};
