import { lazy, Suspense } from 'react';
import type { RouteObject } from 'react-router-dom';
import { Loader2 } from 'lucide-react';

/** Ленивые страницы A23 «Наличные у ТП» (список + сверка). */
const CashPage = lazy(() => import('./CashPage').then((m) => ({ default: m.CashPage })));
const CashDetailPage = lazy(() =>
  import('./CashDetailPage').then((m) => ({ default: m.CashDetailPage })),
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

/** Роуты раздела «Наличные у ТП» (A23). Весь раздел admin-only (гард — в страницах). */
export const cashRoutes: RouteObject[] = [
  {
    path: 'cash',
    element: (
      <Suspense fallback={<RouteFallback />}>
        <CashPage />
      </Suspense>
    ),
  },
  {
    path: 'cash/:repId',
    element: (
      <Suspense fallback={<RouteFallback />}>
        <CashDetailPage />
      </Suspense>
    ),
  },
];
