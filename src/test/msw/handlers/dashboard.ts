import { http, HttpResponse, delay, type RequestHandler } from 'msw';

/**
 * MSW-хендлеры домена «Дашборд» (A2). Полевой эндпоинт Wave 3 — мокается.
 * Форма ответа строго по endpoints_admin.md §2 (read-side агрегат дня).
 */

/** Базовый префикс путей (axios baseURL = '/api/v1/admin'). */
const A = '/api/v1/admin';

export const dashboardHandlers: RequestHandler[] = [
  // GET /dashboard?date= — агрегат дня. Данные детерминированы; переданная date проставляется в ответ.
  http.get(`${A}/dashboard`, async ({ request }) => {
    await delay(300);
    const url = new URL(request.url);
    const date = url.searchParams.get('date') ?? '2026-06-09';

    return HttpResponse.json({
      date,
      visits: { planned: 120, actual: 84, withPhotoPct: 76, avgDurationSec: 540, activeReps: 5 },
      sales: { amountMinor: '45000000', units: '1240' },
      returns: { amountMinor: '1200000', units: '30' },
      cashCollectedMinor: '12500000',
      sync: { queued: 14, errors: 2 },
      ordersToShip: 7,
      receivables: {
        totalMinor: '230000000',
        overdueMinor: '45000000',
        debtors: 38,
        aging: {
          '0-7': '120000000',
          '8-14': '40000000',
          '15-30': '25000000',
          '31-60': '20000000',
          '60+': '25000000',
        },
      },
      cashAtReps: { totalMinor: '30000000', notDepositedReps: 6 },
      vanGoods: { totalMinor: '80000000', toReturnMinor: '5000000', reconMismatches: 1 },
      leaderOfDay: { userId: 'rep-01', fullName: 'Иванов Иван Иванович', salesMinor: '8000000' },
      trainingNotPassed: 3,
    });
  }),
];
