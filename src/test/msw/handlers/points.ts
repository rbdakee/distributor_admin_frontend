import type { RequestHandler } from 'msw';

/**
 * MSW-хендлеры домена «Точки» (A7–A9). Пустой каркас — наполняется фич-сессией
 * по контракту (happy-path + фабрики ошибок через server.use).
 */
export const pointsHandlers: RequestHandler[] = [];
