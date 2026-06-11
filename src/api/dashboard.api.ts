import { http } from './http';
import { DASHBOARD } from './endpoints';
import type { AgingBucket } from './types';

/* ─────────────────────────── DTO раздела «Дашборд дня» (A2) ───────────────────────────
 * Источник правды по форме — endpoints_admin.md §2 (read-side агрегат дня) и
 * mock-хендлер src/test/msw/handlers/dashboard.ts (Wave 3, MSW в dev).
 * Все `*Minor` — строки в minor-единицах (тиынах); форматируются через formatMinorToTenge.
 */

/** Сводка визитов дня. */
export interface DashboardVisits {
  planned: number;
  actual: number;
  /** Доля визитов с фото, %. */
  withPhotoPct: number;
  /** Средняя длительность визита, сек. */
  avgDurationSec: number;
  /** Сколько ТП активны сегодня. */
  activeReps: number;
}

/** Сумма + количество (продажи/возвраты). */
export interface DashboardAmountUnits {
  amountMinor: string;
  units: string;
}

/** Очередь синхронизации. */
export interface DashboardSync {
  queued: number;
  errors: number;
}

/** Дебиторка дня + распределение по aging-бакетам (minor-строки). */
export interface DashboardReceivables {
  totalMinor: string;
  overdueMinor: string;
  debtors: number;
  aging: Record<AgingBucket, string>;
}

/** Наличные «у ТП к сдаче». */
export interface DashboardCashAtReps {
  totalMinor: string;
  notDepositedReps: number;
}

/** Товар у ТП: стоимость, «к возврату», расхождения сверки. */
export interface DashboardVanGoods {
  totalMinor: string;
  toReturnMinor: string;
  reconMismatches: number;
}

/** Лидер дня по продажам. */
export interface DashboardLeader {
  userId: string;
  fullName: string;
  salesMinor: string;
}

/** Полный агрегат дашборда (GET /dashboard?date=). */
export interface DashboardDto {
  /** Эхо-возврат запрошенной даты (ISO `yyyy-MM-dd`). */
  date: string;
  visits: DashboardVisits;
  sales: DashboardAmountUnits;
  returns: DashboardAmountUnits;
  cashCollectedMinor: string;
  sync: DashboardSync;
  ordersToShip: number;
  receivables: DashboardReceivables;
  cashAtReps: DashboardCashAtReps;
  vanGoods: DashboardVanGoods;
  leaderOfDay: DashboardLeader;
  trainingNotPassed: number;
}

/** Query-параметры запроса дашборда (дата за день). */
export interface DashboardParams {
  /** ISO-дата `yyyy-MM-dd`; по умолчанию — сегодня (бэкенд). */
  date?: string;
}

/** Тонкий API-слой раздела «Дашборд дня» (A2). */
export const dashboardApi = {
  get: (params?: DashboardParams) =>
    http.get<DashboardDto>(DASHBOARD, { params }).then((r) => r.data),
};
