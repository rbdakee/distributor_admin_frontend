import { http, HttpResponse, delay, type RequestHandler } from 'msw';
import { employees, points, type EmployeeFixture } from '../data/fixtures';
import { paginate } from '../data/paginate';

/**
 * MSW-хендлеры домена «Сотрудники» (A11/A12). Полевые эндпоинты Wave 3.
 * Формы — endpoints_admin.md §5 (список + карточка: закрепления, статистика, обучение, товар/наличные).
 */

const A = '/api/v1/admin';

/** Компактный элемент списка (A11): только то, что нужно таблице. */
function toListItem(e: EmployeeFixture) {
  return {
    id: e.id,
    fullName: e.fullName,
    status: e.status,
    supervisorName: e.supervisorName,
    pointsCount: e.pointsCount,
    stats: {
      visitsActual: e.stats.visitsActual,
      withPhotoPct: e.stats.withPhotoPct,
      salesMinor: e.stats.salesMinor,
      overdueMinor: e.stats.overdueMinor,
    },
    training: { status: e.training.status },
  };
}

/** Закрепления точек сотрудника (для карточки A12). */
function assignmentsForRep(repId: string) {
  return points
    .filter((p) => p.salesRepId === repId)
    .map((p) => ({ id: p.id, name: p.name, region: p.region, status: p.status, hasDebt: p.hasDebt }));
}

/** Полная карточка сотрудника (A12). */
function toCard(e: EmployeeFixture) {
  return {
    id: e.id,
    fullName: e.fullName,
    status: e.status,
    supervisorName: e.supervisorName,
    pointsCount: e.pointsCount,
    assignments: assignmentsForRep(e.id),
    stats: e.stats,
    training: e.training,
    currentVan: e.currentVan,
    currentCash: e.currentCash,
  };
}

export const employeesHandlers: RequestHandler[] = [
  // GET /employees — список с фильтром status (поиск q/search — клиентский) + пагинация.
  http.get(`${A}/employees`, async ({ request }) => {
    await delay(300);
    const url = new URL(request.url);
    const status = url.searchParams.get('status');

    let rows = employees;
    if (status) rows = rows.filter((e) => e.status === status);

    return HttpResponse.json(paginate(rows.map(toListItem), url));
  }),

  // GET /employees/:id — полная карточка (или 404).
  http.get(`${A}/employees/:id`, async ({ params }) => {
    await delay(300);
    const e = employees.find((x) => x.id === String(params.id));
    if (!e) {
      return HttpResponse.json(
        { status: 404, code: 'EMPLOYEE_NOT_FOUND', message: 'Сотрудник не найден' },
        { status: 404 },
      );
    }
    return HttpResponse.json(toCard(e));
  }),
];
