import { http, HttpResponse, delay, type RequestHandler } from 'msw';
import { allVisits, pointRef, repRef } from '../data/fixtures';
import { paginate } from '../data/paginate';

/**
 * MSW-хендлеры домена «Фото-лента» (A5). Полевой эндпоинт Wave 3.
 * Расплющивает фото всех визитов в плоскую ленту (§3, фильтры salesRepId/pointId/date).
 */

const A = '/api/v1/admin';

/** Плоский элемент фото-ленты: фото + контекст (ТП/точка/визит). */
interface PhotoFeedItem {
  id: string;
  url: string;
  photoType: string;
  takenAt: string;
  salesRep: { id: string; fullName: string };
  point: { id: string; name: string };
  visitId: string;
}

export const photosHandlers: RequestHandler[] = [
  // GET /photos — расплющенная лента фото с фильтрами + пагинация.
  http.get(`${A}/photos`, async ({ request }) => {
    await delay(300);
    const url = new URL(request.url);
    const salesRepId = url.searchParams.get('salesRepId');
    const pointId = url.searchParams.get('pointId');
    const date = url.searchParams.get('date');

    let visits = allVisits();
    if (salesRepId) visits = visits.filter((v) => v.salesRepId === salesRepId);
    if (pointId) visits = visits.filter((v) => v.pointId === pointId);
    if (date) visits = visits.filter((v) => v.startedAt.startsWith(date));

    const feed: PhotoFeedItem[] = [];
    for (const v of visits) {
      for (const ph of v.photos) {
        feed.push({
          id: ph.id,
          url: ph.url,
          photoType: ph.photoType,
          takenAt: ph.takenAt,
          salesRep: repRef(v.salesRepId),
          point: pointRef(v.pointId),
          visitId: v.id,
        });
      }
    }

    return HttpResponse.json(paginate(feed, url));
  }),
];
