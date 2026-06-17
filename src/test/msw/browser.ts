import { setupWorker } from 'msw/browser';
import { browserHandlers } from './handlers';

/**
 * Браузерный MSW-воркер для dev-режима. Перехватывает ТОЛЬКО домены без живого
 * бэка (Wave 5: training/sync/audit — см. browserHandlers). Все готовые домены
 * проходят мимо на живой `:3100` через `onUnhandledRequest: 'bypass'`.
 */
export const worker = setupWorker(...browserHandlers);
