import { setupWorker } from 'msw/browser';
import { browserHandlers } from './handlers';

/**
 * Браузерный MSW-воркер для dev-режима. Перехватывает ТОЛЬКО домены без живого
 * бэка (см. browserHandlers). Все готовые домены проходят мимо на живой бэк
 * (`API_BASE_URL`) через `onUnhandledRequest: 'bypass'`.
 *
 * С 2026-08-24 набор пуст — мокать нечего, воркер не поднимается (см. `hasBrowserHandlers`).
 */
export const worker = setupWorker(...browserHandlers);

/** Есть ли что перехватывать. Пустой набор = воркер не запускаем вовсе. */
export const hasBrowserHandlers = browserHandlers.length > 0;
