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
 * S4: наполнены полевые домены Wave 3 (dashboard, visits, photos, map, shifts,
 * employees, training). Живые домены S2/S3 (points/documents/common — пока пусты)
 * НЕ перехватываются: их запросы уходят на :3100 через onUnhandledRequest:'bypass'.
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
