import { lazy, Suspense, type ReactNode } from 'react';
import { Loader2 } from 'lucide-react';
import type { RouteObject } from 'react-router-dom';

/* Ленивые реальные страницы раздела «Склады и остатки» (A21). */
const WarehousesPage = lazy(() =>
  import('./WarehousesPage').then((m) => ({ default: m.WarehousesPage })),
);
const WarehouseDetailPage = lazy(() =>
  import('./WarehouseDetailPage').then((m) => ({ default: m.WarehouseDetailPage })),
);

/** Локальный фолбэк ленивой загрузки страницы раздела. */
function RouteFallback() {
  return (
    <div className="flex min-h-[40vh] items-center justify-center" role="status" aria-live="polite">
      <Loader2 className="size-6 animate-spin text-muted-foreground" />
      <span className="sr-only">Загрузка…</span>
    </div>
  );
}

function lazyEl(node: ReactNode): ReactNode {
  return <Suspense fallback={<RouteFallback />}>{node}</Suspense>;
}

/** Роуты раздела «Склады и остатки» (A21: список + карточка склада). */
export const warehousesRoutes: RouteObject[] = [
  { path: 'warehouses', element: lazyEl(<WarehousesPage />) },
  { path: 'warehouses/:id', element: lazyEl(<WarehouseDetailPage />) },
];
