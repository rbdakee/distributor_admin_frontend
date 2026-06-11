import { lazy, Suspense } from 'react';
import type { RouteObject } from 'react-router-dom';
import { Loader2 } from 'lucide-react';

/** Ленивая страница A27 «Чек-листы» (список, admin-only). */
const ChecklistsPage = lazy(() =>
  import('./ChecklistsPage').then((m) => ({ default: m.ChecklistsPage })),
);

/** Ленивая страница A27 «Конструктор чекапа» (детали + версии, admin-only). */
const ChecklistDetailPage = lazy(() =>
  import('./ChecklistDetailPage').then((m) => ({ default: m.ChecklistDetailPage })),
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

/** Роуты раздела «Чек-листы» (A27): список + конструктор/детали. */
export const checklistsRoutes: RouteObject[] = [
  {
    path: 'checklists',
    element: (
      <Suspense fallback={<RouteFallback />}>
        <ChecklistsPage />
      </Suspense>
    ),
  },
  {
    path: 'checklists/:id',
    element: (
      <Suspense fallback={<RouteFallback />}>
        <ChecklistDetailPage />
      </Suspense>
    ),
  },
];
