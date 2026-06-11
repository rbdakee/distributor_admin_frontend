import { useQuery } from '@tanstack/react-query';
import { dashboardApi, type DashboardDto, type DashboardParams } from '@/api/dashboard.api';

/* ─────────────────────────── Ключи запросов ─────────────────────────── */

export const dashboardKeys = {
  all: ['dashboard'] as const,
  byDate: (date: string) => [...dashboardKeys.all, date] as const,
};

/* ─────────────────────────── Чтение ─────────────────────────── */

/**
 * A2 — агрегат дашборда за день. `date` — ISO `yyyy-MM-dd`; ключ запроса
 * завязан на дату, чтобы кэш не путал дни. На моках MSW отдаёт детерминированные данные.
 */
export function useDashboard(date: string) {
  const params: DashboardParams = { date };
  return useQuery<DashboardDto>({
    queryKey: dashboardKeys.byDate(date),
    queryFn: () => dashboardApi.get(params),
    staleTime: 60_000,
  });
}
