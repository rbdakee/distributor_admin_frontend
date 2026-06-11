import { http, HttpResponse, delay, type RequestHandler } from 'msw';
import { trainingProgress } from '../data/fixtures';
import { paginate } from '../data/paginate';

/**
 * MSW-хендлеры домена «Обучение» (A12, §11). Полевые эндпоинты Wave 3 (read-only).
 * Прогресс ТП + политика обучения (обязательность, мин. балл).
 */

const A = '/api/v1/admin';

export const trainingHandlers: RequestHandler[] = [
  // GET /training/progress — прогресс по блокам; фильтр salesRepId + пагинация.
  http.get(`${A}/training/progress`, async ({ request }) => {
    await delay(300);
    const url = new URL(request.url);
    const salesRepId = url.searchParams.get('salesRepId');

    let rows = trainingProgress;
    if (salesRepId) rows = rows.filter((t) => t.salesRepId === salesRepId);

    return HttpResponse.json(paginate(rows, url));
  }),

  // GET /training/config — политика обучения (read-only; согласовано с §11/§9 A29).
  http.get(`${A}/training/config`, async () => {
    await delay(300);
    return HttpResponse.json({
      trainingRequired: { value: true },
      trainingMinScore: { value: 80 },
    });
  }),
];
