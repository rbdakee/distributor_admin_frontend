import type { RouteObject } from 'react-router-dom';
import { ComingSoon } from '@/components/feedback/ComingSoon';

/**
 * Роуты раздела «Дашборд дня». Заглушки до подключения фич-сессией.
 * Пути относительные (монтируются под AppShell на '/').
 */
export const dashboardRoutes: RouteObject[] = [
  { path: 'dashboard', element: <ComingSoon title="A2 · Дашборд дня" /> },
];
