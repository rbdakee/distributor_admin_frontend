import { http, HttpResponse, delay, type RequestHandler } from 'msw';
import { allSyncErrors, closeSyncError, findSyncError, syncMonitor } from '../data/controlFixtures';
import { paginate } from '../data/paginate';

/**
 * MSW-хендлеры домена «Монитор синхронизации» (A24). Полевые эндпоинты Wave 3.
 * Формы — endpoints_admin.md §10 (JSON не специфицирован — см. CONTRACT GAPS handoff).
 */

const A = '/api/v1/admin';

export const syncHandlers: RequestHandler[] = [
  // GET /sync/monitor — сводка очереди/ошибок/проблемных документов.
  http.get(`${A}/sync/monitor`, async () => {
    await delay(300);
    return HttpResponse.json(syncMonitor());
  }),

  // GET /sync/errors — список ошибок с фильтром по статусу + пагинация.
  http.get(`${A}/sync/errors`, async ({ request }) => {
    await delay(300);
    const url = new URL(request.url);
    const status = url.searchParams.get('status');
    let rows = allSyncErrors();
    if (status) rows = rows.filter((e) => e.syncStatus === status);
    return HttpResponse.json(paginate(rows, url));
  }),

  // POST /sync/errors/:id/close — ручное закрытие; reason обязателен (иначе 422).
  http.post(`${A}/sync/errors/:id/close`, async ({ params, request }) => {
    const existing = findSyncError(String(params.id));
    if (!existing) {
      return HttpResponse.json(
        { status: 404, code: 'SYNC_ERROR_NOT_FOUND', message: 'Ошибка синхронизации не найдена' },
        { status: 404 },
      );
    }
    const body = (await request.json().catch(() => ({}))) as { reason?: string };
    if (!body.reason || !body.reason.trim()) {
      return HttpResponse.json(
        {
          status: 422,
          code: 'REASON_REQUIRED',
          message: 'Укажите причину',
          errors: { reason: 'REASON_REQUIRED' },
        },
        { status: 422 },
      );
    }
    const closed = closeSyncError(String(params.id));
    return HttpResponse.json(closed);
  }),
];
