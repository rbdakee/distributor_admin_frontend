import { lazy, Suspense, type ReactNode } from 'react';
import { Loader2 } from 'lucide-react';
import type { RouteObject } from 'react-router-dom';
import { ComingSoon } from '@/components/feedback/ComingSoon';

/* Ленивые реальные страницы раздела. A17 сводка / A18 должники / A19 сверка —
 * живые (бэкенд :3100 Wave 7). A20 «Лимиты» — пока заглушка (GET /admin/limits → 404). */
const ReceivablesSummaryPage = lazy(() =>
  import('./ReceivablesSummaryPage').then((m) => ({ default: m.ReceivablesSummaryPage })),
);
const DebtorsPage = lazy(() => import('./DebtorsPage').then((m) => ({ default: m.DebtorsPage })));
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

/** Роуты раздела «Дебиторка и лимиты». A17/A18/A19 — реальные страницы; A20 — заглушка (бэк не построен). */
export const receivablesRoutes: RouteObject[] = [
  { path: 'receivables', element: lazyEl(<ReceivablesSummaryPage />) },
  { path: 'receivables/debtors', element: lazyEl(<DebtorsPage />) },
  { path: 'receivables/points/:id', element: lazyEl(<PointReceivablesPage />) },
  { path: 'limits', element: <ComingSoon title="A20 · Лимиты и блокировки" /> },
];
