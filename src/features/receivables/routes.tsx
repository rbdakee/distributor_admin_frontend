import type { RouteObject } from 'react-router-dom';
import { ComingSoon } from '@/components/feedback/ComingSoon';

/** Роуты раздела «Дебиторка и лимиты». Заглушки до подключения фич-сессией. */
export const receivablesRoutes: RouteObject[] = [
  { path: 'receivables', element: <ComingSoon title="A17 · Сводка дебиторки" /> },
  { path: 'receivables/debtors', element: <ComingSoon title="A18 · Должники" /> },
  { path: 'receivables/points/:id', element: <ComingSoon title="A19 · Дебиторка точки" /> },
  { path: 'limits', element: <ComingSoon title="A20 · Лимиты и блокировки" /> },
];
