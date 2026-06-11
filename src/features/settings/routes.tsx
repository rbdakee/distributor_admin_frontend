import { lazy, Suspense } from 'react';
import type { RouteObject } from 'react-router-dom';
import { Loader2 } from 'lucide-react';
import { ComingSoon } from '@/components/feedback/ComingSoon';

/** Ленивая страница A26 «Справочники» (товары + контрагенты). */
const CatalogPage = lazy(() =>
  import('./catalog/CatalogPage').then((m) => ({ default: m.CatalogPage })),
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

/** Роуты раздела «Настройки: справочники, чек-листы, система». */
export const settingsRoutes: RouteObject[] = [
  {
    path: 'catalog',
    element: (
      <Suspense fallback={<RouteFallback />}>
        <CatalogPage />
      </Suspense>
    ),
  },
  { path: 'checklists', element: <ComingSoon title="A27 · Чек-листы" /> },
  { path: 'checklists/:id', element: <ComingSoon title="A27 · Конструктор чекапа" /> },
  { path: 'settings', element: <ComingSoon title="A29 · Системные настройки" /> },
];
