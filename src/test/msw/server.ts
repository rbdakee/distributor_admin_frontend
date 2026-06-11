import { setupServer } from 'msw/node';
import { handlers } from './handlers';

/** MSW-сервер для node-окружения (vitest/jsdom). */
export const server = setupServer(...handlers);
