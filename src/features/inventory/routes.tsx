import { lazy, Suspense } from 'react';
import type { RouteObject } from 'react-router-dom';
import { Loader2 } from 'lucide-react';

/** Ленивая страница A22 «Товар у ТП» — список остатков по ТП. */
const VanInventoryPage = lazy(() =>
  import('./VanInventoryPage').then((m) => ({ default: m.VanInventoryPage })),
);

/** Ленивая страница A22 — сверка van-остатка конкретного ТП. */
const VanInventoryDetailPage = lazy(() =>
  import('./VanInventoryDetailPage').then((m) => ({ default: m.VanInventoryDetailPage })),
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

/** Роуты раздела «Товар у ТП» (A22). */
export const inventoryRoutes: RouteObject[] = [
  {
    path: 'van-inventory',
    element: (
      <Suspense fallback={<RouteFallback />}>
        <VanInventoryPage />
      </Suspense>
    ),
  },
  {
    path: 'van-inventory/:repId',
    element: (
      <Suspense fallback={<RouteFallback />}>
        <VanInventoryDetailPage />
      </Suspense>
    ),
  },
];
