import { lazy, Suspense } from 'react';
import type { RouteObject } from 'react-router-dom';
import { Loader2 } from 'lucide-react';

/** Ленивая загрузка реального экрана A28 (именованный экспорт → default для lazy). */
const UsersPage = lazy(() =>
  import('./UsersPage').then((m) => ({ default: m.UsersPage })),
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

/** Роуты раздела «Пользователи и роли» (A28). */
export const usersRoutes: RouteObject[] = [
  {
    path: 'users',
    element: (
      <Suspense fallback={<RouteFallback />}>
        <UsersPage />
      </Suspense>
    ),
  },
];
