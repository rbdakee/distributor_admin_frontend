import type { RequestHandler } from 'msw';
import { commonHandlers } from './common';
import { pointsHandlers } from './points';
import { documentsHandlers } from './documents';
import { visitsHandlers } from './visits';
import { dashboardHandlers } from './dashboard';

/**
 * Сводный реестр MSW-хендлеров. Каждый домен владеет своим файлом — фич-сессии
 * S4/S5 наполняют их по контракту. Новый домен = новый `*.ts` + строка ниже.
 */
export const handlers: RequestHandler[] = [
  ...commonHandlers,
  ...pointsHandlers,
  ...documentsHandlers,
  ...visitsHandlers,
  ...dashboardHandlers,
];
