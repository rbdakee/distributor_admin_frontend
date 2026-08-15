import { http } from './http';
import { EMPLOYEES, employeeById } from './endpoints';
import type { ListParams, Paginated, PointStatus, TrainingStatus, UserStatus } from './types';

/* ─────────────────────────── Доменные типы A11–A12 ───────────────────────────
 * Источник форм — endpoints_admin.md §5 (список + карточка: закрепления, статистика,
 * обучение). Полевые эндпоинты Wave 3 (read-only, на MSW-моках).
 * Все *Minor — СТРОКИ в minor-units (тиыны/штуки), форматируем через '@/lib/money'.
 * Типизация толерантная — бэкенд может вернуть доп-поля (`[k:string]: unknown`).
 *
 * ВАЖНО (BACKEND_RESPONSE §4): карточка НЕ вкладывает товар/наличные ТП. Их берут
 * из живых сверок `GET /admin/van-inventory/:repId` и `GET /admin/cash/:repId`
 * (employeeId == salesRepId == user.id; DRY — без дублирования учётной сверки).
 */

/**
 * Блок обучения сотрудника. Контракт `BlockOverlayDto` (endpoints_admin.md §5):
 * `{ id, code, title, status, score?, progress? }`. Поля `name` бэкенд НЕ шлёт —
 * название блока приходит в `title`, машинный код — в `code`, стабильный ключ — `id`.
 */
export interface TrainingBlock {
  /** Стабильный id блока — использовать как React-key. */
  id: string;
  /** Машинный код блока (`visit`, `order`, …). */
  code: string;
  /** Человекочитаемое название блока. */
  title: string;
  /** Статус блока; живой бэкенд может вернуть `null` — нормализуется через `getTrainingStatus`. */
  status: TrainingStatus | null;
  /** Балл 0..100 или null (блок не пройден/не начат). */
  score?: number | null;
  /** Прогресс прохождения 0..100 (опционально). */
  progress?: number | null;
  [k: string]: unknown;
}

/** Прогресс сотрудника по одному курсу КОМПАНИИ (Wave 21, ADR D74). */
export interface EmployeeCompanyCourse {
  id: string;
  title: string;
  status: TrainingStatus | null;
  /** Считаются только ВКЛЮЧЁННЫЕ уроки курса. */
  lessonsTotal: number;
  lessonsPassed: number;
  [k: string]: unknown;
}

/**
 * Сводка по курсам компании — витрина прогресса, ОТДЕЛЬНАЯ от обязательного обучения
 * приложению. На `training.status`, гейт синхронизации и дашбордный `trainingNotPassed`
 * не влияет никак. Приходит всегда (не `null`): у компании без опубликованных курсов —
 * `{status:'not_started', passedCount:0, totalCount:0, courses:[]}`.
 */
export interface EmployeeCompanyCourses {
  status: TrainingStatus | null;
  passedCount: number;
  totalCount: number;
  courses: EmployeeCompanyCourse[];
  [k: string]: unknown;
}

/**
 * Сводка обучения сотрудника. В списке — только `status`; в карточке — ещё `blocks`
 * и (с Wave 21) `companyCourses`.
 *
 * ⚠ `status`/`blocks[]` — ТОЛЬКО про платформенный курс (обязательное обучение приложению);
 * курсы компании живут в отдельном поле и в этих двух не учитываются.
 */
export interface EmployeeTraining {
  /** Статус обучения; живой бэкенд может вернуть `null` — нормализуется через `getTrainingStatus`. */
  status: TrainingStatus | null;
  blocks?: TrainingBlock[];
  /** Курсы компании (Wave 21). В списке сотрудников поля НЕТ — только в карточке. */
  companyCourses?: EmployeeCompanyCourses;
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
  name: string | null;
  region: string | null;
  status: PointStatus;
  hasDebt: boolean;
  [k: string]: unknown;
}

/** Элемент списка сотрудников (A11). */
export interface EmployeeListItem {
  id: string;
  fullName: string | null;
  status: UserStatus;
  supervisorName: string | null;
  pointsCount: number;
  stats: EmployeeStats;
  training: EmployeeTraining;
  [k: string]: unknown;
}

/** Полная карточка сотрудника (A12). */
export interface EmployeeCard {
  id: string;
  fullName: string | null;
  status: UserStatus;
  supervisorName: string | null;
  pointsCount: number;
  assignments: EmployeeAssignment[];
  stats: EmployeeStats;
  training: EmployeeTraining;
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
