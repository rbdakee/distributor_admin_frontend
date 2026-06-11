import type { RequestHandler } from 'msw';

/**
 * Общие/кросс-доменные хендлеры (auth, профиль, справочники-заглушки).
 * Точка расширения для S4/S5 — наполняется по контракту endpoints_admin.
 * Базовый префикс путей в тестах: /api/v1/admin (см. http.ts BASE_URL).
 */
export const commonHandlers: RequestHandler[] = [];
