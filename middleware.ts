import { rewrite } from '@vercel/edge';

/**
 * Vercel Edge Middleware.
 *
 * В проде SPA отдаётся статикой, поэтому Vite-proxy (`/api → бэкенд`) недоступен.
 * Этот middleware повторяет ту же роль: проксирует все `/api/*` на реальный бэкенд,
 * адрес которого лежит в переменной окружения `API_BASE_URL` (задаётся в
 * Project Settings → Environment Variables на Vercel).
 *
 * Префикс `VITE_` тут НЕ нужен: он влияет только на попадание переменной в
 * клиентский бандл (`import.meta.env`). Middleware — серверный edge-код и читает
 * `process.env` независимо от префикса.
 *
 * Браузер всегда обращается к относительному `/api/...` (тот же origin) — поэтому
 * CORS не возникает, а адрес бэкенда не зашит в клиентский бандл.
 */
export const config = {
  // Перехватываем только обращения к API; SPA-ассеты и роуты не трогаем.
  matcher: '/api/:path*',
};

export default function middleware(request: Request): Response {
  const backend = process.env.API_BASE_URL;
  if (!backend) {
    return new Response('API_BASE_URL is not configured', { status: 500 });
  }

  const url = new URL(request.url);
  // Путь и query сохраняем как есть: бэкенд ждёт `/api/v1/admin/...` (как dev-proxy).
  const target = `${backend.replace(/\/+$/, '')}${url.pathname}${url.search}`;
  return rewrite(target);
}
