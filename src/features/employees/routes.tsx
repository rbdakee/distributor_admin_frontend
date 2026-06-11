import type { RouteObject } from 'react-router-dom';
import { ComingSoon } from '@/components/feedback/ComingSoon';

/** Роуты раздела «Сотрудники». Заглушки до подключения фич-сессией. */
export const employeesRoutes: RouteObject[] = [
  { path: 'employees', element: <ComingSoon title="A11 · Список сотрудников" /> },
  { path: 'employees/:id', element: <ComingSoon title="A12 · Карточка сотрудника" /> },
];
