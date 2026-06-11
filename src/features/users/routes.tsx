import type { RouteObject } from 'react-router-dom';
import { ComingSoon } from '@/components/feedback/ComingSoon';

/** Роуты раздела «Пользователи и роли». Заглушки до подключения фич-сессией. */
export const usersRoutes: RouteObject[] = [
  { path: 'users', element: <ComingSoon title="A28 · Пользователи и роли" /> },
];
