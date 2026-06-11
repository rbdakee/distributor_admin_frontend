import { lazy, Suspense } from 'react';
import type { RouteObject } from 'react-router-dom';
import { Loader2 } from 'lucide-react';

/** Ленивая страница A26 «Справочники» (товары + контрагенты). */
const CatalogPage = lazy(() =>
  import('./catalog/CatalogPage').then((m) => ({ default: m.CatalogPage })),
);

/** Ленивая страница A29 «Системные настройки» (admin-only). */
const SettingsPage = lazy(() =>
  import('./SettingsPage').then((m) => ({ default: m.SettingsPage })),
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

/** Роуты раздела «Настройки: справочники, система». Чек-листы (A27) — отдельный feature-роут. */
export const settingsRoutes: RouteObject[] = [
  {
    path: 'catalog',
    element: (
      <Suspense fallback={<RouteFallback />}>
        <CatalogPage />
      </Suspense>
    ),
  },
  {
    path: 'settings',
    element: (
      <Suspense fallback={<RouteFallback />}>
        <SettingsPage />
      </Suspense>
    ),
  },
];
