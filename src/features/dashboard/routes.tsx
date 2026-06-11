import { lazy, Suspense } from 'react';
import type { RouteObject } from 'react-router-dom';
import { Loader2 } from 'lucide-react';

/** Ленивая страница A2 «Дашборд дня». */
const DashboardPage = lazy(() =>
  import('./DashboardPage').then((m) => ({ default: m.DashboardPage })),
);

/** Фолбэк ленивой загрузки страницы раздела. */
function RouteFallback() {
  return (
    <div
      className="flex min-h-[40vh] items-center justify-center"
      role="status"
      aria-live="polite"
    >
      <Loader2 className="size-6 animate-spin text-muted-foreground" />
      <span className="sr-only">Загрузка…</span>
    </div>
  );
}

/**
 * Роуты раздела «Дашборд дня» (A2). Виден всем 3 офисным ролям (скоуп — на бэкенде).
 * Пути относительные (монтируются под AppShell на '/').
 */
export const dashboardRoutes: RouteObject[] = [
  {
    path: 'dashboard',
    element: (
      <Suspense fallback={<RouteFallback />}>
        <DashboardPage />
      </Suspense>
    ),
  },
];
