import { lazy, Suspense } from 'react';
import type { RouteObject } from 'react-router-dom';
import { Loader2 } from 'lucide-react';

/** Ленивые страницы раздела «Сотрудники» (A11 список + A12 карточка). */
const EmployeesPage = lazy(() =>
  import('./EmployeesPage').then((m) => ({ default: m.EmployeesPage })),
);
const EmployeeDetailPage = lazy(() =>
  import('./EmployeeDetailPage').then((m) => ({ default: m.EmployeeDetailPage })),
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

/** Роуты раздела «Сотрудники» (A11–A12). Доступ admin + supervisor (см. nav.ts). */
export const employeesRoutes: RouteObject[] = [
  {
    path: 'employees',
    element: (
      <Suspense fallback={<RouteFallback />}>
        <EmployeesPage />
      </Suspense>
    ),
  },
  {
    path: 'employees/:id',
    element: (
      <Suspense fallback={<RouteFallback />}>
        <EmployeeDetailPage />
      </Suspense>
    ),
  },
];
