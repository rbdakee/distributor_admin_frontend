import type { RouteObject } from 'react-router-dom';
import { ComingSoon } from '@/components/feedback/ComingSoon';

/** Роуты раздела «Контроль: синхронизация и аудит». Заглушки до подключения фич-сессией. */
export const controlRoutes: RouteObject[] = [
  { path: 'sync', element: <ComingSoon title="A24 · Монитор синхронизации" /> },
  { path: 'audit', element: <ComingSoon title="A25 · Журнал аудита" /> },
];
