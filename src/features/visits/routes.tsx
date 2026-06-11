import { lazy, Suspense, type ReactNode } from 'react';
import { Loader2 } from 'lucide-react';
import type { RouteObject } from 'react-router-dom';

/* Ленивые реальные страницы кластера «Поле» (A3 лента, A4 карточка, A5 фото, A6 карта). */
const VisitsPage = lazy(() =>
  import('./VisitsPage').then((m) => ({ default: m.VisitsPage })),
);
const VisitDetailPage = lazy(() =>
  import('./VisitDetailPage').then((m) => ({ default: m.VisitDetailPage })),
);
const PhotosPage = lazy(() =>
  import('./PhotosPage').then((m) => ({ default: m.PhotosPage })),
);
const MapPage = lazy(() => import('./MapPage').then((m) => ({ default: m.MapPage })));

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

/** Роуты раздела «Визиты, фото, карта» (A3 лента, A4 карточка, A5 фото-лента, A6 карта). */
export const visitsRoutes: RouteObject[] = [
  { path: 'visits', element: lazyEl(<VisitsPage />) },
  { path: 'visits/:id', element: lazyEl(<VisitDetailPage />) },
  { path: 'photos', element: lazyEl(<PhotosPage />) },
  { path: 'map', element: lazyEl(<MapPage />) },
];
