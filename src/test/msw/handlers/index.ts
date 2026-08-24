import type { RequestHandler } from 'msw';
import { commonHandlers } from './common';
import { pointsHandlers } from './points';
import { documentsHandlers } from './documents';
import { visitsHandlers } from './visits';
import { dashboardHandlers } from './dashboard';
import { photosHandlers } from './photos';
import { mapHandlers } from './map';
import { shiftsHandlers } from './shifts';
import { employeesHandlers } from './employees';
import { syncHandlers } from './sync';
import { auditHandlers } from './audit';
import { cashDeskHandlers } from './cashDesk';

/**
 * Сводный реестр MSW-хендлеров. Каждый домен владеет своим файлом — фич-сессии
 * S4/S5 наполняют их по контракту. Новый домен = новый `*.ts` + строка ниже.
 *
 * Полный набор (`handlers`) используется node-окружением (vitest/jsdom): фикстуры
 * всех доменов остаются доступны будущим тестам. Браузерный dev-воркер берёт
 * только `browserHandlers` — домены без живого бэка (Wave 5). Остальное в dev
 * уходит на живой бэк по адресу `API_BASE_URL` (live-wiring 2026-06-17).
 */
export const handlers: RequestHandler[] = [
  ...commonHandlers,
  ...pointsHandlers,
  ...documentsHandlers,
  ...dashboardHandlers,
  ...visitsHandlers,
  ...photosHandlers,
  ...mapHandlers,
  ...shiftsHandlers,
  ...employeesHandlers,
  ...syncHandlers,
  ...auditHandlers,
  ...cashDeskHandlers,
];

/**
 * Браузерный (dev) набор — домены, у которых бэка ещё нет. Всё остальное dev-фронт
 * берёт с живого бэка (`API_BASE_URL`). Снятие мока с готовых доменов выполнено в рамках
 * live-wiring 2026-06-17 (см. handoffs/BACKEND_HANDOFF_live-wiring_2026-06-17.md);
 * A30 «Касса компании» снята с мока 2026-08-07, когда стенд с Wave 14 подтверждённо поднялся.
 *
 * **Сейчас набор ПУСТ — весь Admin Web живёт на бэке.** Последними ушли A24 «Монитор
 * синхронизации» и A25 «Журнал аудита» (2026-08-24): `/admin/sync/monitor`, `/admin/sync/errors`,
 * `/admin/sync/errors/:id/close` и `/admin/audit` есть на стенде, DTO совпадают с нашими типами
 * поле в поле. На моках авто-закрытие ошибок (Wave 24, D79) и действие `visit.checkup_bypassed`
 * (Wave 23) увидеть было нельзя.
 *
 * Полный набор `handlers` остаётся для node-окружения (vitest/jsdom) — фикстуры не выбрасываем.
 */
export const browserHandlers: RequestHandler[] = [];
