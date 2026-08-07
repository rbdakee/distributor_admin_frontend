import { lazy, Suspense } from 'react';
import type { RouteObject } from 'react-router-dom';
import { Loader2 } from 'lucide-react';

/** Ленивая страница A30 «Касса компании» (один экран: сверка + лента + операции). */
const CashDeskPage = lazy(() =>
  import('./CashDeskPage').then((m) => ({ default: m.CashDeskPage })),
);

/** Фолбэк ленивой загрузки страницы раздела. */
function RouteFallback() {
  return (
    <div className="flex min-h-[40vh] items-center justify-center" role="status" aria-live="polite">
      <Loader2 className="size-6 animate-spin text-muted-foreground" />
      <span className="sr-only">Загрузка…</span>
    </div>
  );
}

/** Роут раздела «Касса компании» (A30). Раздел admin-only (гард — в странице). */
export const cashDeskRoutes: RouteObject[] = [
  {
    path: 'cash-desk',
    element: (
      <Suspense fallback={<RouteFallback />}>
        <CashDeskPage />
      </Suspense>
    ),
  },
];
