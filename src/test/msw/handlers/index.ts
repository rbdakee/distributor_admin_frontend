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
import { trainingHandlers } from './training';
import { syncHandlers } from './sync';
import { auditHandlers } from './audit';

/**
 * Сводный реестр MSW-хендлеров. Каждый домен владеет своим файлом — фич-сессии
 * S4/S5 наполняют их по контракту. Новый домен = новый `*.ts` + строка ниже.
 *
 * Полный набор (`handlers`) используется node-окружением (vitest/jsdom): фикстуры
 * всех доменов остаются доступны будущим тестам. Браузерный dev-воркер берёт
 * только `browserHandlers` — домены без живого бэка (Wave 5). Остальное в dev
 * уходит на живой `:3100` (live-wiring 2026-06-17).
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
  ...trainingHandlers,
  ...syncHandlers,
  ...auditHandlers,
];

/**
 * Браузерный (dev) набор — ТОЛЬКО домены, у которых бэка ещё нет (Wave 5):
 * training, sync-monitor, audit. Всё остальное dev-фронт берёт с живого `:3100`.
 * Снятие мока с готовых доменов выполнено в рамках live-wiring 2026-06-17
 * (см. handoffs/BACKEND_HANDOFF_live-wiring_2026-06-17.md).
 */
export const browserHandlers: RequestHandler[] = [
  ...trainingHandlers, // GET /training/progress, /training/config — контроллера нет
  ...syncHandlers, // GET /sync/monitor, /sync/errors, POST /sync/errors/:id/close — admin-монитора нет
  ...auditHandlers, // GET /audit — отложен в Wave 5
];
