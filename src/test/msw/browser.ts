import { setupWorker } from 'msw/browser';
import { handlers } from './handlers';

/**
 * Браузерный MSW-воркер для dev-режима. Перехватывает ТОЛЬКО полевые эндпоинты
 * Wave 3 (см. handlers); живые домены (:3100) проходят мимо через `bypass`.
 */
export const worker = setupWorker(...handlers);
