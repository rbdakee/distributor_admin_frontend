import { http, HttpResponse, delay, type RequestHandler } from 'msw';
import {
  allVisits,
  findShift,
  pointRef,
  repRef,
  shifts,
  type ShiftFixture,
  type VisitFixture,
} from '../data/fixtures';
import { paginate } from '../data/paginate';

/**
 * MSW-хендлеры домена «Смены и геотрек» (A2/A6/A12). Полевые эндпоинты Wave 3.
 * Формы — endpoints_admin.md §3 (список + деталь + геотрек).
 */

const A = '/api/v1/admin';

/** Элемент списка смен (§3). */
function toListItem(s: ShiftFixture) {
  return {
    id: s.id,
    salesRep: repRef(s.salesRepId),
    status: s.status,
    startedAt: s.startedAt,
    endedAt: s.endedAt,
    visitsDone: s.visitsDone,
    lastGeo: s.lastGeo,
  };
}

/** Краткий визит смены (для детали — без тяжёлых вложений). */
function visitBrief(v: VisitFixture) {
  return {
    id: v.id,
    startedAt: v.startedAt,
    endedAt: v.endedAt,
    durationSec: v.durationSec,
    point: pointRef(v.pointId),
    visitType: v.visitType,
    photoCount: v.photoCount,
    suspicious: v.suspicious,
    checkupBypassed: v.checkupBypassed,
  };
}

/** Суммарная длительность смены (сумма durationSec её визитов). */
function shiftDurationSec(s: ShiftFixture): number {
  return allVisits()
    .filter((v) => v.salesRepId === s.salesRepId)
    .reduce((acc, v) => acc + v.durationSec, 0);
}

export const shiftsHandlers: RequestHandler[] = [
  // GET /shifts — список смен с фильтрами date/salesRepId/status + пагинация.
  http.get(`${A}/shifts`, async ({ request }) => {
    await delay(300);
    const url = new URL(request.url);
    const salesRepId = url.searchParams.get('salesRepId');
    const status = url.searchParams.get('status');
    const date = url.searchParams.get('date');

    let rows = shifts;
    if (salesRepId) rows = rows.filter((s) => s.salesRepId === salesRepId);
    if (status) rows = rows.filter((s) => s.status === status);
    if (date) rows = rows.filter((s) => s.startedAt.startsWith(date));

    return HttpResponse.json(paginate(rows.map(toListItem), url));
  }),

  // GET /shifts/:id/track — геотрек смены (breadcrumb). Объявлен ДО /:id, чтобы не перехватился им.
  http.get(`${A}/shifts/:id/track`, async ({ params }) => {
    await delay(300);
    const s = findShift(String(params.id));
    if (!s) {
      return HttpResponse.json(
        { status: 404, code: 'SHIFT_NOT_FOUND', message: 'Смена не найдена' },
        { status: 404 },
      );
    }
    return HttpResponse.json({ shiftId: s.id, points: s.track });
  }),

  // GET /shifts/:id — деталь смены: элемент + визиты ТП + суммарная длительность.
  http.get(`${A}/shifts/:id`, async ({ params }) => {
    await delay(300);
    const s = findShift(String(params.id));
    if (!s) {
      return HttpResponse.json(
        { status: 404, code: 'SHIFT_NOT_FOUND', message: 'Смена не найдена' },
        { status: 404 },
      );
    }
    const repVisits = allVisits().filter((v) => v.salesRepId === s.salesRepId);
    return HttpResponse.json({
      ...toListItem(s),
      durationSec: shiftDurationSec(s),
      visits: repVisits.map(visitBrief),
    });
  }),
];
