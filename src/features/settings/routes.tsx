import type { RouteObject } from 'react-router-dom';
import { ComingSoon } from '@/components/feedback/ComingSoon';

/** Роуты раздела «Настройки: справочники, чек-листы, система». Заглушки до подключения фич-сессией. */
export const settingsRoutes: RouteObject[] = [
  { path: 'catalog', element: <ComingSoon title="A26 · Справочники" /> },
  { path: 'checklists', element: <ComingSoon title="A27 · Чек-листы" /> },
  { path: 'checklists/:id', element: <ComingSoon title="A27 · Конструктор чекапа" /> },
  { path: 'settings', element: <ComingSoon title="A29 · Системные настройки" /> },
];
