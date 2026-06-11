import '@testing-library/jest-dom/vitest';
import { afterAll, afterEach, beforeAll } from 'vitest';
import { server } from './msw/server';

/* ─────────────────────────── jsdom-полифиллы для Radix ───────────────────────────
 * Radix (Switch/Select/Tooltip/Dialog) использует API, отсутствующие в jsdom.
 */
if (!globalThis.ResizeObserver) {
  globalThis.ResizeObserver = class {
    observe() {}
    unobserve() {}
    disconnect() {}
  };
}
if (!Element.prototype.scrollIntoView) {
  Element.prototype.scrollIntoView = () => {};
}
if (!Element.prototype.hasPointerCapture) {
  Element.prototype.hasPointerCapture = () => false;
}
if (!Element.prototype.releasePointerCapture) {
  Element.prototype.releasePointerCapture = () => {};
}

/* ─────────────────────────── Жизненный цикл MSW ───────────────────────────
 * Сервер моков поднимается на всё прогон-сессию; хендлеры пустые до наполнения
 * фич-сессиями, поэтому неотловленные запросы пропускаем (`bypass`), а не валим.
 */
beforeAll(() => server.listen({ onUnhandledRequest: 'bypass' }));
afterAll(() => server.close());

/* ─────────────────────────── Изоляция тестов ───────────────────────────
 * Между тестами: сбрасываем рантайм-override хендлеров MSW и чистим localStorage
 * (Zustand persist пишет туда — иначе сессия/тема протекают между тестами).
 */
afterEach(() => {
  server.resetHandlers();
  localStorage.clear();
});
