import { lazy, Suspense, type ReactNode } from 'react';
import { Loader2 } from 'lucide-react';
import type { RouteObject } from 'react-router-dom';

/* Ленивые реальные страницы кластера «Точки и маршруты» (A7–A10). */
const PointsPage = lazy(() =>
  import('./PointsPage').then((m) => ({ default: m.PointsPage })),
);
const PointDetailPage = lazy(() =>
  import('./PointDetailPage').then((m) => ({ default: m.PointDetailPage })),
);
const PointFormPage = lazy(() =>
  import('./PointFormPage').then((m) => ({ default: m.PointFormPage })),
);
const RoutesPage = lazy(() =>
  import('./RoutesPage').then((m) => ({ default: m.RoutesPage })),
);

/** Локальный фолбэк ленивой загрузки страницы раздела. */
function Fallback() {
  return (
    <div className="flex min-h-[40vh] items-center justify-center" role="status" aria-live="polite">
      <Loader2 className="size-6 animate-spin text-muted-foreground" />
      <span className="sr-only">Загрузка…</span>
    </div>
  );
}

function lazyEl(node: ReactNode): ReactNode {
  return <Suspense fallback={<Fallback />}>{node}</Suspense>;
}

/**
 * Роуты раздела «Точки и маршруты» (A7 список, A9 создание/редактирование, A8 карточка,
 * A10 маршруты, A33 заявки с поля).
 *
 * A33 — та же `PointsPage` с преднастроенным `?origin=field&status=new`: отдельного
 * контракта у экрана нет, это разрез того же списка точек (W27 §2).
 */
export const pointsRoutes: RouteObject[] = [
  { path: 'points', element: lazyEl(<PointsPage />) },
  { path: 'point-requests', element: lazyEl(<PointsPage fieldRequests />) },
  { path: 'points/new', element: lazyEl(<PointFormPage />) },
  { path: 'points/:id', element: lazyEl(<PointDetailPage />) },
  { path: 'points/:id/edit', element: lazyEl(<PointFormPage />) },
  { path: 'routes', element: lazyEl(<RoutesPage />) },
];
