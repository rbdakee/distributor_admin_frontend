import { http, HttpResponse, delay, type RequestHandler } from 'msw';
import {
  allVisits,
  findVisit,
  pointRef,
  repRef,
  setVisitSuspicious,
  type VisitFixture,
} from '../data/fixtures';
import { paginate } from '../data/paginate';

/**
 * MSW-хендлеры домена «Визиты» (A3–A6). Полевые эндпоинты Wave 3.
 * Формы — строго endpoints_admin.md §3 (лента + карточка + flag/unflag).
 */

const A = '/api/v1/admin';

/** Элемент ленты визитов (§3): ссылки на ТП/точку резолвятся в {id,fullName}/{id,name}. */
function toListItem(v: VisitFixture) {
  return {
    id: v.id,
    startedAt: v.startedAt,
    endedAt: v.endedAt,
    durationSec: v.durationSec,
    salesRep: repRef(v.salesRepId),
    point: pointRef(v.pointId),
    visitType: v.visitType,
    photoCount: v.photoCount,
    docCount: v.docCount,
    syncStatus: v.syncStatus,
    suspicious: v.suspicious,
    geoWarning: v.geoWarning,
    checkupBypassed: v.checkupBypassed,
  };
}

/** Карточка визита (A4): элемент ленты + гео, фото, чек-лист, документы. */
function toCard(v: VisitFixture) {
  return {
    ...toListItem(v),
    entryGeo: v.entryGeo,
    exitGeo: v.exitGeo,
    photos: v.photos.map((p) => ({ url: p.url, photoType: p.photoType, takenAt: p.takenAt })),
    // light-визит → checklist: null (BACKEND_RESPONSE §1).
    checklist: v.checklist,
    documents: v.documents,
  };
}

export const visitsHandlers: RequestHandler[] = [
  // GET /visits — фильтры date/salesRepId/pointId/visitType/suspicious/checkupBypassed + пагинация.
  http.get(`${A}/visits`, async ({ request }) => {
    await delay(300);
    const url = new URL(request.url);
    const salesRepId = url.searchParams.get('salesRepId');
    const pointId = url.searchParams.get('pointId');
    const visitType = url.searchParams.get('visitType');
    const suspicious = url.searchParams.get('suspicious');
    const checkupBypassed = url.searchParams.get('checkupBypassed');
    const date = url.searchParams.get('date');

    let rows = allVisits();
    if (salesRepId) rows = rows.filter((v) => v.salesRepId === salesRepId);
    if (pointId) rows = rows.filter((v) => v.pointId === pointId);
    if (visitType) rows = rows.filter((v) => v.visitType === visitType);
    if (suspicious === 'true') rows = rows.filter((v) => v.suspicious);
    if (suspicious === 'false') rows = rows.filter((v) => !v.suspicious);
    // Wave 23: 'false' — это фильтр «только обычные», а не «фильтра нет».
    if (checkupBypassed === 'true') rows = rows.filter((v) => v.checkupBypassed);
    if (checkupBypassed === 'false') rows = rows.filter((v) => !v.checkupBypassed);
    // Все сид-визиты на 2026-06-09; фильтр date оставляет их при совпадении префикса.
    if (date) rows = rows.filter((v) => v.startedAt.startsWith(date));

    const page = paginate(rows.map(toListItem), url);
    return HttpResponse.json(page);
  }),

  // GET /visits/:id — карточка визита (или 404).
  http.get(`${A}/visits/:id`, async ({ params }) => {
    await delay(300);
    const v = findVisit(String(params.id));
    if (!v) {
      return HttpResponse.json(
        { status: 404, code: 'VISIT_NOT_FOUND', message: 'Визит не найден' },
        { status: 404 },
      );
    }
    return HttpResponse.json(toCard(v));
  }),

  // POST /visits/:id/flag-suspicious — пометить подозрительным (мутация, без задержки).
  http.post(`${A}/visits/:id/flag-suspicious`, ({ params }) => {
    const v = setVisitSuspicious(String(params.id), true);
    if (!v) {
      return HttpResponse.json(
        { status: 404, code: 'VISIT_NOT_FOUND', message: 'Визит не найден' },
        { status: 404 },
      );
    }
    return HttpResponse.json(toCard(v));
  }),

  // POST /visits/:id/unflag-suspicious — снять пометку; reason обязателен (422 без него).
  http.post(`${A}/visits/:id/unflag-suspicious`, async ({ params, request }) => {
    const existing = findVisit(String(params.id));
    if (!existing) {
      return HttpResponse.json(
        { status: 404, code: 'VISIT_NOT_FOUND', message: 'Визит не найден' },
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
    const v = setVisitSuspicious(String(params.id), false);
    return HttpResponse.json(toCard(v!));
  }),
];
