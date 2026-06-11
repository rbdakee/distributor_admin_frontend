import { lazy, Suspense, type ReactNode } from 'react';
import { Loader2 } from 'lucide-react';
import type { RouteObject } from 'react-router-dom';
import { ComingSoon } from '@/components/feedback/ComingSoon';

/* Ленивая реальная страница A19 — «Дебиторка точки». Остальные экраны раздела
 * (A17 сводка / A18 должники / A20 лимиты) — заглушки до Wave 4. */
const PointReceivablesPage = lazy(() =>
  import('./PointReceivablesPage').then((m) => ({ default: m.PointReceivablesPage })),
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

/** Роуты раздела «Дебиторка и лимиты». A19 — реальная страница; остальные — заглушки (Wave 4). */
export const receivablesRoutes: RouteObject[] = [
  { path: 'receivables', element: <ComingSoon title="A17 · Сводка дебиторки" /> },
  { path: 'receivables/debtors', element: <ComingSoon title="A18 · Должники" /> },
  { path: 'receivables/points/:id', element: lazyEl(<PointReceivablesPage />) },
  { path: 'limits', element: <ComingSoon title="A20 · Лимиты и блокировки" /> },
];
