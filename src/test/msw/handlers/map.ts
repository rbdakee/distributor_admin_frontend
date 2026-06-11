import { http, HttpResponse, delay, type RequestHandler } from 'msw';
import { allVisits, points, pointById } from '../data/fixtures';

/**
 * MSW-хендлеры домена «Карта» (A6). Полевой эндпоинт Wave 3.
 *
 * Контракт §3 описывает «точки цветом по статусу + координаты визитов». Отдаём оба слоя:
 * `points` (для маркеров точек) и `visitMarkers` (координаты входа по визитам дня).
 * Фильтры: date, salesRepId, region, status.
 */

const A = '/api/v1/admin';

export const mapHandlers: RequestHandler[] = [
  http.get(`${A}/map/points`, async ({ request }) => {
    await delay(300);
    const url = new URL(request.url);
    const salesRepId = url.searchParams.get('salesRepId');
    const region = url.searchParams.get('region');
    const status = url.searchParams.get('status');
    const date = url.searchParams.get('date');

    // Слой точек.
    let pts = points;
    if (salesRepId) pts = pts.filter((p) => p.salesRepId === salesRepId);
    if (region) pts = pts.filter((p) => p.region === region);
    if (status) pts = pts.filter((p) => p.status === status);

    const pointMarkers = pts.map((p) => ({
      id: p.id,
      name: p.name,
      lat: p.lat,
      lng: p.lng,
      status: p.status,
      hasDebt: p.hasDebt,
    }));

    // Слой визитов: координаты входа, подпись = название точки. Фильтруем по ТП/дате/региону.
    let visits = allVisits();
    if (salesRepId) visits = visits.filter((v) => v.salesRepId === salesRepId);
    if (date) visits = visits.filter((v) => v.startedAt.startsWith(date));
    if (region) visits = visits.filter((v) => pointById(v.pointId)?.region === region);

    const visitMarkers = visits.map((v) => ({
      lat: v.entryGeo.lat,
      lng: v.entryGeo.lng,
      label: pointById(v.pointId)?.name ?? 'Визит',
    }));

    return HttpResponse.json({ points: pointMarkers, visitMarkers });
  }),
];
