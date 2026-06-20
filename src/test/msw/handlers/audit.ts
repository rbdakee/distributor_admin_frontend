import { http, HttpResponse, delay, type RequestHandler } from 'msw';
import { auditEntries } from '../data/controlFixtures';
import { paginate } from '../data/paginate';

/**
 * MSW-хендлеры домена «Журнал аудита» (A25). Полевой эндпоинт Wave 3.
 * Форма элемента — endpoints_admin.md §10 (задана контрактом).
 */

const A = '/api/v1/admin';

export const auditHandlers: RequestHandler[] = [
  // GET /audit — лента с фильтрами actorId/entityType/entityId/action/dateFrom/dateTo + пагинация.
  http.get(`${A}/audit`, async ({ request }) => {
    await delay(300);
    const url = new URL(request.url);
    const actorId = url.searchParams.get('actorId');
    const entityType = url.searchParams.get('entityType');
    const entityId = url.searchParams.get('entityId');
    const action = url.searchParams.get('action');
    const dateFrom = url.searchParams.get('dateFrom');
    const dateTo = url.searchParams.get('dateTo');

    let rows = auditEntries.slice();
    if (actorId) rows = rows.filter((e) => e.actor?.id === actorId);
    if (entityType) rows = rows.filter((e) => e.entityType === entityType);
    if (entityId) rows = rows.filter((e) => e.entityId === entityId);
    if (action) rows = rows.filter((e) => e.action === action);
    // Сравнение по префиксу даты (все сид-записи на 2026-06-09).
    if (dateFrom) rows = rows.filter((e) => e.createdAt.slice(0, 10) >= dateFrom);
    if (dateTo) rows = rows.filter((e) => e.createdAt.slice(0, 10) <= dateTo);

    // Свежие — сверху.
    rows.sort((a, b) => (a.createdAt < b.createdAt ? 1 : -1));
    return HttpResponse.json(paginate(rows, url));
  }),
];
